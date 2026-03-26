# Run Locally

This project has two parts:

- `backend`: FastAPI + Python
- `frontend`: React + Vite

## Prerequisites

- Python 3 installed
- Node.js and npm installed

## 1. Create the Python Environment

From the project root:

```bash
cd /Users/NIKITA/Desktop/otherWork/JSM
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
```

## 2. Start the Backend

Open a terminal and run:

```bash
cd /Users/NIKITA/Desktop/otherWork/JSM
source .venv/bin/activate
cd backend
uvicorn main:app --host 127.0.0.1 --port 8000
```

Backend URL:

```text
http://127.0.0.1:8000
```

Quick health check:

```bash
curl http://127.0.0.1:8000/
```

## 3. Start the Frontend

Open a second terminal and run:

```bash
cd /Users/NIKITA/Desktop/otherWork/JSM/frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

Frontend URL:

```text
http://127.0.0.1:5173
```

## 4. Use the App

Open the frontend URL in your browser and upload:

- a perceptual CSV
- a preference CSV

Sample files are available here:

- `/Users/NIKITA/Desktop/otherWork/JSM/test_data/perceptual.csv`
- `/Users/NIKITA/Desktop/otherWork/JSM/test_data/preference.csv`

## Stopping the Servers

If you still have the terminal window open, press:

```bash
Ctrl + C
```

## If You Lost the Terminal Window

Find the process using a port:

```bash
lsof -nP -iTCP:8000 -sTCP:LISTEN
lsof -nP -iTCP:5173 -sTCP:LISTEN
```

Kill by PID:

```bash
kill 11826
kill 11896
```

If a normal `kill` does not stop the process, force it:

```bash
kill -9 11826
kill -9 11896
```

For this project, the current example PIDs were:

- backend on port `8000`: `11826`
- frontend on port `5173`: `11896`

Those PID values can change every time you restart the servers, so use `lsof` first if needed.

## One-Line Port-Based Kill Commands

If you want to stop whatever is using these ports without first copying the PID:

```bash
kill $(lsof -t -i:8000)
kill $(lsof -t -i:5173)
```

Force kill version:

```bash
kill -9 $(lsof -t -i:8000)
kill -9 $(lsof -t -i:5173)
```

## Notes

- Run backend and frontend in separate terminals.
- The backend must be running before the frontend can fetch map data.
- If the frontend fails with dependency issues, run `npm install` again inside `frontend/`.
