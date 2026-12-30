import json
import uuid
import matplotlib

matplotlib.use("Agg")

from utils.logging_config import setup_logging

setup_logging()  # Before the imports below, some of which log while loading

from flask import (
    Flask,
    jsonify,
    request,
    Response,
    stream_with_context,
)
from flask_cors import CORS

from config.database_config import (
    BQ_PROJECT_ID,
    BQ_DATASET,
    DATA_FOLDER,
)
from classes.global_class import (
    global_sub_institute,
    grant_view_data_empty,
    pi_view_data_empty,
    EntityType,
    PredictionEntityLevel,
)

from utils.streaming_output_progress_manager import progress

# Regression testing: no-op unless MAINVIEW_DEBUG_DUMP_DIR is set

from utils import mainview_cache
from utils import node_group_wordle_cache

from function.calc_layout_optimization_params import calc_layout_optimization_params
from function.get_grant_id_list_wrapper import get_grant_id_list_wrapper
from function.grant_selection import (
    SelectionExpired,
    create_selection,
    empty_selection,
    get_selection,
)
from function.mainview_bigquery import MainviewBigQuery, count_grants
from utils.bigquery_client import create_bigquery_client
from function.get_pi_view_donut_radar_data import get_pi_view_donut_radar_data
from function.get_pi_view_university_data import get_pi_view_university_data
from function.get_pi_view_scisci_metric_data import get_pi_view_scisci_metric_data
from function.get_pi_view_sci_field_data import get_pi_view_sci_field_data
from function.get_impact_stat_view_mean_data import get_impact_stat_view_mean_data
from function.get_grant_view_scatterplot_data import get_grant_view_scatterplot_data
from function.get_impact_entity_view_newsfeed_data import (
    get_impact_entity_view_newsfeed_data,
)
from function.get_pi_view_card_data import (
    get_pi_view_card_data,
    get_pi_view_card_university_list,
)
from function.get_mainview_impact_summary_table_data import (
    get_mainview_impact_summary_table_data,
)
from function.get_impact_entity_view_ct_data import get_impact_entity_view_ct_data
from function.get_impact_entity_view_patent_data import (
    get_impact_entity_view_patent_data,
)
from function.get_impact_entity_view_paper_data import get_impact_entity_view_paper_data
from function.get_impact_entity_view_policy_data import (
    get_impact_entity_view_policy_data,
)

import asyncio
import logging

logger = logging.getLogger(__name__)

app = Flask(__name__)

CORS(
    app,
    resources={
        r"/api/*": {"origins": ["http://localhost:3000", "http://127.0.0.1:3000"]}
    },
    allow_headers=["Content-Type"],
    methods=["GET", "POST", "OPTIONS"],
)


# The data of the public website is private: every installation needs its own project
if BQ_PROJECT_ID == "your-project-id":
    raise RuntimeError(
        "No data source: set your own Google Cloud project and BigQuery datasets in "
        "config/database_config.py. See Step 2 of README.md."
    )

# Dataset of the grants, their impacts and the predictions
DATASET = f"{BQ_PROJECT_ID}.{BQ_DATASET}"

with open(f"{DATA_FOLDER}/grant_field_l0_dict.json") as f:
    GRANT_FIELD_L0_DICT = json.load(f)


client = create_bigquery_client(BQ_PROJECT_ID)


def create_mainview(grants, field_level_dict):
    """Create the main view calculation of a request.

    Args:
      grants: `GrantSelection` of the selected grants.
      field_level_dict: Topic levels per entity.

    Returns:
      MainviewBigQuery: The calculation of one request.
    """
    if len(grants) == count_grants(client, DATASET):
        grants = None  # All grants: no filter
    return MainviewBigQuery(client, DATASET, grants, field_level_dict)


class InvalidUsage(Exception):
    status_code = 400

    def __init__(self, message, status_code=None, payload=None):
        """Create the error.

        Args:
          message: Error message.
          status_code: Optional HTTP status code; defaults to 400.
          payload: Optional dict of extra fields for the response.
        """
        Exception.__init__(self)
        self.message = message
        if status_code is not None:
            self.status_code = status_code
        self.payload = payload

    def to_dict(self):
        """Convert the error to a dict for the JSON response.

        Returns:
          dict: The payload fields plus `message`.
        """
        rv = dict(self.payload or ())
        rv["message"] = self.message
        return rv


@app.errorhandler(InvalidUsage)
def handle_invalid_usage(error):
    """Return an `InvalidUsage` error as a JSON response.

    Args:
      error: The `InvalidUsage` error.

    Returns:
      Response: JSON response with the error's status code.
    """
    response = jsonify(error.to_dict())
    response.status_code = error.status_code
    return response


@app.errorhandler(SelectionExpired)
def handle_selection_expired(error):
    """Tell the frontend that a query id is no longer known (HTTP 410)."""
    message = "This query has expired. Please run it again in the Query View."
    return jsonify({"status": "expired", "message": message}), 410


@app.route("/api/health")
def healthz():
    """Return a plain health check response.

    Returns:
      tuple: "ok" and HTTP status 200.
    """
    return "ok", 200


@app.route("/api/get_grant_id_list", methods=["POST"])
def get_grant_id_list():
    """Get the grant id list that matches the Query View filters.

    Called after the user clicks the "Confirm" button in the Query View.

    Request JSON:
      start_year (int): First year.
      end_year (int): Last year.
      funding_usd (int): Funding amount filter.
      country (str): Country filter.
      funding_agency (str): Funding agency filter.
      sub_institute (str): Sub-institute filter.

    Returns:
      JSON dict: {"query_id": str, "num_grants": int}. The other APIs take the query id;
        the grant ids stay in BigQuery.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        start_year = parameter["start_year"]
        end_year = parameter["end_year"]
        funding_usd = parameter["funding_usd"]
        country = parameter["country"]
        funding_agency = parameter["funding_agency"]
        sub_institute = parameter["sub_institute"]
    except Exception:
        raise InvalidUsage("get_grant_id_list parameters not correct")

    df_grant_ref = f"{DATASET}.Grants_with_measure"
    sql, query_parameters = get_grant_id_list_wrapper(
        df_grant_ref,
        start_year,
        end_year,
        funding_usd,
        country,
        funding_agency,
        sub_institute,
    )

    return json.dumps(create_selection(client, sql, query_parameters).to_json())


@app.route("/api/get_grant_id_list_using_grant_field", methods=["POST"])
def get_grant_id_list_using_grant_field():
    """Keep the selected grants that belong to the given grant fields.

    Request JSON:
      query_id (str): Selected grants.
      grant_topic_code_list (list): Grant field (L0) codes. If empty, all selected
        grants are kept.

    Returns:
      JSON dict: {"query_id": str, "num_grants": int} of the kept grants.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
        grant_topic_code_list = [
            int(element) for element in parameter["grant_topic_code_list"]
        ]
    except Exception:
        raise InvalidUsage("get_grant_id_list_using_grant_field parameters not correct")

    grants = get_selection(client, query_id)
    # No topic selected means no filter: keep the same grants. Querying
    # Grant_to_FieldL0 here would drop grants that have no FieldL0 mapping.
    # No grants: nothing to filter.
    if not grant_topic_code_list or len(grants) == 0:
        return json.dumps(grants.to_json())

    df_Grant_to_FieldL0_ref = f"{DATASET}.Grant_to_FieldL0"
    sql, query_parameters = get_grant_id_list_wrapper(
        df_Grant_to_FieldL0_ref,
        grant_topic_code_list=grant_topic_code_list,
        grants=grants,
    )
    selection = create_selection(client, sql, query_parameters, base=query_id)
    return json.dumps(selection.to_json())


