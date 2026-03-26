from __future__ import annotations

import io
import json
import random
import string
import threading
from copy import deepcopy
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd


STORE_PATH = Path(__file__).resolve().parent / "custom_sessions.json"
STORE_LOCK = threading.Lock()
SESSION_ID_LENGTH = 4
MIN_BRANDS = 2
MIN_ATTRIBUTES = 2


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _load_store() -> dict:
    if not STORE_PATH.exists():
        return {"sessions": {}}

    with STORE_PATH.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def _save_store(store: dict) -> None:
    STORE_PATH.parent.mkdir(parents=True, exist_ok=True)
    with STORE_PATH.open("w", encoding="utf-8") as handle:
        json.dump(store, handle, indent=2)


def _sanitize_session_id(session_id: str) -> str:
    normalized = "".join(ch for ch in str(session_id).upper() if ch.isalnum())
    if len(normalized) != SESSION_ID_LENGTH:
        raise ValueError("Session ID must be exactly 4 alphanumeric characters.")
    return normalized


def _clean_text(value: str) -> str:
    return " ".join(str(value).strip().split())


def _clean_header(value: str) -> str:
    text = _clean_text(value)
    if text.lower().startswith("unnamed:"):
        return ""
    return text


def _normalize_list(items, item_name: str, minimum: int) -> list[str]:
    if not isinstance(items, list):
        raise ValueError(f"{item_name} must be provided as a list.")

    cleaned = []
    seen = set()

    for raw_item in items:
        item = _clean_text(raw_item)
        if not item:
            continue

        dedupe_key = item.casefold()
        if dedupe_key in seen:
            continue

        seen.add(dedupe_key)
        cleaned.append(item)

    if len(cleaned) < minimum:
        raise ValueError(f"Please provide at least {minimum} {item_name}.")

    return cleaned


def _generate_session_id(existing_ids: set[str]) -> str:
    alphabet = string.ascii_uppercase + string.digits

    for _ in range(10_000):
        candidate = "".join(random.choice(alphabet) for _ in range(SESSION_ID_LENGTH))
        if candidate not in existing_ids:
            return candidate

    raise RuntimeError("Unable to generate a unique session ID.")


def _public_session(session: dict) -> dict:
    return {
        "session_id": session["session_id"],
        "title": session["title"],
        "overall_question": session["overall_question"],
        "brands": session["brands"],
        "attributes": session["attributes"],
        "published_at": session["published_at"],
        "response_count": len(session["responses"]),
    }


def create_session(payload: dict) -> dict:
    title = _clean_text(payload.get("title") or "Brand Evaluation Questionnaire")
    overall_question = _clean_text(
        payload.get("overall_question") or "How would you rate this company or brand overall?"
    )
    brands = _normalize_list(payload.get("brands", []), "companies or brands", MIN_BRANDS)
    attributes = _normalize_list(payload.get("attributes", []), "attributes", MIN_ATTRIBUTES)

    with STORE_LOCK:
        store = _load_store()
        session_id = _generate_session_id(set(store["sessions"].keys()))
        session = {
            "session_id": session_id,
            "title": title,
            "overall_question": overall_question,
            "brands": brands,
            "attributes": attributes,
            "published_at": _utc_now(),
            "responses": [],
        }
        store["sessions"][session_id] = session
        _save_store(store)

    return _public_session(session)


def parse_session_template(filename: str | None, file_bytes: bytes) -> dict:
    suffix = Path(filename or "").suffix.lower()

    if suffix == ".csv":
        try:
            dataframe = pd.read_csv(io.BytesIO(file_bytes))
        except UnicodeDecodeError:
            dataframe = pd.read_csv(io.BytesIO(file_bytes), encoding="latin-1")
    elif suffix == ".xlsx":
        try:
            dataframe = pd.read_excel(io.BytesIO(file_bytes))
        except ImportError as exc:
            raise ValueError(
                "Excel template upload requires the openpyxl package on the backend."
            ) from exc
    else:
        raise ValueError("Upload a .csv or .xlsx template in the worked-example format.")

    dataframe = dataframe.dropna(axis=0, how="all")
    if dataframe.empty or len(dataframe.columns) < 3:
        raise ValueError(
            "The template is empty. Include one attribute column and at least two brand columns."
        )

    brands = _normalize_list(
        [_clean_header(column) for column in dataframe.columns.tolist()[1:]],
        "companies or brands",
        MIN_BRANDS,
    )
    attributes = _normalize_list(
        dataframe.iloc[:, 0].tolist(),
        "attributes",
        MIN_ATTRIBUTES,
    )

    return {
        "brands": brands,
        "attributes": attributes,
        "column_label": _clean_header(dataframe.columns.tolist()[0]) or "Attributes",
    }


