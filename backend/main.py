from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import pandas as pd
import io
from engine import process_jsm
from custom_sessions import (
    create_session,
    get_session,
    add_response,
    get_session_results,
    parse_session_template,
)

app = FastAPI(title="JSM Engine API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # For dev
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"status": "ok", "message": "JSM Data Engine is running."}

@app.post("/api/map")
async def generate_map(
    perceptual_file: UploadFile = File(...),
    preference_file: UploadFile = File(...)
):
    try:
        perc_df = pd.read_csv(io.StringIO(str(await perceptual_file.read(), 'utf-8')))
        pref_df = pd.read_csv(io.StringIO(str(await preference_file.read(), 'utf-8')))
        
        result = process_jsm(perc_df, pref_df)
        return {"data": result}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/custom-sessions")
async def publish_custom_session(payload: dict):
    try:
        session = create_session(payload)
        return {"session": session}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/custom-sessions/template")
async def parse_custom_session_template(template_file: UploadFile = File(...)):
    try:
        parsed = parse_session_template(template_file.filename, await template_file.read())
        return parsed
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/custom-sessions/{session_id}")
async def fetch_custom_session(session_id: str):
    try:
        session = get_session(session_id)
        return {"session": {
            "session_id": session["session_id"],
            "title": session["title"],
            "overall_question": session["overall_question"],
            "brands": session["brands"],
            "attributes": session["attributes"],
            "published_at": session["published_at"],
            "response_count": len(session["responses"]),
        }}
    except Exception as e:
        raise HTTPException(status_code=404, detail=str(e))


@app.post("/api/custom-sessions/{session_id}/responses")
async def submit_custom_session_response(session_id: str, payload: dict):
    try:
        submission = add_response(session_id, payload)
        return {"submission": submission}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/custom-sessions/{session_id}/results")
async def fetch_custom_session_results(session_id: str):
    try:
        return get_session_results(session_id, process_jsm)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