@app.route("/api/get_grant_view_data", methods=["POST"])
def get_grant_view_data():
    """Get the Grant View data for the selected grants.

    Request JSON:
      query_id (str): Selected grants.

    Returns:
      JSON dict: Bar chart, timeline and scatterplot data.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
    except Exception:
        raise InvalidUsage("get_grant_view_data parameters not correct")

    df_grant_ref = f"{DATASET}.Grants_with_measure"
    df_grant_to_field_l0_ref = f"{DATASET}.Grant_to_FieldL0"

    field_l0_dict = GRANT_FIELD_L0_DICT

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        result_data = grant_view_data_empty
    else:
        scatterplot_data = get_grant_view_scatterplot_data(
            df_grant_ref,
            df_grant_to_field_l0_ref,
            field_l0_dict,
            grants,
            client=client,
        )

        fieldBarChartData = []
        fieldTimelineData = []
        result_data = {
            "fieldBarChartData": fieldBarChartData,
            "fieldTimelineData": fieldTimelineData,
            "scatterplotData": scatterplot_data,
        }

    return json.dumps(result_data)


@app.route("/api/get_pi_view_data", methods=["POST"])
async def get_pi_view_data():
    """Get the PI View data for the selected grants.

    Request JSON:
      query_id (str): Selected grants.

    Returns:
      JSON dict: Gender and career age donut/radar charts, science field, university and
      SciSci metric chart data.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
    except Exception:
        raise InvalidUsage("get_pi_view_data parameters not correct")

    funder_grid_ids = [
        item["funderGridID"]
        for item in global_sub_institute
        if item["funderGridID"] != ""
    ]
    df_grant_ref = f"{DATASET}.Grants_with_measure"

    df_grant_to_researcher_ref = f"{DATASET}.GrantInvestigator_with_metric"
    df_researcher_ref = f"{DATASET}.Researcher_with_name_20240311"
    df_gird_ref = f"{DATASET}.grid_20230121"
    df_scisci_metric_ref = f"{DATASET}.scisci_metric_all_PI_2021"
    df_grant_ref = f"{DATASET}.Grants_with_measure"

    df_scisci_net_paper_fields_hit_disruption_ref = (
        f"{DATASET}.SciSciNet_PaperFields_hit_disruption"
    )
    df_mag_fields_of_study_ref = f"{DATASET}.MAG_FieldsOfStudy"
    df_paper_author_affiliations_ref = f"{DATASET}.PaperAuthorAffiliations"
    df_paper_merge_year_range_with_measure_ref = (
        f"{DATASET}.PaperMerge_year_range_with_measure"
    )

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        result_data = pi_view_data_empty
    else:

        async def get_pi_view_scisci_metric_data_async():
            """Run `get_pi_view_scisci_metric_data` in a thread executor.

            Returns:
              The result of `get_pi_view_scisci_metric_data`.
            """
            loop = asyncio.get_running_loop()
            result = await loop.run_in_executor(
                None,
                get_pi_view_scisci_metric_data,
                df_grant_to_researcher_ref,
                df_scisci_metric_ref,
                grants,
                client,
            )
            return result

        async def get_pi_view_university_data_async():
            """Run `get_pi_view_university_data` in a thread executor.

            Returns:
              The result of `get_pi_view_university_data`.
            """
            loop = asyncio.get_running_loop()
            result = await loop.run_in_executor(
                None,
                get_pi_view_university_data,
                df_grant_to_researcher_ref,
                df_researcher_ref,
                df_gird_ref,
                grants,
                client,
            )
            return result

        async def get_pi_view_sci_field_data_async():
            """Run `get_pi_view_sci_field_data` in a thread executor.

            Returns:
              The result of `get_pi_view_sci_field_data`.
            """
            loop = asyncio.get_running_loop()
            result = await loop.run_in_executor(
                None,
                get_pi_view_sci_field_data,
                df_grant_to_researcher_ref,
                df_researcher_ref,
                df_scisci_net_paper_fields_hit_disruption_ref,
                df_mag_fields_of_study_ref,
                df_paper_author_affiliations_ref,
                df_paper_merge_year_range_with_measure_ref,
                grants,
                client,
            )
            return result

        async def get_pi_view_donut_radar_data_async():
            """Run `get_pi_view_donut_radar_data` in a thread executor.

            Returns:
              The result of `get_pi_view_donut_radar_data`.
            """
            loop = asyncio.get_running_loop()
            result = await loop.run_in_executor(
                None,
                get_pi_view_donut_radar_data,
                df_grant_ref,
                df_grant_to_researcher_ref,
                grants,
                funder_grid_ids,
                client,
            )
            return result

        tasks = [
            get_pi_view_scisci_metric_data_async(),
            get_pi_view_university_data_async(),
            get_pi_view_sci_field_data_async(),
            get_pi_view_donut_radar_data_async(),
        ]
        results = await asyncio.gather(*tasks)
        scisci_metric_data = results[0]
        university_data = results[1]
        sci_field_data = results[2]
        donut_radar_data = await results[3]

        result_data = {
            "genderDonutChartDataOuter": donut_radar_data[
                "piViewGenderDonutChartDataOuter"
            ],
            "genderDonutChartDataInner": donut_radar_data[
                "piViewGenderDonutChartDataInner"
            ],
            "genderRadarChartData": donut_radar_data["piViewGenderRadarChartData"],
            "careerAgeDonutChartDataOuter": donut_radar_data[
                "piViewCareerAgeDonutChartDataOuter"
            ],
            "careerAgeDonutChartDataInner": donut_radar_data[
                "piViewCareerAgeDonutChartDataInner"
            ],
            "careerAgeRadarChartData": donut_radar_data[
                "piViewCareerAgeRadarChartData"
            ],
            "sciFieldBarChartData": sci_field_data,
            "universityBarChartData": university_data,
            "scisciMetricAreaChartData": scisci_metric_data,
        }
    return json.dumps(result_data)


