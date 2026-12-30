from google.cloud import bigquery
from function.read_dataset_from_big_query import read_from_sql
import logging

logger = logging.getLogger(__name__)


def get_mainview_impact_summary_table_data(df_grant_ref, grants, client=None):
    """Sum funding and impact counts for the given grants for the main view summary
    table.

    Args:
        df_grant_ref: BigQuery grant table with impact measures.
        grants: Grant IDs to summarize.
        client: BigQuery client.

    Returns:
        A dict mapping each metric key to {"attrName": ..., "attrValue": ...}.
    """
    if not grants:
        return {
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
    job_config = bigquery.QueryJobConfig()

    sql = f"""
    SELECT
        COALESCE(SUM(funding_usd), 0) AS funding_amount_sum,
        COUNT(DISTINCT grant_id) AS num_grant,
        COALESCE(SUM(num_paper), 0) AS num_paper_sum,
        COALESCE(SUM(num_patent), 0) AS num_patent_sum,
        COALESCE(SUM(num_clinical_trial), 0) AS num_clinical_trial_sum,
        COALESCE(SUM(num_paper_citation), 0) AS num_paper_citation_sum,
        COALESCE(SUM(num_citing_patent), 0) AS num_citing_patent_sum,
        COALESCE(SUM(num_citing_clinical_trial), 0) AS num_citing_clinical_trial_sum,
        COALESCE(SUM(num_citing_policy), 0) AS num_citing_policy_sum,
        COALESCE(SUM(num_citing_newsfeed), 0) AS num_citing_newsfeed_sum
    FROM `{df_grant_ref}`
    WHERE grant_id IN ({grants.sql})
    """

    df = read_from_sql(sql, client, job_config=job_config)

    # Extract the result (only one row)
    row = df.iloc[0] if not df.empty else {}
    logger.debug("%s", row)
    # Return the result dict, with the same structure as the original function
    return {
        "fundingAmount": {
            "attrName": "Funding Amount",
            "attrValue": row.get("funding_amount_sum", 0),
        },
        "numGrant": {"attrName": "Num of Grants", "attrValue": row.get("num_grant", 0)},
        "numPaper": {"attrName": "Paper", "attrValue": row.get("num_paper_sum", 0)},
        "numPatent": {"attrName": "Patent", "attrValue": row.get("num_patent_sum", 0)},
        "numClinicalTrial": {
            "attrName": "Clinical Trial",
            "attrValue": row.get("num_clinical_trial_sum", 0),
        },
        "numCitingPaper": {
            "attrName": "Paper Citation",
            "attrValue": row.get("num_paper_citation_sum", 0),
        },
        "numCitingPatent": {
            "attrName": "Patent Citation",
            "attrValue": row.get("num_citing_patent_sum", 0),
        },
        "numCitingClinicalTrial": {
            "attrName": "Clinical Trial Citation",
            "attrValue": row.get("num_citing_clinical_trial_sum", 0),
        },
        "numCitingPolicy": {
            "attrName": "Policy Citation",
            "attrValue": row.get("num_citing_policy_sum", 0),
        },
        "numCitingNews": {
            "attrName": "Newsfeed Citation",
            "attrValue": row.get("num_citing_newsfeed_sum", 0),
        },
    }
