"""Main view computed in BigQuery from the `mainview_` tables.

BigQuery filters and counts; pandas only orders the small aggregated tables. Keep these
sort calls as they are: they decide the order of ties, and so which topics are in the
top k.

Tables (in the BigQuery dataset, next to the original ones):
  mainview_link_<impact>_<entity>: grant_id, eid, n, n_raw
  mainview_topic_<entity>: lvl, eid, L0, L1, ...
  mainview_title_<entity>: id, title, year, row_no
"""

import json
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import pandas as pd
from google.cloud import bigquery

from classes.global_class import global_impact_type_list
from config.database_config import DATA_FOLDER
from function.calc_entity_field_level_graph_data import (
    ImpactType as FieldImpactType,
    OutputDataStructureFactory,
    convert_int64_to_int,
    df_to_tree,
    filter_top_k_entity_group,
)
from function.wordle_calc.wordle_calc import calc_word_frequency

RCI_COLUMNS = [
    "num_paper",
    "num_hit_paper",
    "num_disruptive_paper",
    "num_patent",
    "num_clinical_trial",
    "num_citing_patent",
    "num_citing_clinical_trial",
    "num_citing_policy",
    "num_citing_newsfeed",
]
WORDLE_MAX_TITLES = 1000  # Same limit and seed as calc_word_frequency
DIRECT = ["paper", "patent", "clinical_trial"]
INDIRECT = ["patent", "clinical_trial", "policy", "newsfeed"]
PREDICTION_LEVEL = {
    "paper": 1,
    "patent": 2,
    "clinical_trial": 3,
    "policy": 1,
}  # Topic level of each prediction model

# {impact type: {entity: {"table", "columns", "renamed"}}}
# columns: topics of the prediction model; renamed: topics whose BigQuery column name
# differs, because it cannot contain some characters
with open(f"{DATA_FOLDER}/bigquery_prediction_columns.json") as f:
    PREDICTION_TABLES = json.load(f)

_num_grant = {}  # Number of grants of each dataset


def count_grants(client, dataset):
    """Number of grants of a dataset."""
    if dataset not in _num_grant:
        table = client.get_table(f"{dataset}.Grants_with_measure")
        _num_grant[dataset] = table.num_rows
    return _num_grant[dataset]


