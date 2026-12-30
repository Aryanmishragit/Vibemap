"""
VibeMap Phase 2: Dynamic AI Vibe Score Microservice (Python + scikit-learn)

Optional companion service referenced by ML_SERVICE_URL in server/.env.
When running, the Express API sends spot context to POST /predict and uses the
predicted 0-100 vibe_score. If offline, the backend automatically falls back
to its built-in deterministic heuristic scorer.

Run locally:
    pip install flask scikit-learn numpy
    python ml/vibe_score_service.py
"""

from flask import Flask, jsonify, request
import numpy as np
from sklearn.ensemble import RandomForestRegressor

app = Flask(__name__)

TAG_ORDER = ["sunset", "study", "cafe", "photo-op", "broke-friendly", "late-night"]
PRICE_MAP = {"Free": 0, "Low": 1, "Mid": 2}
CROWD_MAP = {"none": 0, "chill": 1, "moderate": 2, "peak": 3}


def build_feature_vector(hour: int, tags: list[str], price_tier: str, recent_checkins: int, crowd_status: str):
    tag_flags = [1 if t in tags else 0 for t in TAG_ORDER]
    sin_hour = np.sin(2 * np.pi * hour / 24.0)
    cos_hour = np.cos(2 * np.pi * hour / 24.0)
    return [
        sin_hour,
        cos_hour,
        PRICE_MAP.get(price_tier, 0),
        min(recent_checkins, 20),
        CROWD_MAP.get(crowd_status, 0),
        *tag_flags,
    ]


def train_bootstrap_model() -> RandomForestRegressor:
    """Trains a lightweight synthetic regressor matching VibeMap domain intuition."""
    rng = np.random.default_rng(42)
    X, y = [], []
    for _ in range(900):
        hour = int(rng.integers(0, 24))
        tags = [t for t in TAG_ORDER if rng.random() < 0.35] or ["sunset"]
        price = str(rng.choice(["Free", "Low", "Mid"], p=[0.5, 0.3, 0.2]))
        checkins = int(rng.integers(0, 12))
        crowd = str(rng.choice(["none", "chill", "moderate", "peak"]))

        score = 62.0
        if "sunset" in tags and 16 <= hour <= 19:
            score += 14
        if "late-night" in tags and (hour >= 21 or hour <= 3):
            score += 15
        if ("study" in tags or "cafe" in tags) and 9 <= hour <= 18:
            score += 11
        if "photo-op" in tags:
            score += 5
        if price == "Free":
            score += 6
        if crowd == "peak":
            score += 14
        elif crowd == "chill":
            score += 11
        elif crowd == "moderate":
            score += 7
        score += min(8, checkins * 1.4) + rng.normal(0, 2.0)

        X.append(build_feature_vector(hour, tags, price, checkins, crowd))
        y.append(float(np.clip(score, 35, 99)))

    model = RandomForestRegressor(n_estimators=80, random_state=42)
    model.fit(X, y)
    return model


MODEL = train_bootstrap_model()


@app.post("/predict")
def predict():
    payload = request.get_json(force=True, silent=True) or {}
    features = build_feature_vector(
        hour=int(payload.get("hour", 18)),
        tags=list(payload.get("tags", [])),
        price_tier=str(payload.get("price_tier", "Free")),
        recent_checkins=int(payload.get("recent_checkins", 0)),
        crowd_status=str(payload.get("latest_crowd_status", "none")),
    )
    prediction = float(MODEL.predict([features])[0])
    return jsonify({"vibe_score": int(round(np.clip(prediction, 0, 100)))})


@app.get("/health")
def health():
    return jsonify({"status": "ok", "model": "RandomForestRegressor"})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5001)