def get_session(session_id: str) -> dict:
    normalized_id = _sanitize_session_id(session_id)

    with STORE_LOCK:
        store = _load_store()
        session = store["sessions"].get(normalized_id)

    if not session:
        raise ValueError("No published questionnaire was found for that session ID.")

    return deepcopy(session)


def add_response(session_id: str, payload: dict) -> dict:
    normalized_id = _sanitize_session_id(session_id)
    respondent_name = _clean_text(payload.get("respondent_name") or "")
    overall_ratings = payload.get("overall_ratings")
    attribute_ratings = payload.get("attribute_ratings")

    if not isinstance(overall_ratings, dict):
        raise ValueError("Overall ratings are missing or invalid.")

    if not isinstance(attribute_ratings, dict):
        raise ValueError("Attribute ratings are missing or invalid.")

    with STORE_LOCK:
        store = _load_store()
        session = store["sessions"].get(normalized_id)
        if not session:
            raise ValueError("No published questionnaire was found for that session ID.")

        validated_overall = {}
        for brand in session["brands"]:
            if brand not in overall_ratings:
                raise ValueError(f"Please rate {brand} overall.")
            rating = overall_ratings[brand]
            if not isinstance(rating, int) or rating < 1 or rating > 10:
                raise ValueError(f"Overall rating for {brand} must be an integer from 1 to 10.")
            validated_overall[brand] = rating

        validated_attributes = {}
        for brand in session["brands"]:
            brand_ratings = attribute_ratings.get(brand)
            if not isinstance(brand_ratings, dict):
                raise ValueError(f"Attribute ratings for {brand} are missing.")

            validated_attributes[brand] = {}
            for attribute in session["attributes"]:
                if attribute not in brand_ratings:
                    raise ValueError(f"Please rate {brand} on {attribute}.")
                rating = brand_ratings[attribute]
                if not isinstance(rating, int) or rating < 1 or rating > 10:
                    raise ValueError(
                        f"Rating for {brand} on {attribute} must be an integer from 1 to 10."
                    )
                validated_attributes[brand][attribute] = rating

        responses = session["responses"]
        responses.append(
            {
                "response_id": len(responses) + 1,
                "respondent_name": respondent_name,
                "submitted_at": _utc_now(),
                "overall_ratings": validated_overall,
                "attribute_ratings": validated_attributes,
            }
        )
        _save_store(store)

        return {
            "session_id": normalized_id,
            "response_count": len(responses),
            "respondent_name": respondent_name,
        }


def _build_preference_dataframe(session: dict) -> pd.DataFrame:
    brands = session["brands"]
    rows = []
    used_labels = {}

    for index, response in enumerate(session["responses"], start=1):
        base_label = response["respondent_name"] or f"Resp{index}"
        used_labels[base_label] = used_labels.get(base_label, 0) + 1
        label = (
            base_label
            if used_labels[base_label] == 1
            else f"{base_label}-{used_labels[base_label]}"
        )

        row = {"Respondent": label}
        for brand in brands:
            row[brand] = response["overall_ratings"][brand]
        rows.append(row)

    return pd.DataFrame(rows)


def _build_perceptual_dataframe(session: dict) -> pd.DataFrame:
    rows = []

    for brand in session["brands"]:
        row = {"Brand": brand}
        for attribute in session["attributes"]:
            scores = [
                response["attribute_ratings"][brand][attribute]
                for response in session["responses"]
            ]
            row[attribute] = round(sum(scores) / len(scores), 2)
        rows.append(row)

    return pd.DataFrame(rows)


def _build_csv_text(dataframe: pd.DataFrame) -> str:
    return dataframe.to_csv(index=False)


def get_session_results(session_id: str, process_jsm) -> dict:
    session = get_session(session_id)
    response_count = len(session["responses"])

    if response_count == 0:
        return {
            "session": _public_session(session),
            "response_count": 0,
            "map_data": None,
            "exports": None,
        }

    perceptual_df = _build_perceptual_dataframe(session)
    preference_df = _build_preference_dataframe(session)

    return {
        "session": _public_session(session),
        "response_count": response_count,
        "map_data": process_jsm(perceptual_df, preference_df),
        "exports": {
            "perceptual_csv": _build_csv_text(perceptual_df),
            "preference_csv": _build_csv_text(preference_df),
        },
    }