@app.route("/api/get_pi_view_card_list_data", methods=["POST"])
def get_pi_view_card_list_data():
    """Get one page of the historical PI card list.

    The PIs of the selected grants are deduplicated by researcher, sorted by
    `selected_sort_metric` and `selected_sort_order` over all PIs, then paginated.

    Request JSON:
      query_id (str): Selected grants.
      selected_university (str): University filter ("all" means no filter).
      selected_sort_metric (str): productivity | h-index | total publications | total
          grants.
      selected_sort_order (str, optional): ascending | descending. Defaults to
          descending.
      page_num (int, optional): Page number. Defaults to 1.
      page_size (int, optional): Page size. Defaults to 50 (max 500).

    Returns:
      JSON dict: {"data": list[dict], "total": int, "fundedCount": int}.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
        selected_university = parameter["selected_university"]
        selected_sort_metric = parameter["selected_sort_metric"]
        selected_sort_order = parameter.get("selected_sort_order", "descending")
        page_num = int(parameter.get("page_num", 1))
        page_size = int(parameter.get("page_size", 50))
    except Exception:
        raise InvalidUsage("get_pi_view_card_list_data parameters not correct")

    df_researcher_ref = f"{DATASET}.Researcher_with_name_20240311"
    df_grid_ref = f"{DATASET}.grid_20230121"
    df_grant_investigator_with_metric_ref = f"{DATASET}.GrantInvestigator_with_metric"

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        result_data = {"data": [], "total": 0, "fundedCount": 0}
    else:
        result_data = get_pi_view_card_data(
            df_grant_investigator_with_metric_ref,
            df_researcher_ref,
            df_grid_ref,
            grants,
            selected_university,
            selected_sort_metric,
            selected_sort_order,
            client=client,
            page_num=page_num,
            page_size=page_size,
        )
    return json.dumps(result_data)


@app.route("/api/get_pi_view_predicted_card_list_data", methods=["POST"])
def get_pi_view_predicted_card_list_data():
    """Get one page of the prediction PI card list.

    The PIs of the high-score predicted grants of the WHOLE dataset
    (`predicted_query_id`) are deduplicated by researcher, sorted over all
    PIs, then paginated. Each PI is marked `isFunded` if it is a PI of any grant in
    `scope_query_id` (the grants selected in the Query / Grant View, any year).

    Request JSON:
      predicted_query_id (str): High-score predicted grants.
      scope_query_id (str): Grants selected in the Query / Grant View.
      selected_university, selected_sort_metric, selected_sort_order, page_num,
      page_size:
        As in `get_pi_view_card_list_data`.

    Returns:
      JSON dict: {"data": list[dict], "total": int, "fundedCount": int}.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        predicted_query_id = parameter["predicted_query_id"]
        scope_query_id = parameter["scope_query_id"]
        selected_university = parameter["selected_university"]
        selected_sort_metric = parameter["selected_sort_metric"]
        selected_sort_order = parameter.get("selected_sort_order", "descending")
        page_num = int(parameter.get("page_num", 1))
        page_size = int(parameter.get("page_size", 50))
    except Exception:
        raise InvalidUsage(
            "get_pi_view_predicted_card_list_data parameters not correct"
        )

    df_researcher_ref = f"{DATASET}.Researcher_with_name_20240311"
    df_grid_ref = f"{DATASET}.grid_20230121"
    df_grant_investigator_with_metric_ref = f"{DATASET}.GrantInvestigator_with_metric"

    predicted_grants = get_selection(client, predicted_query_id)
    scope_grants = get_selection(client, scope_query_id)
    if len(predicted_grants) == 0:
        result_data = {"data": [], "total": 0, "fundedCount": 0}
    else:
        result_data = get_pi_view_card_data(
            df_grant_investigator_with_metric_ref,
            df_researcher_ref,
            df_grid_ref,
            predicted_grants,
            selected_university,
            selected_sort_metric,
            selected_sort_order,
            client=client,
            page_num=page_num,
            page_size=page_size,
            funded_scope_grants=scope_grants,
        )
    return json.dumps(result_data)


@app.route("/api/get_pi_view_predicted_university_list", methods=["POST"])
def get_pi_view_predicted_university_list():
    """Get the university options of the prediction PI card list.

    Lists all organizations of the PIs of the high-score predicted grants of the whole
    dataset, with their number of PIs.

    Request JSON:
      predicted_query_id (str): High-score predicted grants.

    Returns:
      JSON list[dict]: [{"name": str, "count": int}, ...].
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        predicted_query_id = parameter["predicted_query_id"]
    except Exception:
        raise InvalidUsage(
            "get_pi_view_predicted_university_list parameters not correct"
        )

    df_researcher_ref = f"{DATASET}.Researcher_with_name_20240311"
    df_grid_ref = f"{DATASET}.grid_20230121"
    df_grant_investigator_with_metric_ref = f"{DATASET}.GrantInvestigator_with_metric"

    predicted_grants = get_selection(client, predicted_query_id)
    if len(predicted_grants) == 0:
        result_data = []
    else:
        result_data = get_pi_view_card_university_list(
            df_grant_investigator_with_metric_ref,
            df_researcher_ref,
            df_grid_ref,
            predicted_grants,
            client=client,
        )
    return json.dumps(result_data)


# Impact Type View (upper-right corner view) API
@app.route("/api/get_impact_statistics_view_data", methods=["POST"])
def get_impact_statistics_view_data():
    """Get the Impact Type View (upper-right corner view) data for the selected grants.

    Request JSON:
      query_id (str): Selected grants.

    Returns: JSON dict: For each impact metric, the mean over all grants ("global") and
      over the selected grants ("selected"), e.g. {"numPaperMeanData": {"global":
      12.358, "selected": 12.359}}. Each metric is null when no grant is selected.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
    except Exception:
        raise InvalidUsage("get_impact_statistics_view_data parameters not correct")

    df_grant_ref = f"{DATASET}.Grants_with_measure"

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        result_data = {
            "numPaperMeanData": None,
            "numHitPaperMeanData": None,
            "numDisruptivePaperMeanData": None,
            "numPatentMeanData": None,
            "numClinicalTrialMeanData": None,
            "numCitingPatentMeanData": None,
            "numCitingClinicalTrialMeanData": None,
            "numCitingPolicyMeanData": None,
            "numCitingNewsfeedMeanData": None,
        }
    else:
        result_data = get_impact_stat_view_mean_data(
            df_grant_ref, grants, client=client
        )

    return json.dumps(result_data)