class MainviewBigQuery:
    """One main view request.

    Args:
      client: BigQuery client.
      dataset: "project.dataset".
      grants: `GrantSelection` of the selected grants; None means all grants.
      field_level_dict: Topic levels per entity.
    """

    def __init__(self, client, dataset, grants, field_level_dict):
        self.client, self.ds = client, dataset
        self.grants, self.levels = grants, field_level_dict
        self.is_all = grants is None
        self.tables = PREDICTION_TABLES

    # ---- SQL helpers ---------------------------------------------------------
    def query(self, sql, params=()):
        config = bigquery.QueryJobConfig(query_parameters=list(params))
        rows = self.client.query(sql, job_config=config, api_method="QUERY").result()
        # The Storage API costs an extra request: only worth it for large results
        return rows.to_dataframe(create_bqstorage_client=rows.total_rows > 20000)

    def selected(self, column):
        """SQL condition: the grant is selected."""
        if self.is_all:
            return "TRUE"
        return f"{column} IN ({self.grants.sql})"

    def link(self, impact, entity):
        return f"`{self.ds}.mainview_link_{impact}_{entity}`"

    def group_sql(self, groups):
        """Selected grants of the grant groups: grant_id, grp."""
        codes = ", ".join(map(str, groups)) or "NULL"
        return f"""SELECT DISTINCT grant_id, code AS grp
            FROM `{self.ds}.Grant_to_FieldL1`
            WHERE code IN ({codes}) AND {self.selected('grant_id')}"""

    def topic_sql(self, entity):
        """Topics of each doc at the selected level: eid, L0.., code, is_full, is_first.

        is_full: no level is missing (the doc counts for the node).
        is_first: one row per doc and code (the doc counts once for links and titles).
        """
        n = self.lowest(entity)
        levels = [f"L{i}" for i in range(n + 1)]
        table = f"`{self.ds}.mainview_topic_{entity}`"
        if entity == "paper":
            code = " || '-' || ".join(levels)
            return f"""SELECT eid, {', '.join(levels)}, {code} AS code,
                TRUE AS is_full, TRUE AS is_first FROM {table} WHERE lvl = {n}"""
        full = " AND ".join(f"{c} IS NOT NULL" for c in levels)
        order = ", ".join(levels)
        return f"""SELECT eid, {order}, L{n} AS code, {full} AS is_full,
            ROW_NUMBER() OVER (PARTITION BY eid, L{n} ORDER BY {order}) = 1 AS is_first
            FROM {table} WHERE lvl = {n}"""

    def lowest(self, entity):
        return int(self.levels[entity][-1][1:])

    # ---- grant groups and entity types ---------------------------------------
    def glyph_rows(self):
        counts = ", ".join(f"COUNTIF(g.{c} > 0) AS {c}" for c in RCI_COLUMNS)
        return self.query(
            f"""
            SELECT f.code, COUNT(*) AS num_grant,
              IFNULL(SUM(g.funding_usd), 0) AS funding_usd, {counts}
            FROM `{self.ds}.Grants_with_measure` g
            LEFT JOIN `{self.ds}.Grant_to_FieldL1` f USING (grant_id)
            WHERE {self.selected('g.grant_id')} GROUP BY f.code"""
        )

    def glyph(self):
        df = self.glyph_rows()
        ints = ["num_grant"] + RCI_COLUMNS
        df[ints] = df[ints].astype("int64")
        df["funding_usd"] = df["funding_usd"].astype(float)
        total = df[
            ints
        ].sum()  # Includes the grants without a field (code is NULL), like the former version
        out = df[df["code"].notna()].copy()
        out["code"] = out["code"].astype("int64")
        out = out.sort_values("code").reset_index(drop=True)
        out = out.sort_values(by="funding_usd", ascending=False).sort_values(
            by="funding_usd", ascending=False
        )
        rows = []
        for r in out.to_dict("records"):
            item = {
                "grant_field_code": str(r["code"]),
                "num_grant": r["num_grant"],
                "funding_usd": r["funding_usd"],
            }
            for c in RCI_COLUMNS:
                base = np.float64(total[c]) / total["num_grant"]
                with np.errstate(all="ignore"):
                    v = float(np.float64(r[c]) / r["num_grant"] / base)
                item[f"RCI_{c}"] = 0 if np.isnan(v) else v
            rows.append(item)
        return rows

    def type_counts(self):
        parts = [
            f"""SELECT 'grant' AS k, COUNT(DISTINCT grant_id) AS docs, 0 AS links
                FROM `{self.ds}.Grants_with_measure`
                WHERE {self.selected('grant_id')}"""
        ]
        for impact, entities in (("direct", DIRECT), ("indirect", INDIRECT)):
            for entity in entities:
                parts.append(
                    f"""
                    SELECT '{impact}_{entity}', COUNT(DISTINCT eid), IFNULL(SUM(n_raw), 0)
                    FROM {self.link(impact, entity)} WHERE {self.selected('grant_id')}"""
                )
        df = self.query(" UNION ALL ".join(parts))
        return {r.k: (int(r.docs), int(r.links)) for r in df.itertuples()}

    def entity_type_graph(self):
        v = self.type_counts()
        out = {}
        for t in global_impact_type_list:
            pre = "direct" if t["impact_type"] == "direct_impact" else "indirect"
            nodes = [
                {"id": e, "num_doc": v[f"{pre}_{e}"][0], "group": e}
                for e in t["impact_name_list"]
            ]
            grant = {"id": "grant", "num_doc": v["grant"][0], "group": "grant"}
            links = [
                {"source": grant, "target": n, "value": v[f"{pre}_{n['id']}"][1]}
                for n in nodes
            ]
            out[t["impact_type"]] = {"nodes": nodes + [grant], "links": links}
        return out

    # ---- topics --------------------------------------------------------------
    def field_counts(self, impact, entity, groups):
        lv = [f"L{i}" for i in range(self.lowest(entity) + 1)]
        cols = ", ".join(lv)
        # grp NULL: all groups together
        df = self.query(
            f"""
            WITH g AS ({self.group_sql(groups)}),
            w AS (SELECT grp, eid, SUM(n) AS w
              FROM {self.link(impact, entity)} JOIN g USING (grant_id) GROUP BY grp, eid),
            docs AS (SELECT * FROM w UNION ALL SELECT DISTINCT NULL, eid, 0 FROM w),
            topics AS ({self.topic_sql(entity)}),
            titles AS (SELECT id AS eid, COUNT(*) AS n_title
              FROM `{self.ds}.mainview_title_{entity}` GROUP BY id)
            SELECT grp, {cols}, code, is_full, COUNT(*) AS num_doc,
              SUM(IF(is_first, w, 0)) AS num_link,
              SUM(IF(is_first AND grp IS NULL, IFNULL(n_title, 0), 0)) AS num_title
            FROM docs JOIN topics USING (eid) LEFT JOIN titles USING (eid)
            GROUP BY grp, {cols}, code, is_full"""
        )
        full, total = df.is_full.astype(bool), df.grp.isna()
        node = df[full & total].assign(k="node", n=df.num_doc)
        group = df[full & ~total].assign(k="group", n=df.num_doc)
        link = df[~total].groupby(["grp", "code"], as_index=False)
        link = link.agg(n=("num_link", "sum")).assign(k="link")
        title = df[total].groupby("code", as_index=False)
        title = title.agg(n=("num_title", "sum")).assign(k="title")
        parts = (node, group, link[link.n > 0], title)
        columns = ["k", "grp", "code", "n"] + lv
        out = pd.concat(
            [p.reindex(columns=columns).astype(object) for p in parts],
            ignore_index=True,
        )
        out["n"] = out["n"].astype("int64")
        return lv, out

    @staticmethod
    def node_table(df, lv, entity):
        """Same output as calc_entity_group_num_doc + restructure_df_entity_group_node."""
        df = df[lv + ["n"]].rename(columns={"n": "node_size"})
        if entity == "paper":
            df = df.astype({c: "int64" for c in lv})
        else:
            df = df.astype({c: object for c in lv})
        df = df.sort_values(lv).reset_index(drop=True)
        df = df.sort_values(by="node_size", ascending=False).reset_index(drop=True)
        low = df[lv[-1]].astype(str)
        path = df[lv[0]].astype(str)
        for c in lv[1:]:
            path = path + "-" + df[c].astype(str)
        code = (
            path
            if entity == "paper"
            else low.where(~df[lv[-1]].duplicated(keep=False), path)
        )
        out = df[lv[:-1]].copy()
        out[lv[-1]] = code.astype(object)
        out["node_size"] = df["node_size"]
        return out

    def field_graph(self, impact, entity, groups, top_k):
        lv, df = self.field_counts(impact, entity, groups)
        nodes, _ = filter_top_k_entity_group(
            self.node_table(df[df.k == "node"], lv, entity), top_k, entity
        )
        top = nodes[lv[-1]].unique().tolist()
        tree = df_to_tree(entity, nodes, lv[-1])
        dg, dl = df[df.k == "group"], df[df.k == "link"]
        highlighted, edges = {}, []
        for g in sorted(groups):
            t = self.node_table(dg[dg.grp == g], lv, entity)
            t = t[t[lv[-1]].isin(top)] if top else t
            highlighted[g] = t.rename(columns={lv[-1]: "node_field_code"}).to_dict(
                "records"
            )
            e = (
                dl[(dl.grp == g) & dl.code.isin(top)][["code", "n"]]
                .sort_values("code")
                .reset_index(drop=True)
            )
            e = e.sort_values(by="n", ascending=False)
            edges += [
                {"source": g, "target": c, "num_citation": int(n)}
                for c, n in zip(e.code, e.n)
            ]
        n_title = dict(zip(df[df.k == "title"].code, df[df.k == "title"].n))
        return {
            "tree": tree,
            "top": top,
            "highlighted": highlighted,
            "edges": edges,
            "n_title": {c: int(n_title.get(c, 0)) for c in top},
        }

    # ---- word clouds ---------------------------------------------------------
    @staticmethod
    def positions(n):
        """Rows that DataFrame.sample(n=1000, random_state=1) picks from n rows, in its order."""
        return np.random.RandomState(1).choice(n, size=WORDLE_MAX_TITLES, replace=False)

    def titles(self, entity, with_sql, counts):
        """Titles of each code, sampled exactly like DataFrame.sample.

        Args:
          entity: Entity of the title table.
          with_sql: SQL of the docs of each code: columns eid, code.
          counts: {code: number of titles}.
        """
        codes = [c for c, n in counts.items() if n > 0]
        if not codes:
            return {}
        full = [i for i, c in enumerate(codes) if counts[c] <= WORDLE_MAX_TITLES]
        sampled = [
            f"{i}\t{position}"
            for i, c in enumerate(codes)
            if counts[c] > WORDLE_MAX_TITLES
            for position in self.positions(counts[c])
        ]
        table = f"`{self.ds}.mainview_title_{entity}`"
        df = self.query(
            f"""
            WITH docs AS ({with_sql}),
            codes AS (SELECT code, ix FROM UNNEST(@codes) code WITH OFFSET ix),
            numbered AS (SELECT ix, row_no,
                ROW_NUMBER() OVER (PARTITION BY ix ORDER BY row_no) - 1 AS position
              FROM docs JOIN codes USING (code) JOIN {table} t ON t.id = docs.eid),
            sampled AS (SELECT CAST(SPLIT(s, '\\t')[OFFSET(0)] AS INT64) AS ix,
                CAST(SPLIT(s, '\\t')[SAFE_OFFSET(1)] AS INT64) AS position, o
              FROM UNNEST(SPLIT(@sampled, '\\n')) s WITH OFFSET o WHERE s != ''),
            picked AS (
              SELECT ix, row_no, position AS o FROM numbered WHERE ix IN UNNEST(@full)
              UNION ALL
              SELECT ix, row_no, o FROM numbered JOIN sampled USING (ix, position))
            SELECT ix, title, year, o FROM picked JOIN {table} USING (row_no)""",
            [
                bigquery.ArrayQueryParameter("codes", "STRING", codes),
                bigquery.ArrayQueryParameter("full", "INT64", full),
                bigquery.ScalarQueryParameter("sampled", "STRING", "\n".join(sampled)),
            ],
        ).sort_values(["ix", "o"])
        return {codes[ix]: rows for ix, rows in df.groupby("ix")}

    def node_titles(self, impact, entity, groups, counts):
        docs = f"""
            SELECT eid, code FROM ({self.topic_sql(entity)})
            WHERE is_first AND code IN UNNEST(@codes) AND eid IN (
              SELECT eid FROM {self.link(impact, entity)}
              WHERE grant_id IN (SELECT grant_id FROM ({self.group_sql(groups)})))"""
        return self.titles(entity, docs, counts)

    def grant_titles(self, counts):
        docs = f"""
            SELECT DISTINCT grant_id AS eid, CAST(code AS STRING) AS code
            FROM `{self.ds}.Grant_to_FieldL1` WHERE {self.selected('grant_id')}"""
        return self.titles("grant", docs, counts)

    def node_wordle(self, impact, entity, groups, graph):
        t = self.node_titles(impact, entity, groups, graph["n_title"])
        return {
            "entityType": entity,
            "wordleData": [
                {
                    "fieldCode": c,
                    "fieldName": c,
                    "data": calc_word_frequency(t[c], entity) if c in t else [],
                }
                for c in graph["top"]
            ],
        }

    def grant_wordle(self, groups, num_grant):
        t = self.grant_titles({str(g): num_grant[str(g)] for g in sorted(groups)})
        out = {}
        for kind in ("historical", "predicted"):
            out[kind] = [
                {
                    "fieldCode": g,
                    "fieldName": g,
                    "data": calc_word_frequency(
                        t[str(g)].rename(columns={"year": "start_year"}), "grant", kind
                    ),
                }
                for g in sorted(groups)
            ]
        return out

    # ---- predictions ---------------------------------------------------------
    def score_columns(self, impact_type, entity, code):
        """Prediction columns whose maximum is the score of a topic; [] if it has no prediction."""
        info = self.tables[impact_type][entity]
        if info["table"] is None:
            return []
        cols = [c for c in info["columns"] if c not in ("id", "start_year")]
        if entity == "newsfeed":
            return ["is_cited_by_newsfeed"]
        level = PREDICTION_LEVEL[entity]
        if entity == "paper":
            code = code.split("-")[-1]
        if self.lowest(entity) == level:
            found = [code] if code in cols else []
        elif self.lowest(entity) < level:
            prefix = f"{code}." if entity == "clinical_trial" else code
            found = [c for c in cols if c.startswith(prefix)]
        else:
            found = []
        return found

    def score_sql(self, impact_type, entity, columns):
        """SQL of the score of a topic: the maximum of its columns."""
        renamed = self.tables[impact_type][entity]["renamed"]
        scores = ", ".join(f"IFNULL(p.`{renamed.get(c, c)}`, -1)" for c in columns)
        return f"GREATEST({scores})"

    def prediction_table(self, impact_type, entity):
        return f"`{self.ds}.{self.tables[impact_type][entity]['table']}`"

    def predicted_grants(self, impact_type, entity, scores, threshold):
        topics = ", ".join(
            f"IF({self.score_sql(impact_type, entity, columns)} >= {threshold}, '{i}', NULL)"
            for i, columns in scores
        )
        # grp NULL: number of selected (n) and of all (n_all) predicted grants
        df = self.query(
            f"""
            WITH hit AS (SELECT DISTINCT p.id, ARRAY_TO_STRING([{topics}], ',') AS ixs,
                {self.selected('p.id')} AS sel
              FROM {self.prediction_table(impact_type, entity)} p)
            SELECT ix, NULL AS grp, COUNTIF(sel) AS n, COUNT(*) AS n_all
            FROM hit, UNNEST(SPLIT(ixs, ',')) ix WHERE ixs != '' GROUP BY ix
            UNION ALL
            SELECT ix, f.code, COUNT(*), NULL FROM hit, UNNEST(SPLIT(ixs, ',')) ix
            JOIN `{self.ds}.Grant_to_FieldL1` f ON f.grant_id = hit.id
            WHERE sel AND ixs != '' GROUP BY ix, f.code"""
        )
        totals, counts = df[df.grp.isna()], df[df.grp.notna()]
        return (
            {int(r.ix): (int(r.n), int(r.n_all)) for r in totals.itertuples()},
            {int(ix): rows for ix, rows in counts.groupby("ix")},
        )

    def predicted_sql(self, impact_type, entity, code, threshold=0.8):
        """SQL of the predicted grants of a topic: (selected grants, all grants).

        None if the topic has no prediction.
        """
        columns = self.score_columns(impact_type, entity, code)
        if not columns:
            return None
        score = self.score_sql(impact_type, entity, columns)
        sql = f"""SELECT DISTINCT p.id AS grant_id
            FROM {self.prediction_table(impact_type, entity)} p
            WHERE {score} >= {threshold}"""
        return f"{sql} AND {self.selected('p.id')}", sql

    def prediction(self, impact_type, entity, top, groups, threshold):
        scores = [
            (i, self.score_columns(impact_type, entity, c)) for i, c in enumerate(top)
        ]
        scores = [(i, c) for i, c in scores if c]
        ids, counts = (
            self.predicted_grants(impact_type, entity, scores, threshold)
            if scores
            else ({}, {})
        )
        sub, glob = [], []
        for i, code in enumerate(top):
            (num_selected, num_all), rows = ids.get(i, (0, 0)), []
            if i in counts:
                t = pd.DataFrame(
                    {
                        "grant_field_id": counts[i].grp.astype("int64"),
                        "num_grant": counts[i].n.astype("int64"),
                    }
                )
                t = (
                    t.sort_values("grant_field_id")
                    .reset_index(drop=True)
                    .sort_values(by="num_grant", ascending=False)
                )
                t["grant_field_id"] = t["grant_field_id"].astype(str)
                rows = t[t.grant_field_id.isin([str(g) for g in groups])].to_dict(
                    "records"
                )
            sub.append(
                {
                    "field_id": code,
                    "num_grants": num_selected,
                    "df_GrantField_numGrant_topK_prediction": rows,
                }
            )
            glob.append(
                {
                    "field_id": code,
                    "num_grants": num_all,
                    "df_GrantField_numGrant_topK_prediction": [],
                }
            )
        return sub, glob

    # ---- whole request -------------------------------------------------------
    def run(self, top_k=10, threshold=0.8, emit=lambda m: None):
        with ThreadPoolExecutor(24) as ex:
            f_type = ex.submit(self.entity_type_graph)
            emit("Calculating grant group nodes...")
            glyph = self.glyph()
            groups = [int(x["grant_field_code"]) for x in glyph[:top_k]]
            num_grant = {x["grant_field_code"]: x["num_grant"] for x in glyph}
            f_grant = ex.submit(self.grant_wordle, groups, num_grant)
            emit("Calculating impact nodes and citation graph...")
            pairs = [("direct", e) for e in DIRECT] + [
                ("indirect", e) for e in INDIRECT
            ]

            def one(pair):
                impact, entity = pair
                graph = self.field_graph(impact, entity, groups, top_k)
                fw = ex.submit(self.node_wordle, impact, entity, groups, graph)
                fp = ex.submit(
                    self.prediction,
                    f"{impact}_impact",
                    entity,
                    graph["top"],
                    groups,
                    threshold,
                )
                return graph, fw, fp

            done = dict(zip(pairs, ex.map(one, pairs)))
            emit("Calculating word cloud data...")
            res = {p: (g, fw.result(), fp.result()) for p, (g, fw, fp) in done.items()}
            return self.assemble(glyph, f_type.result(), f_grant.result(), res, groups)

    def assemble(self, glyph, type_graph, grant_wordle, res, groups):
        field_graph, pred, pred_all = {}, {}, {}
        wordle = {
            f: {
                "entityType": "grant",
                "wordleData": {
                    "entityType": "grant",
                    "data": {
                        k: {"totalWordleData": grant_wordle[w]}
                        for k in ("directImpact", "indirectImpact")
                    },
                },
            }
            for f, w in (
                ("grantHistoricalFlow", "historical"),
                ("grantPredictionFlow", "predicted"),
            )
        }
        for impact, entities in (("direct", DIRECT), ("indirect", INDIRECT)):
            t = f"{impact}_impact"
            nodes = {
                e: {"hierarchical_entity_field_data": None}
                for e in OutputDataStructureFactory.IMPACT_ENTITIES[
                    FieldImpactType(impact)
                ]
            }
            nodes["paper"] = {
                "hierarchical_entity_field_data": res[("direct", "paper")][0]["tree"]
            }
            for e in entities:
                nodes[e] = {
                    "hierarchical_entity_field_data": res[(impact, e)][0]["tree"]
                }
            links = {
                f"grant-{e}": {"edge_list": res[(impact, e)][0]["edges"]}
                for e in entities
            }
            field_graph[t] = {
                "node": nodes,
                "link": links if impact == "direct" else {"folded": links},
                "grant_field_level_data": {
                    "node": [
                        {
                            "grant_field_code": g,
                            "impact_entity_node_size_list": {
                                e: res[(impact, e)][0]["highlighted"][g]
                                for e in entities
                            },
                        }
                        for g in sorted(groups)
                    ]
                },
            }
            # Like the former version: an entity without any topic has no prediction key
            pred[t] = {
                e: res[(impact, e)][2][0]
                for e in entities
                if res[(impact, e)][0]["top"]
            }
            pred_all[t] = {
                e: res[(impact, e)][2][1]
                for e in entities
                if res[(impact, e)][0]["top"]
            }
            wordle[f"{impact}Impact"] = [res[(impact, e)][1] for e in entities]
        return {
            "grantNodeGlyphData": glyph,
            "entityTypeGraphData": type_graph,
            "entityFieldGraphData": convert_int64_to_int(field_graph),
            "predictionDataDict": {
                "grant_id_list_subinstitution": pred,
                "grant_id_list_all_institute": pred_all,
            },
            "wordleData": wordle,
        }

    # ---- on-demand word cloud: impact node x grant group ---------------------
    def wordle_context(self, result, query_id):
        """What `cell_wordle` needs to compute any cell of this request later."""
        predictions = result["predictionDataDict"]["grant_id_list_subinstitution"]
        return {
            "query_id": query_id,
            "levels": self.levels,
            "groups": [
                int(x["grant_field_code"]) for x in result["grantNodeGlyphData"][:10]
            ],
            "nodes": {
                f"{t.replace('_impact', '')}|{e}": [x["field_id"] for x in v]
                for t, d in predictions.items()
                for e, v in d.items()
            },
        }

    def cell_titles(self, flow, impact, entity, code, group, threshold):
        if flow == "historical":
            grants = f"""
                SELECT grant_id FROM {self.link(impact, entity)}
                JOIN ({self.topic_sql(entity)}) USING (eid) WHERE code = @code"""
        else:
            impact_type = f"{impact}_impact"
            columns = self.score_columns(impact_type, entity, code)
            if not columns:
                return None
            score = self.score_sql(impact_type, entity, columns)
            grants = f"""
                SELECT p.id FROM {self.prediction_table(impact_type, entity)} p
                WHERE {score} >= {threshold} AND @code IS NOT NULL"""
        return self.query(
            f"""
            SELECT id, title, year AS start_year
            FROM `{self.ds}.mainview_title_grant`
            WHERE id IN ({grants})
              AND id IN (SELECT grant_id FROM ({self.group_sql([group])}))
            ORDER BY row_no""",
            [bigquery.ScalarQueryParameter("code", "STRING", code)],
        )

    def cell_wordle(
        self, flow, impact, entity, code, group, top_k_groups, threshold=0.8
    ):
        """Same result as the stored cell: None if the cell has no grants."""
        try:
            group = int(float(group))  # The query string may hold '4203' or '4203.0'
        except ValueError:
            return None
        if group not in top_k_groups:
            return None
        df = self.cell_titles(flow, impact, entity, code, group, threshold)
        return (
            None
            if df is None or df.empty
            else {
                "fieldCode": group,
                "fieldName": group,
                "data": calc_word_frequency(df, "grant", flow),
            }
        )
