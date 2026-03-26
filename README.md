# Joint Space Map Studio

Joint Space Map Studio is a full-stack market-mapping app for turning brand perception scores and respondent preference ratings into interactive visualizations. It combines a FastAPI backend with a React + Vite frontend to generate:

- 2D and 3D perceptual maps
- 2D and 3D Joint Space Maps (JSMs)
- attribute vectors and respondent preference vectors
- plain-English positioning insights
- a lightweight conjoint-style summary derived from the uploaded perceptual data
- publishable custom questionnaires with live result aggregation

## What The App Does

The app supports two main workflows:

1. Upload an existing perceptual CSV and preference CSV to generate maps immediately.
2. Create a custom questionnaire, publish a 4-character session ID, collect responses, and generate maps from the aggregated results.

The frontend also includes a worked OfficeStore example so users can understand the expected data shape before uploading their own files.

## Tech Stack

- Frontend: React 19, Vite, Plotly, Three.js / React Three Fiber
- Backend: FastAPI, pandas, NumPy, scikit-learn
- Analysis methods: PCA for projection, linear regression for respondent vectors, OLS-style conjoint summary
- Storage: local JSON file for custom session publishing and responses

## Repository Structure

```text
.
├── backend/
│   ├── main.py                 # FastAPI entry point
│   ├── engine.py               # JSM + PCA processing pipeline
│   ├── conjoint_engine.py      # Conjoint-style utility summary
│   ├── custom_sessions.py      # Publish/join/respond session logic
│   ├── custom_sessions.json    # Local data store for published sessions
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   └── components/
│   ├── public/examples/        # Worked example CSVs + prebuilt example map JSON
│   └── package.json
├── test_data/                  # Sample upload files for local testing
└── RUN_LOCAL.md                # Short local run notes
```

## Features

- Upload perceptual and preference CSVs from the browser
- Automatic normalization of perceptual data when brands are provided as rows or columns
- 2D and 3D PCA projections
- Brand, attribute, and respondent-level insights
- Radial attribute comparison view
- Conjoint-style part-worth and attribute-importance summary
- Custom questionnaire builder for collecting new survey responses
- Session share links using `?session=ABCD`
- Downloadable CSV exports from collected questionnaire data

## How The Data Works

### 1. Perceptual CSV

This file describes how brands score on attributes.

Example:

```csv
Brand,Innovative,Reliable,Affordable,Stylish,Performance
BrandA,8,7,6,5,8
BrandB,4,9,8,3,5
BrandC,9,5,3,9,9
```

Accepted shape:

- First column: brand name or attribute name
- Remaining columns: numeric attribute scores
- The backend can normalize either:
  - brands as rows, attributes as columns
  - attributes as rows, brands as columns

Minimum requirements:

- at least 2 brands
- at least 2 numeric attributes

### 2. Preference CSV

This file describes how respondents rate each brand overall.

Example:

```csv
Respondent,BrandA,BrandB,BrandC,BrandD,BrandE
Resp1,9,4,8,3,6
Resp2,5,8,4,9,5
Resp3,8,5,9,4,7
```

Expected shape:

- First column: respondent identifier
- Remaining columns: overall brand ratings
- Brand column names should match the brand names used in the perceptual file

## Local Development

### Prerequisites

- Python 3
- Node.js and npm

### Backend Setup

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
cd backend
uvicorn main:app --host 127.0.0.1 --port 8000
```

Backend will run at:

```text
http://127.0.0.1:8000
```

Quick health check:

```bash
curl http://127.0.0.1:8000/
```

### Frontend Setup

Open a second terminal:

```bash
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

Frontend will run at:

```text
http://127.0.0.1:5173
```

### Production Build

```bash
cd frontend
npm run build
```

## Using The App

### Upload Workflow

1. Start backend and frontend.
2. Open the frontend in the browser.
3. Walk through the built-in example or go directly to the upload workspace.
4. Upload:
   - a perceptual CSV
   - a preference CSV
5. Generate the maps and review the outputs.

Outputs include:

- perceptual map
- joint space map
- brand insights
- respondent preference vectors
- PCA component formulas
- radial attribute comparison
- conjoint-style utility summary

### Custom Questionnaire Workflow

1. Enter the custom studio from the example flow.
2. Build a questionnaire by typing brands and attributes, or by uploading a worked-example-style template.
3. Publish the questionnaire to receive a 4-character session ID.
4. Share the generated session link with respondents.
5. Respondents join the session, complete 1-10 ratings, and submit.
6. Refresh results to generate live perceptual and joint space maps from the collected responses.

Notes:

- Custom questionnaire template upload accepts `.csv` and `.xlsx`.
- Published session data is stored locally in `backend/custom_sessions.json`.
- Session IDs are exactly 4 alphanumeric characters.

## Example Files

Useful sample files are already included in the repo:

- [`test_data/perceptual.csv`](test_data/perceptual.csv)
- [`test_data/preference.csv`](test_data/preference.csv)
- [`frontend/public/examples/officestore-perceptual.csv`](frontend/public/examples/officestore-perceptual.csv)
- [`frontend/public/examples/officestore-preference.csv`](frontend/public/examples/officestore-preference.csv)

## API Overview

### Core Map Generation

- `GET /`
  - health/status endpoint
- `POST /api/map`
  - multipart upload with:
    - `perceptual_file`
    - `preference_file`

### Custom Session Endpoints

- `POST /api/custom-sessions`
  - create and publish a questionnaire
- `POST /api/custom-sessions/template`
  - parse a CSV or XLSX template and extract brands/attributes
- `GET /api/custom-sessions/{session_id}`
  - fetch published session metadata
- `POST /api/custom-sessions/{session_id}/responses`
  - submit a respondent's ratings
- `GET /api/custom-sessions/{session_id}/results`
  - fetch aggregated results, generated map data, and CSV exports

## Analysis Pipeline

At a high level, the backend does the following:

1. Validates and normalizes the perceptual dataset.
2. Runs PCA to project brand positions into 2D and 3D.
3. Computes attribute loading vectors from the PCA loadings.
4. Fits linear regressions per respondent to estimate preference-direction vectors in map space.
5. Generates narrative insights for brands, attributes, and respondents.
6. Converts continuous attribute scores into coarse categorical levels and runs an OLS-style conjoint summary.

## Troubleshooting

### Backend does not start

- Make sure the virtual environment is active.
- Reinstall dependencies with `pip install -r backend/requirements.txt`.

### Frontend cannot reach the API

- Confirm the backend is running on `http://localhost:8000`.
- Start the backend before using the frontend upload flow.

### Upload returns a 400 error

- Check that both uploaded files are CSVs.
- Make sure brand names align between the perceptual and preference files.
- Make sure the perceptual file contains at least two brands and two numeric attributes.

### Custom questionnaire results are empty

- A published session needs at least one submitted response before map results can be generated.

## Notes For Developers

- CORS is currently open to all origins in development.
- Custom sessions are persisted in a local JSON file, so this setup is best suited to local demos or lightweight internal use unless persistent storage is upgraded.
- The frontend currently assumes the backend is available at `http://localhost:8000`.

## License

No license file is currently included in this repository. Add one before distributing or open-sourcing the project.