@app.route("/api/get_impact_entity_view_direct_paper_data", methods=["POST"])
async def get_impact_entity_view_direct_paper_data():
    """Get the Impact Entity View (lower-right corner view) data for direct paper
    impact.

    `entity_topic` lists the topics from L0 down to the selected level, e.g.
    "15744967-169760540" for L1, and a paper must belong to all of them. Filtering by
    the lowest topic alone is not enough because an L1 topic may have several L0
    parents; this is not a tree like patent / clinical trial topics, where each L1 maps
    to one L0.

    Request JSON:
      query_id (str): Selected grants.
      entity_topic (str): "all" or a paper topic, "<L0>-<L1>-...".
      entity_level (str): Topic level, e.g. "L1".
      grant_field_id (str): Grant field filter (may be empty).

    Returns:
      JSON dict: {"barchartData": list}.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
        entity_topic = parameter["entity_topic"]
        entity_level = parameter["entity_level"]
        grant_field_id = parameter["grant_field_id"]
    except Exception:
        raise InvalidUsage(
            "get_impact_entity_view_direct_paper_data parameters not correct"
        )

    logger.debug("==> get_impact_entity_view_direct_paper_data")
    logger.debug("%s %s", "entity_topic: ", entity_topic)
    logger.debug("%s %s", "entity_level: ", entity_level)
    logger.debug("%s %s", "grant_field_id: ", grant_field_id)

    df_grant_to_paper_ref = f"{DATASET}.Grant_to_Paper"
    df_mag_paper_fields_of_study_ref = f"{DATASET}.MAG_PaperFieldsOfStudy"
    df_paper_merge_year_range_with_measure_ref = (
        f"{DATASET}.PaperMerge_year_range_with_measure"
    )
    df_paper_author_affiliations_ref = f"{DATASET}.PaperAuthorAffiliations"
    df_researcher_ref = f"{DATASET}.Researcher_with_name_20240311"
    df_grid_ref = f"{DATASET}.grid_20230121"
    df_grant_to_field_l1_ref = f"{DATASET}.Grant_to_FieldL1"

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        result_data = {
            "barchartData": [],
        }
    else:
        result_data = await get_impact_entity_view_paper_data(
            df_grant_to_paper_ref=df_grant_to_paper_ref,
            df_mag_paper_fields_of_study_ref=df_mag_paper_fields_of_study_ref,
            df_paper_author_affiliations_ref=df_paper_author_affiliations_ref,
            df_paper_merge_year_range_with_measure_ref=df_paper_merge_year_range_with_measure_ref,
            df_researcher_ref=df_researcher_ref,
            df_grid_ref=df_grid_ref,
            grants=grants,
            entity_topic=entity_topic,
            df_grant_to_field_l1_ref=df_grant_to_field_l1_ref,
            grant_field_id=grant_field_id,
            client=client,
        )

    return json.dumps(result_data)


@app.route("/api/get_impact_entity_view_direct_patent_data", methods=["POST"])
async def get_impact_entity_view_direct_patent_data():
    """Get the Impact Entity View data for direct patent impact.

    Request JSON:
      query_id (str): Selected grants.
      entity_topic (str): Impact entity topic.
      entity_level (str): Topic level.
      grant_field_id (str): Grant field filter (may be empty).

    Returns:
      JSON dict: {"barchartData": list}.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
        entity_topic = parameter["entity_topic"]
        entity_level = parameter["entity_level"]
        grant_field_id = parameter["grant_field_id"]
    except Exception:
        raise InvalidUsage(
            "get_impact_entity_view_direct_patent_data parameters not correct"
        )

    df_grant_to_patent_ref = f"{DATASET}.Grant_to_Patent"
    df_patent_to_cpc_ref = f"{DATASET}.Patent_to_cpc"
    df_patent_to_assignee_ref = f"{DATASET}.Patent_to_assignee"
    df_grant_to_field_l1_ref = f"{DATASET}.Grant_to_FieldL1"
    df_grid_ref = f"{DATASET}.grid_20230121"

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        result_data = {
            "barchartData": [],
        }
    else:
        result_data = await get_impact_entity_view_patent_data(
            df_grant_to_patent_ref=df_grant_to_patent_ref,
            df_patent_to_cpc_ref=df_patent_to_cpc_ref,
            df_patent_to_assignee_ref=df_patent_to_assignee_ref,
            df_grid_ref=df_grid_ref,
            grants=grants,
            grant_field_id=grant_field_id,
            df_grant_to_field_l1_ref=df_grant_to_field_l1_ref,
            entity_topic=entity_topic,
            entity_level=entity_level,
            impact_type="direct",
            client=client,
        )

    return json.dumps(result_data)


@app.route("/api/get_impact_entity_view_direct_clinical_trial_data", methods=["POST"])
async def get_impact_entity_view_direct_clinical_trial_data():
    """Get the Impact Entity View data for direct clinical trial impact, grouped by
    phase.

    Request JSON:
      query_id (str): Selected grants.
      entity_topic (str): Impact entity topic.
      entity_level (str): Topic level.
      grant_field_id (str): Grant field filter (may be empty).

    Returns:
      JSON dict: {"barchartData": list}.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
        entity_topic = parameter["entity_topic"]
        entity_level = parameter["entity_level"]
        grant_field_id = parameter["grant_field_id"]
    except Exception:
        raise InvalidUsage(
            "get_impact_entity_view_direct_clinical_trial_data parameters not correct"
        )

    df_grant_to_clinical_trial_ref = f"{DATASET}.Grant_to_ClinicalTrial"
    df_clinical_trial_ref = f"{DATASET}.ClinicalTrial"
    df_clinical_trial_to_meshterm_with_field_level_ref = (
        f"{DATASET}.ClinicalTrial_to_meshterm_with_field_level"
    )

    df_grant_to_field_l1_ref = f"{DATASET}.Grant_to_FieldL1"

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        result_data = {
            "barchartData": [],
        }
    else:
        result_data = await get_impact_entity_view_ct_data(
            df_grant_to_clinical_trial_ref=df_grant_to_clinical_trial_ref,
            df_clinical_trial_ref=df_clinical_trial_ref,
            df_clinical_trial_to_meshterm_with_field_level_ref=df_clinical_trial_to_meshterm_with_field_level_ref,
            grants=grants,
            entity_topic=entity_topic,
            entity_level=entity_level,
            impact_type="direct",
            ct_sub="phase",
            df_grant_to_field_l1_ref=df_grant_to_field_l1_ref,
            grant_field_id=grant_field_id,
            client=client,
        )

    return json.dumps(result_data)


@app.route(
    "/api/get_impact_entity_view_direct_clinical_trial_type_data", methods=["POST"]
)
async def get_impact_entity_view_direct_clinical_trial_type_data():
    """Get the Impact Entity View data for direct clinical trial impact, grouped by
    intervention type.

    Request JSON:
      query_id (str): Selected grants.
      entity_topic (str): Impact entity topic.
      entity_level (str): Topic level.
      grant_field_id (str): Grant field filter (may be empty).

    Returns:
      JSON dict: {"barchartData": list}.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
        entity_topic = parameter["entity_topic"]
        entity_level = parameter["entity_level"]
        grant_field_id = parameter["grant_field_id"]
    except Exception:
        raise InvalidUsage(
            "get_impact_entity_view_direct_clinical_trial_type_data parameters not correct"
        )

    df_grant_to_clinical_trial_ref = f"{DATASET}.Grant_to_ClinicalTrial"
    df_clinical_trial_to_intervention_ref = f"{DATASET}.ClinicalTrial_to_intervention"
    df_clinical_trial_to_meshterm_with_field_level_ref = (
        f"{DATASET}.ClinicalTrial_to_meshterm_with_field_level"
    )

    df_grant_to_field_l1_ref = f"{DATASET}.Grant_to_FieldL1"

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        result_data = {
            "barchartData": [],
        }
    else:
        result_data = await get_impact_entity_view_ct_data(
            df_grant_to_clinical_trial_ref=df_grant_to_clinical_trial_ref,
            df_clinical_trial_to_intervention_ref=df_clinical_trial_to_intervention_ref,
            df_clinical_trial_to_meshterm_with_field_level_ref=df_clinical_trial_to_meshterm_with_field_level_ref,
            grants=grants,
            entity_topic=entity_topic,
            entity_level=entity_level,
            impact_type="direct",
            ct_sub="type",
            df_grant_to_field_l1_ref=df_grant_to_field_l1_ref,
            grant_field_id=grant_field_id,
            client=client,
        )

    return json.dumps(result_data)


