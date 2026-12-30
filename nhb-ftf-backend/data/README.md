# Data folder

The website reads its data from BigQuery. Only three small files are read from this folder:

| File | Purpose |
|---|---|
| `bigquery_prediction_columns.json` | BigQuery table and topics of each prediction model, for the main view |
| `field_coords.json` | Positions of the research fields in the grant view |
| `grant_field_l0_dict.json` | Names of the research fields in the grant view |
