"""Names and paths of the data sources: the only place where they are written out.

The data behind fundingthefrontier.com is private. Replace the "your-..." values with your own
Google Cloud project and datasets.
"""

# Google Cloud
BQ_PROJECT_ID = "your-project-id"

# BigQuery dataset of the grants, their impacts and the predictions
BQ_DATASET = "your_data_dataset"

# Selected grants of the user queries: tables deleted automatically after 24 hours
SELECTION_BQ_DATASET = "your_query_dataset"

# Local data folder: small files the backend reads (see data/README.md)
DATA_FOLDER = "./data"