@app.route("/api/get_impact_entity_view_indirect_patent_data", methods=["POST"])
async def get_impact_entity_view_indirect_patent_data():
    """Get the Impact Entity View data for indirect patent impact.

    Request JSON:
      query_id (str): Selected grants.
      entity_topic (str): Impact entity topic.
      entity_level (str): Topic level.
      grant_field_id (str): Grant field filter (may be empty).

    Returns:
      JSON dict: {"barchartData": list}.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
        entity_topic = parameter["entity_topic"]
        entity_level = parameter["entity_level"]
        grant_field_id = parameter["grant_field_id"]
    except Exception:
        raise InvalidUsage(
            "get_impact_entity_view_indirect_patent_data parameters not correct"
        )

    df_grant_to_paper_ref = f"{DATASET}.Grant_to_Paper"
    df_paper_to_patent_ref = f"{DATASET}.Paper_to_Patent"
    df_patent_to_cpc_ref = f"{DATASET}.Patent_to_cpc"
    df_patent_to_assignee_ref = f"{DATASET}.Patent_to_assignee"
    df_grant_to_field_l1_ref = f"{DATASET}.Grant_to_FieldL1"
    df_grid_ref = f"{DATASET}.grid_20230121"

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        result_data = {
            "barchartData": [],
        }
    else:
        result_data = await get_impact_entity_view_patent_data(
            df_grant_to_paper_ref=df_grant_to_paper_ref,
            df_paper_to_patent_ref=df_paper_to_patent_ref,
            df_patent_to_cpc_ref=df_patent_to_cpc_ref,
            df_patent_to_assignee_ref=df_patent_to_assignee_ref,
            df_grid_ref=df_grid_ref,
            grants=grants,
            grant_field_id=grant_field_id,
            df_grant_to_field_l1_ref=df_grant_to_field_l1_ref,
            entity_topic=entity_topic,
            entity_level=entity_level,
            impact_type="indirect",
            client=client,
        )

    return json.dumps(result_data)


@app.route("/api/get_impact_entity_view_indirect_clinical_trial_data", methods=["POST"])
async def get_impact_entity_view_indirect_clinical_trial_data():
    """Get the Impact Entity View data for indirect clinical trial impact, grouped by
    phase.

    Request JSON:
      query_id (str): Selected grants.
      entity_topic (str): Impact entity topic.
      entity_level (str): Topic level.
      grant_field_id (str): Grant field filter (may be empty).

    Returns:
      JSON dict: {"barchartData": list}.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
        entity_topic = parameter["entity_topic"]
        entity_level = parameter["entity_level"]
        grant_field_id = parameter["grant_field_id"]
    except Exception:
        raise InvalidUsage(
            "get_impact_entity_view_indirect_clinical_trial_data parameters not correct"
        )

    df_grant_to_paper_ref = f"{DATASET}.Grant_to_Paper"
    df_paper_to_clinical_trial_ref = f"{DATASET}.Paper_to_ClinicalTrial"
    df_clinical_trial_ref = f"{DATASET}.ClinicalTrial"
    df_clinical_trial_to_meshterm_with_field_level_ref = (
        f"{DATASET}.ClinicalTrial_to_meshterm_with_field_level"
    )

    df_grant_to_field_l1_ref = f"{DATASET}.Grant_to_FieldL1"

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        result_data = {
            "barchartData": [],
        }
    else:
        result_data = await get_impact_entity_view_ct_data(
            df_grant_to_paper_ref=df_grant_to_paper_ref,
            df_paper_to_clinical_trial_ref=df_paper_to_clinical_trial_ref,
            df_clinical_trial_ref=df_clinical_trial_ref,
            df_clinical_trial_to_meshterm_with_field_level_ref=df_clinical_trial_to_meshterm_with_field_level_ref,
            grants=grants,
            entity_topic=entity_topic,
            entity_level=entity_level,
            impact_type="indirect",
            ct_sub="phase",
            df_grant_to_field_l1_ref=df_grant_to_field_l1_ref,
            grant_field_id=grant_field_id,
            client=client,
        )

    return json.dumps(result_data)


