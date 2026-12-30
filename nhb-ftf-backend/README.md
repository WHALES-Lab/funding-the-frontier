<p align="center">
  <a href="https://fundingthefrontier.com/"><img src="docs/images/logo.svg" alt="Funding the Frontier" width="420"></a>
</p>

# Funding the Frontier: Backend

The backend of [Funding the Frontier](https://fundingthefrontier.com/) queries the data in BigQuery and calculates the results of each view. The website itself is in the folder `nhb-ftf-frontend`.

## Requirements

This project is built on the [Flask framework](https://flask.palletsprojects.com/en/stable/). It needs:

- Python 3.8 (tested with 3.8.3 and 3.8.20)
- [Redis](https://redis.io/), running on `localhost:6379`
- A Google Cloud project with the data in BigQuery
- The [Google Cloud CLI](https://cloud.google.com/sdk/docs/install), to sign in

## Step 1: Install the packages and Redis

```bash
cd nhb-ftf-backend
conda create -n ftf python=3.8
conda activate ftf
pip install -r requirements.txt
python -m nltk.downloader stopwords
```

The last command downloads the stop words of the word clouds. The backend does not start without them.

Then install and start Redis, which keeps the loading progress and the cached results. On macOS:

```bash
brew install redis
brew services start redis
```

On Ubuntu:

```bash
sudo apt install redis-server
```

To check that Redis runs, use `redis-cli ping`. It returns `PONG`.

## Step 2: Set the data source

The data is private and not part of this repository, so the backend does not start as downloaded. Replace the `your-...` values in `config/database_config.py` with your own Google Cloud project and BigQuery datasets.

### How to organize the tables

Put all tables in one BigQuery dataset (`BQ_DATASET`). Our dataset has about 50 tables, in six groups. The names below only show the idea; they are not the real table names:

| Group | What it holds | Example names |
| --- | --- | --- |
| Metadata | One row per item, with its attributes and measures. Each kind of item (grant, paper, patent, clinical trial, policy document, news article, researcher) has its own table. | `grant_metadata`, `paper_metadata`, `patent_metadata`, `clinical_trial_metadata` |
| Links (citations) | One row per link between two items: which grant funded which paper, and which paper is cited by a patent, clinical trial, policy document or news article. | `grant_to_paper`, `paper_to_patent`, `paper_to_policy` |
| Titles and text | The title, and for grants the abstract, of each item, kept apart from the metadata. | `grant_text`, `paper_title`, `patent_title` |
| Topics and classifications | The field, topic or class of each item, with the hierarchy of the topics. | `paper_topic`, `patent_class`, `topic_hierarchy` |
| Other attributes and lookups | Extra details of the items and reference lists, such as institutions. | `patent_assignee`, `paper_affiliation`, `institution_list` |
| Precomputed for the main view | Tables built from the groups above so that the main view loads fast. Build them again after each data update. | `mainview_link_*`, `mainview_title_*`, `mainview_topic_*` |

To add your own data, start with the metadata and link tables: they are what every view needs. The titles, topics and lookups add the details, and the main view tables come last, built from the rest.


## Step 3: Sign in to Google Cloud

The backend does not use a key file. Sign in once with an account that can access the project:

```bash
gcloud auth application-default login
gcloud auth application-default set-quota-project <your-project-id>
```

On a Google Cloud VM, do not sign in: the backend uses the service account attached to the VM.

## Step 4: Run the backend

For development:

```bash
python app.py
```

The backend then runs at `http://127.0.0.1:5001`.

For production, use Gunicorn behind a web server such as Nginx:

```bash
gunicorn -w 2 --threads 4 --worker-class gthread --timeout 900 -b 127.0.0.1:8000 wsgi:app
```

To check that it runs, open `/api/health`. It returns `ok`:

```bash
curl http://127.0.0.1:5001/api/health
```

## Step 5: Start the frontend

Start the backend first, then the frontend; see the README of `nhb-ftf-frontend`.

## License

*Funding the Frontier* is released under the [GNU Affero General Public License v3.0](../LICENSE) (AGPL-3.0). You may use, change and share the code. If you share a changed version, or let others use it over a network, you must offer them its source code under the same license.
