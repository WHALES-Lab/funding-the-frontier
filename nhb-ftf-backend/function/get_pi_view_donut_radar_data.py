from function.grant_selection import GrantSelection
from function.read_dataset_from_big_query import read_from_sql_async
import asyncio
from google.cloud import bigquery
import logging

logger = logging.getLogger(__name__)

JUNIORAGE = 10
MIDDLEAGE = 30


async def get_pi_view_donut_radar_data(
    grant_ref: str,
    grant_investigator_with_metric_ref: str,
    selected_grants: GrantSelection,
    funder_grid_ids: list = None,
    client=None,
):
    """Build the PI view donut and radar chart data by gender and career age.

    Donut charts compare all PIs (outer ring, optionally limited to the funder's GRID
    IDs) with PIs of the selected grants (inner ring). Radar charts average the impact
    measures of all grants of the selected PIs, grouped by gender or career age.

    Args:
        grant_ref: BigQuery grant table with impact measures.
        grant_investigator_with_metric_ref: BigQuery grant investigator table with
            metrics.
        selected_grants: Selected grant IDs.
        funder_grid_ids: Optional GRID IDs used to filter the outer ring.
        client: BigQuery client.

    Returns:
        A dict with the gender and career age donut (outer/inner) and radar chart data.
    """
    JUNIORAGE = 10
    MIDDLEAGE = 30

    use_grid_filter = bool(funder_grid_ids)
    grid_ids = funder_grid_ids if use_grid_filter else ["__DUMMY__"]

    gender_sql = f"""
    WITH
      all_uniq AS (
        SELECT gi.gender_label
        FROM `{grant_investigator_with_metric_ref}` gi
        JOIN `{grant_ref}` g
          ON gi.grant_id = g.grant_id
        WHERE @use_grid_filter = FALSE
           OR g.grid_id IN UNNEST(@grid_ids)
      ),
      sel_uniq AS (
        SELECT gender_label
        FROM `{grant_investigator_with_metric_ref}`
        WHERE grant_id IN ({selected_grants.sql})
      )
    SELECT 'outer' AS which, gender_label, COUNT(*) AS cnt
    FROM all_uniq
    GROUP BY gender_label
    UNION ALL
    SELECT 'inner' AS which, gender_label, COUNT(*) AS cnt
    FROM sel_uniq
    GROUP BY gender_label
    """
    job_config = bigquery.QueryJobConfig(
        query_parameters=[
            bigquery.ArrayQueryParameter("grid_ids", "STRING", grid_ids),
            bigquery.ScalarQueryParameter("use_grid_filter", "BOOL", use_grid_filter),
        ]
    )
    df_gender = read_from_sql_async(
        gender_sql, client, job_config=job_config, name="Donut Graph"
    )

    radar_gender_sql = f"""
    WITH selected_researchers AS (
        SELECT DISTINCT researcher_id
        FROM `{grant_investigator_with_metric_ref}`
        WHERE grant_id IN ({selected_grants.sql})
    ),

    joined_data AS (
        SELECT
            g.num_paper,
            g.num_patent,
            g.num_clinical_trial,
            g.num_paper_citation,
            g.num_citing_patent,
            g.num_citing_clinical_trial,
            g.num_citing_policy,
            g.num_citing_newsfeed,
            gi.researcher_id,
            gi.gender_label,
            gi.PI_career_age
        FROM `{grant_investigator_with_metric_ref}` gi
        JOIN selected_researchers sr
            ON gi.researcher_id = sr.researcher_id
        JOIN `{grant_ref}` g
            ON gi.grant_id = g.grant_id
    )

    SELECT
        gender_label,
        AVG(num_paper) AS avg_paper,
        AVG(num_patent) AS avg_patent,
        AVG(num_clinical_trial) AS avg_trial,
        AVG(num_paper_citation) AS avg_paper_citation,
        AVG(num_citing_patent) AS avg_patent_citation,
        AVG(num_citing_clinical_trial) AS avg_trial_citation,
        AVG(num_citing_policy) AS avg_policy_citation,
        AVG(num_citing_newsfeed) AS avg_news_citation
    FROM joined_data
    WHERE gender_label IS NOT NULL
    GROUP BY gender_label
    """

    df_radar_gender = read_from_sql_async(
        radar_gender_sql, client, job_config=job_config, name="Radar Graph"
    )

    career_age_sql = f"""
    WITH age_data AS (
      -- outer: all rows (with grid filter)
      SELECT
        CASE
          WHEN gi.PI_career_age < {JUNIORAGE} THEN 'Junior'
          WHEN gi.PI_career_age <= {MIDDLEAGE} THEN 'Middle'
          ELSE 'Senior'
        END AS cat,
        'outer' AS which
      FROM `{grant_investigator_with_metric_ref}` gi
      JOIN `{grant_ref}` g
        ON gi.grant_id = g.grant_id
      WHERE (@use_grid_filter = FALSE OR g.grid_id IN UNNEST(@grid_ids))
         AND gi.PI_career_age IS NOT NULL

      UNION ALL

      -- inner: selected only
      SELECT
        CASE
          WHEN PI_career_age < {JUNIORAGE} THEN 'Junior'
          WHEN PI_career_age <= {MIDDLEAGE} THEN 'Middle'
          ELSE 'Senior'
        END AS cat,
        'inner' AS which
      FROM `{grant_investigator_with_metric_ref}`
      WHERE grant_id IN ({selected_grants.sql})
        AND PI_career_age IS NOT NULL
    )
    SELECT which, cat, COUNT(*) AS cnt
    FROM age_data
    GROUP BY which, cat
    ORDER BY which, cat
    """
    df_age = read_from_sql_async(
        career_age_sql, client, job_config=job_config, name="Donut Graph"
    )

    radar_age_sql = f"""
    WITH selected_researchers AS (
        SELECT DISTINCT researcher_id
        FROM `{grant_investigator_with_metric_ref}`
        WHERE grant_id IN ({selected_grants.sql})
    ),

    joined_data AS (
        SELECT
            g.num_paper,
            g.num_patent,
            g.num_clinical_trial,
            g.num_paper_citation,
            g.num_citing_patent,
            g.num_citing_clinical_trial,
            g.num_citing_policy,
            g.num_citing_newsfeed,
            gi.researcher_id,
            gi.gender_label,
            gi.PI_career_age
        FROM `{grant_investigator_with_metric_ref}` gi
        JOIN selected_researchers sr
            ON gi.researcher_id = sr.researcher_id
        JOIN `{grant_ref}` g
            ON gi.grant_id = g.grant_id
    )

    SELECT
        CASE
            WHEN PI_career_age < {JUNIORAGE} THEN 'Junior'
            WHEN PI_career_age <= {MIDDLEAGE} THEN 'Middle'
            ELSE 'Senior'
        END AS cat,
        AVG(num_paper) AS avg_paper,
        AVG(num_patent) AS avg_patent,
        AVG(num_clinical_trial) AS avg_trial,
        AVG(num_paper_citation) AS avg_paper_citation,
        AVG(num_citing_patent) AS avg_patent_citation,
        AVG(num_citing_clinical_trial) AS avg_trial_citation,
        AVG(num_citing_policy) AS avg_policy_citation,
        AVG(num_citing_newsfeed) AS avg_news_citation
    FROM joined_data
    WHERE PI_career_age IS NOT NULL
    GROUP BY cat
    """

    df_radar_age = read_from_sql_async(radar_age_sql, client, job_config=job_config)

    tasks = [df_gender, df_radar_gender, df_age, df_radar_age]
    results = await asyncio.gather(*tasks)
    df_gender, df_radar_gender, df_age, df_radar_age = results
    # A group with no records of one kind (e.g. no clinical trials) averages to NaN,
    # which is not valid JSON and breaks the frontend parse. Report 0 instead.
    df_radar_gender = df_radar_gender.fillna(0)
    df_radar_age = df_radar_age.fillna(0)
    df_radar_age = df_radar_age.set_index("cat").to_dict("index")

    logger.debug("%s %s", "df_radar_gender: ", df_radar_gender)
    logger.debug("%s %s", "df_radar_age: ", df_radar_age)

    outer_gender = (
        df_gender[df_gender.which == "outer"].set_index("gender_label")["cnt"].to_dict()
    )
    inner_gender = (
        df_gender[df_gender.which == "inner"].set_index("gender_label")["cnt"].to_dict()
    )

    piViewGenderDonutChartDataOuter = [
        {"Male": outer_gender.get(1, 0)},
        {"Female": outer_gender.get(0, 0)},
    ]
    piViewGenderDonutChartDataInner = [
        {"Male": inner_gender.get(1, 0)},
        {"Female": inner_gender.get(0, 0)},
    ]

    default_metrics = {
        "avg_paper": 0.0,
        "avg_patent": 0.0,
        "avg_trial": 0.0,
        "avg_paper_citation": 0.0,
        "avg_patent_citation": 0.0,
        "avg_policy_citation": 0.0,
        "avg_trial_citation": 0.0,
        "avg_news_citation": 0.0,
    }

    male_metrics = default_metrics.copy()
    female_metrics = default_metrics.copy()

    for _, row in df_radar_gender.iterrows():
        metrics = {
            "avg_paper": row.get("avg_paper", 0.0),
            "avg_patent": row.get("avg_patent", 0.0),
            "avg_trial": row.get("avg_trial", 0.0),
            "avg_paper_citation": row.get("avg_paper_citation", 0.0),
            "avg_patent_citation": row.get("avg_patent_citation", 0.0),
            "avg_policy_citation": row.get("avg_policy_citation", 0.0),
            "avg_trial_citation": row.get("avg_trial_citation", 0.0),
            "avg_news_citation": row.get("avg_news_citation", 0.0),
        }

        if row["gender_label"] == 1:
            male_metrics = metrics
        elif row["gender_label"] == 0:
            female_metrics = metrics

    piViewGenderRadarChartData = [{"Male": [male_metrics], "Female": [female_metrics]}]

    outer_age = df_age[df_age.which == "outer"].set_index("cat")["cnt"].to_dict()
    inner_age = df_age[df_age.which == "inner"].set_index("cat")["cnt"].to_dict()

    piViewCareerAgeDonutChartDataOuter = [
        {"Junior": outer_age.get("Junior", 0)},
        {"Middle": outer_age.get("Middle", 0)},
        {"Senior": outer_age.get("Senior", 0)},
    ]
    piViewCareerAgeDonutChartDataInner = [
        {"Junior": inner_age.get("Junior", 0)},
        {"Middle": inner_age.get("Middle", 0)},
        {"Senior": inner_age.get("Senior", 0)},
    ]

    piViewCareerAgeRadarChartData = [
        {
            "Senior": [df_radar_age.get("Senior", default_metrics)],
            "Middle": [df_radar_age.get("Middle", default_metrics)],
            "Junior": [df_radar_age.get("Junior", default_metrics)],
        }
    ]

    return {
        "piViewGenderDonutChartDataOuter": piViewGenderDonutChartDataOuter,
        "piViewGenderDonutChartDataInner": piViewGenderDonutChartDataInner,
        "piViewGenderRadarChartData": piViewGenderRadarChartData,
        "piViewCareerAgeDonutChartDataOuter": piViewCareerAgeDonutChartDataOuter,
        "piViewCareerAgeDonutChartDataInner": piViewCareerAgeDonutChartDataInner,
        "piViewCareerAgeRadarChartData": piViewCareerAgeRadarChartData,
    }