@app.route(
    "/api/get_impact_entity_view_indirect_clinical_trial_type_data", methods=["POST"]
)
async def get_impact_entity_view_indirect_clinical_trial_type_data():
    """Get the Impact Entity View data for indirect clinical trial impact, grouped by
    intervention type.

    Request JSON:
      query_id (str): Selected grants.
      entity_topic (str): Impact entity topic.
      entity_level (str): Topic level.
      grant_field_id (str): Grant field filter (may be empty).

    Returns:
      JSON dict: {"barchartData": list}.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
        entity_topic = parameter["entity_topic"]
        entity_level = parameter["entity_level"]
        grant_field_id = parameter["grant_field_id"]
    except Exception:
        raise InvalidUsage(
            "get_impact_entity_view_indirect_clinical_trial_type_data parameters not correct"
        )

    df_grant_to_paper_ref = f"{DATASET}.Grant_to_Paper"
    df_paper_to_clinical_trial_ref = f"{DATASET}.Paper_to_ClinicalTrial"
    df_clinical_trial_to_intervention_ref = f"{DATASET}.ClinicalTrial_to_intervention"
    df_clinical_trial_to_meshterm_with_field_level_ref = (
        f"{DATASET}.ClinicalTrial_to_meshterm_with_field_level"
    )

    df_grant_to_field_l1_ref = f"{DATASET}.Grant_to_FieldL1"

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        result_data = {
            "barchartData": [],
        }
    else:
        result_data = await get_impact_entity_view_ct_data(
            df_grant_to_paper_ref=df_grant_to_paper_ref,
            df_paper_to_clinical_trial_ref=df_paper_to_clinical_trial_ref,
            df_clinical_trial_to_intervention_ref=df_clinical_trial_to_intervention_ref,
            df_clinical_trial_to_meshterm_with_field_level_ref=df_clinical_trial_to_meshterm_with_field_level_ref,
            grants=grants,
            entity_topic=entity_topic,
            entity_level=entity_level,
            impact_type="indirect",
            ct_sub="type",
            df_grant_to_field_l1_ref=df_grant_to_field_l1_ref,
            grant_field_id=grant_field_id,
            client=client,
        )

    return json.dumps(result_data)


@app.route("/api/get_impact_entity_view_indirect_policy_data", methods=["POST"])
async def get_impact_entity_view_indirect_policy_data():
    """Get the Impact Entity View data for indirect policy impact, grouped by policy
    source type.

    Request JSON:
      query_id (str): Selected grants.
      entity_topic (str): Impact entity topic.
      entity_level (str): Topic level.
      grant_field_id (str): Grant field filter (may be empty).

    Returns:
      JSON dict: {"barchartData": list}.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
        entity_topic = parameter["entity_topic"]
        entity_level = parameter["entity_level"]
        grant_field_id = parameter["grant_field_id"]
    except Exception:
        raise InvalidUsage(
            "get_impact_entity_view_indirect_policy_data parameters not correct"
        )

    df_grant_to_paper_ref = f"{DATASET}.Grant_to_Paper"
    df_paper_to_policy_ref = f"{DATASET}.Paper_to_Policy"
    df_policy_ref = f"{DATASET}.Policy"
    df_policy_to_classification_ref = f"{DATASET}.Policy_to_classification"

    df_grant_to_field_l1_ref = f"{DATASET}.Grant_to_FieldL1"

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        result_data = {
            "barchartData": [],
        }
    else:
        result_data = await get_impact_entity_view_policy_data(
            df_grant_to_paper_ref,
            df_paper_to_policy_ref,
            df_policy_ref,
            df_policy_to_classification_ref,
            grants,
            entity_topic,
            entity_level,
            group_by_field="policy_source_type",
            df_grant_to_field_l1_ref=df_grant_to_field_l1_ref,
            grant_field_id=grant_field_id,
            client=client,
        )

    return json.dumps(result_data)


@app.route(
    "/api/get_impact_entity_view_indirect_policy_source_country_data", methods=["POST"]
)
async def get_impact_entity_view_indirect_policy_source_country_data():
    """Get the Impact Entity View data for indirect policy impact, grouped by policy
    source country.

    Request JSON:
      query_id (str): Selected grants.
      entity_topic (str): Impact entity topic.
      entity_level (str): Topic level.
      grant_field_id (str): Grant field filter (may be empty).

    Returns:
      JSON dict: {"barchartData": list}.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
        entity_topic = parameter["entity_topic"]
        entity_level = parameter["entity_level"]
        grant_field_id = parameter["grant_field_id"]
    except Exception:
        raise InvalidUsage(
            "get_impact_entity_view_indirect_policy_source_country_data parameters not correct"
        )

    df_grant_to_paper_ref = f"{DATASET}.Grant_to_Paper"
    df_paper_to_policy_ref = f"{DATASET}.Paper_to_Policy"
    df_policy_ref = f"{DATASET}.Policy"
    df_policy_to_classification_ref = f"{DATASET}.Policy_to_classification"

    df_grant_to_field_l1_ref = f"{DATASET}.Grant_to_FieldL1"

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        result_data = {
            "barchartData": [],
        }
    else:
        result_data = await get_impact_entity_view_policy_data(
            df_grant_to_paper_ref,
            df_paper_to_policy_ref,
            df_policy_ref,
            df_policy_to_classification_ref,
            grants,
            entity_topic,
            entity_level,
            group_by_field="policy_source_country",
            df_grant_to_field_l1_ref=df_grant_to_field_l1_ref,
            grant_field_id=grant_field_id,
            client=client,
        )

    return json.dumps(result_data)


@app.route(
    "/api/get_impact_entity_view_indirect_policy_source_title_data", methods=["POST"]
)
async def get_impact_entity_view_indirect_policy_source_title_data():
    """Get the Impact Entity View data for indirect policy impact, grouped by policy
    source title.

    Request JSON:
      query_id (str): Selected grants.
      entity_topic (str): Impact entity topic.
      entity_level (str): Topic level.
      grant_field_id (str): Grant field filter (may be empty).

    Returns:
      JSON dict: {"barchartData": list}.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
        entity_topic = parameter["entity_topic"]
        entity_level = parameter["entity_level"]
        grant_field_id = parameter["grant_field_id"]
    except Exception:
        raise InvalidUsage(
            "get_impact_entity_view_indirect_policy_source_title_data parameters not correct"
        )

    df_grant_to_paper_ref = f"{DATASET}.Grant_to_Paper"
    df_paper_to_policy_ref = f"{DATASET}.Paper_to_Policy"
    df_policy_ref = f"{DATASET}.Policy"
    df_policy_to_classification_ref = f"{DATASET}.Policy_to_classification"

    df_grant_to_field_l1_ref = f"{DATASET}.Grant_to_FieldL1"

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        result_data = {
            "barchartData": [],
        }
    else:
        result_data = await get_impact_entity_view_policy_data(
            df_grant_to_paper_ref,
            df_paper_to_policy_ref,
            df_policy_ref,
            df_policy_to_classification_ref,
            grants,
            entity_topic,
            entity_level,
            group_by_field="policy_source_title",
            df_grant_to_field_l1_ref=df_grant_to_field_l1_ref,
            grant_field_id=grant_field_id,
            client=client,
        )

    return json.dumps(result_data)


@app.route("/api/get_impact_entity_view_indirect_newsfeed_data", methods=["POST"])
async def get_impact_entity_view_indirect_newsfeed_data():
    """Get the Impact Entity View data for indirect newsfeed impact.

    Request JSON:
      query_id (str): Selected grants.
      entity_topic (str): Impact entity topic.
      entity_level (str): Topic level.
      grant_field_id (str): Grant field filter (may be empty).

    Returns:
      JSON dict: {"barchartData": list}.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
        entity_topic = parameter["entity_topic"]
        entity_level = parameter["entity_level"]
        grant_field_id = parameter["grant_field_id"]
    except Exception:
        raise InvalidUsage(
            "get_impact_entity_view_indirect_newsfeed_data parameters not correct"
        )

    df_grant_to_paper_ref = f"{DATASET}.Grant_to_Paper"
    df_paper_to_newsfeed_ref = f"{DATASET}.Paper_to_Newsfeed"
    df_newsfeed_ref = f"{DATASET}.Newsfeed"

    df_grant_to_field_l1_ref = f"{DATASET}.Grant_to_FieldL1"

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        result_data = {
            "barchartData": [],
        }
    else:
        result_data = await get_impact_entity_view_newsfeed_data(
            df_grant_to_paper_ref=df_grant_to_paper_ref,
            df_paper_to_newsfeed_ref=df_paper_to_newsfeed_ref,
            df_newsfeed_ref=df_newsfeed_ref,
            grants=grants,
            df_grant_to_field_l1_ref=df_grant_to_field_l1_ref,
            entity_topic=entity_topic,
            entity_level=entity_level,
            grant_field_id=grant_field_id,
            client=client,
        )

    return json.dumps(result_data)


@app.route("/api/get_mainview_summary_table_data", methods=["POST"])
def get_mainview_summary_table_data():
    """Get the Main View impact summary table for the selected grants.

    Request JSON:
      query_id (str): Selected grants.

    Returns: JSON dict: Funding amount, number of grants, and counts of impact entities
      and citations.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
    except Exception:
        raise InvalidUsage("get_mainview_summary_table_data parameters not correct")

    df_grant_ref = f"{DATASET}.Grants_with_measure"

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        result_data = {
            "fundingAmount": {"attrName": "Funding Amount", "attrValue": 0},
            "numGrant": {"attrName": "Num of Grants", "attrValue": 0},
            "numPaper": {"attrName": "Paper", "attrValue": 0},
            "numPatent": {"attrName": "Patent", "attrValue": 0},
            "numClinicalTrial": {"attrName": "Clinical Trial", "attrValue": 0},
            "numCitingPaper": {"attrName": "Paper Citation", "attrValue": 0},
            "numCitingPatent": {"attrName": "Patent Citation", "attrValue": 0},
            "numCitingClinicalTrial": {
                "attrName": "Clinical Trial Citation",
                "attrValue": 0,
            },
            "numCitingPolicy": {"attrName": "Policy Citation", "attrValue": 0},
            "numCitingNews": {"attrName": "Newsfeed Citation", "attrValue": 0},
        }
    else:
        result_data = get_mainview_impact_summary_table_data(
            df_grant_ref, grants, client=client
        )

    return json.dumps(result_data)


# Streaming output progress manager (only used by the Main View API `get_mainview_data`)
@app.route("/api/progress/<req_id>")
def progress_sse(req_id):
    """Stream the progress messages of a Main View request over SSE.

    Args:
      req_id: Id of the Main View request.

    Returns:
      A `text/event-stream` response.
    """

    def generate():
        """Generate the SSE messages of the request.

        Yields:
          str: SSE `data:` chunks.
        """
        # First send a "handshake succeeded" message; the frontend will immediately
        # switch the text from Connecting to Connected
        yield "data: " + json.dumps(
            {"type": "progress", "message": "Connected. Waiting for job..."}
        ) + "\n\n"

        for chunk in progress.stream(req_id):
            yield chunk

    return Response(
        stream_with_context(generate()),
        mimetype="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",  # Avoid Nginx buffering
        },
    )


def get_prediction_info(prediction_tables):
    """Get the topic level and topic list of each prediction model.

    Sent to the frontend with the main view data. Used only in prediction mode, to check
    whether the clicked impact topic can be predicted at the current level.

    Args:
      prediction_tables: Prediction tables by impact type and entity.

    Returns:
      A dict like::

        {
          "levels": {"paper": "L1", "patent": "L2", "clinical_trial": "L3", "policy":
          "L1", "newsfeed": None}, "fields": {"direct_impact": {"paper": [...], ...},
          "indirect_impact": {"policy": [...], ...}}
        }

      Newsfeed has no topics: its model only predicts whether a grant is cited by news
      (`is_cited_by_newsfeed`).
    """
    levels = {
        EntityType.PAPER.value: PredictionEntityLevel.PAPER_L1.value,
        EntityType.PATENT.value: PredictionEntityLevel.PATENT_DIRECT_IMPACT_L2.value,
        EntityType.CLINICAL_TRIAL.value: PredictionEntityLevel.CLINICAL_TRIAL_DIRECT_IMPACT_L3.value,
        EntityType.POLICY.value: PredictionEntityLevel.POLICY_L1.value,
        EntityType.NEWSFEED.value: None,
    }
    non_field_columns = {"id", "grant_id", "start_year"}
    fields = {}
    for impact_type, entity_dict in prediction_tables.items():
        fields[impact_type] = {}
        for entity, info in entity_dict.items():
            if entity == EntityType.NEWSFEED.value:
                continue
            fields[impact_type][entity] = [
                str(c) for c in info["columns"] if c not in non_field_columns
            ]
    return {"levels": levels, "fields": fields}


@app.route("/api/get_mainview_data", methods=["POST"])
async def get_mainview_data():
    """Get the Main View data for the given grants and field levels.

    Request JSON:
      query_id (str): Selected grants.
      field_level_dict (dict): Field level of each entity.
      req_id (str, optional): Id of the request for the progress stream. Generated if
        missing (preferably generated by the frontend).

    Returns: JSON dict with keys `grantNodeGlyphData`, `entityTypeGraphData`,
      `entityFieldGraphData`, `predictionDataDict`, `wordleData` and `req_id`.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
        field_level_dict = parameter["field_level_dict"]
    except Exception:
        raise InvalidUsage("get_mainview_data(): parameters not correct")

    grants = get_selection(client, query_id)
    if len(grants) == 0:
        mainview_result = {
            "grantNodeGlyphData": [],
            "entityTypeGraphData": {},
            "entityFieldGraphData": {},
            "predictionDataDict": {},
            "wordleData": {},
        }
        return json.dumps(mainview_result)

    # req_id comes from the frontend or is generated here (preferably generated by the
    # frontend).
    req_id = parameter.get("req_id") or str(uuid.uuid4())
    progress.start(req_id)

    logger.info(f"get_mainview_data(): req_id: {req_id}")

    # Show a notice as soon as the job is accepted.
    progress.emit(req_id, "Job accepted. Preparing data...")

    try:
        progress.emit(req_id, "Filtering data from database...")

        mainview = create_mainview(grants, field_level_dict)
        cache_key = mainview_cache.result_key(
            client, DATASET, query_id, field_level_dict
        )
        mainview_result = mainview_cache.load_result(cache_key)
        if mainview_result is None:
            mainview_result = mainview.run(
                top_k=10,  # Fixed value; not set by the frontend.
                threshold=0.8,  # Fixed value; not set by the frontend.
                emit=lambda message: progress.emit(req_id, message),
            )
            mainview_result["predictionDataDict"]["prediction_info"] = (
                get_prediction_info(mainview.tables)
            )
            mainview_cache.save_result(cache_key, mainview_result)
        # Node x grant-group word clouds: served on demand by
        # `/api/get_node_group_wordle` (with this `req_id`)
        mainview_result["wordleData"]["nodeGroupWordleReqId"] = req_id
        mainview_result["req_id"] = req_id
        try:
            node_group_wordle_cache.save_context(
                req_id, mainview.wordle_context(mainview_result, query_id)
            )
        except Exception as e:
            logger.warning(
                f"get_mainview_data(): could not store the word cloud context: {e}"
            )
    finally:
        # Mark as done on both success and error, to avoid a hanging SSE connection
        progress.done(req_id)

    return json.dumps(mainview_result)


@app.route("/api/get_predicted_grants", methods=["POST"])
def get_predicted_grants():
    """Store the predicted grants of an impact topic, for the PI View.

    Request JSON:
      query_id (str): Selected grants.
      field_level_dict (dict): Field level of each entity.
      impact_type (str): direct_impact | indirect_impact.
      entity (str): Impact entity.
      field_id (str): Impact topic.

    Returns:
      JSON dict: {"selected": {"query_id", "num_grants"}, "all": {...}}: the predicted
        grants among the selected grants, and of the whole dataset.
    """
    parameter = json.loads(request.get_data(as_text=True))
    try:
        query_id = parameter["query_id"]
        field_level_dict = parameter["field_level_dict"]
        impact_type = parameter["impact_type"]
        entity = parameter["entity"]
        field_id = parameter["field_id"]
    except Exception:
        raise InvalidUsage("get_predicted_grants parameters not correct")

    grants = get_selection(client, query_id)
    mainview = MainviewBigQuery(client, DATASET, grants, field_level_dict)
    if entity not in mainview.tables.get(impact_type, {}):
        raise InvalidUsage("get_predicted_grants: invalid impact_type or entity")
    queries = mainview.predicted_sql(impact_type, entity, field_id)
    if queries is None or len(grants) == 0:
        selected = everyone = empty_selection()
    else:
        selected = create_selection(client, queries[0], base=query_id)
        everyone = create_selection(client, queries[1])
    return json.dumps({"selected": selected.to_json(), "all": everyone.to_json()})


@app.route("/api/get_node_group_wordle", methods=["GET"])
def get_node_group_wordle():
    """Compute the word cloud of one "impact node x grant group" cell on demand.

    Uses the same input and computation the main view used for every cell, so the result
    is identical:
      - historical: titles of the cell's grants, `.drop_duplicates()`, then
        `calc_word_frequency(..., 'historical')`.
      - predicted: titles of the cell's grants (no drop_duplicates), then
        `calc_word_frequency(..., 'predicted')`.

    Query params:
      req_id: Id of the main view request.
      flow: historical | predicted.
      impact_type: direct | indirect.
      entity: Impact entity.
      field_code: Impact node.
      grant_group: Grant group.

    Returns:
      - {"status": "ok", "wordle": {"fieldCode", "fieldName", "data"}}.
      - {"status": "empty"}: no such cell (the main view had no word cloud for it).
      - {"status": "expired"}, HTTP 410: the cells of this req_id are gone; reload the
        main view.
    """
    args = request.args
    try:
        req_id = args["req_id"]
        flow = args["flow"]
        impact_type = args["impact_type"]
        entity = args["entity"]
        field_code = args["field_code"]
        grant_group = args["grant_group"]
    except KeyError:
        raise InvalidUsage("get_node_group_wordle parameters not correct")
    if flow not in node_group_wordle_cache.FLOWS or impact_type not in (
        "direct",
        "indirect",
    ):
        raise InvalidUsage("get_node_group_wordle: invalid flow or impact_type")

    context = node_group_wordle_cache.load_context(req_id)
    if context is None:
        return jsonify({"status": "expired"}), 410
    if field_code not in context["nodes"].get(f"{impact_type}|{entity}", []):
        return jsonify({"status": "empty"})

    mainview = create_mainview(
        get_selection(client, context["query_id"]), context["levels"]
    )
    wordle = mainview.cell_wordle(
        flow, impact_type, entity, field_code, grant_group, context["groups"]
    )
    if wordle is None:
        return jsonify({"status": "empty"})
    return Response(
        json.dumps({"status": "ok", "wordle": wordle}), mimetype="application/json"
    )


@app.route("/api/get_mainview_layout_optimization_params", methods=["POST"])
def get_mainview_layout_optimization_params():
    """Calculate the Main View layout optimization parameters.

    Request JSON:
      svgMaxR: Maximum SVG radius.
      grantGlyphGroupR: Radius of the grant glyph group.
      circumscribedRadiiDict (dict): Circumscribed radii.
      rayUnitVectorDict (dict): Ray unit vectors.
      relativeLengthDict (dict): Relative lengths.
      circumscribedCircleDict (dict): Circle around each cluster.
      bubbleDict (dict): Bubbles of each cluster.

    Returns:
      JSON: The layout optimization parameters.
    """
    parameter = json.loads(request.get_data(as_text=True))

    try:
        layout_parameters = {
            "svg_max_r": parameter["svgMaxR"],
            "grant_glyph_group_r": parameter["grantGlyphGroupR"],
            "circumscribed_radii_dict": parameter["circumscribedRadiiDict"],
            "ray_unit_vector_dict": parameter["rayUnitVectorDict"],
            "relative_length_dict": parameter["relativeLengthDict"],
            "circumscribed_circle_dict": parameter["circumscribedCircleDict"],
            "bubble_dict": parameter["bubbleDict"],
        }
    except Exception:
        raise InvalidUsage(
            "get_mainview_layout_optimization_params parameters not correct"
        )

    layout_optimization_params = calc_layout_optimization_params(**layout_parameters)

    return json.dumps(layout_optimization_params)


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001, debug=True, threaded=True, use_reloader=False)
