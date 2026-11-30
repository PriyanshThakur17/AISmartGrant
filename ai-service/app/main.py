"""
ai-service/app/main.py — FastAPI service for Smart Grant ANN inference & explainability.
"""

import os
import json
import numpy as np
import pandas as pd
import joblib
from typing import Optional, Dict, Any
from pydantic import BaseModel, Field
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

os.environ['KERAS_BACKEND'] = 'torch'
import keras

app = FastAPI(
    title="AI Smart Grant Evaluation Service",
    description="Multi-output neural network scoring service with local model artifacts & explainability.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ARTIFACTS_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'artifacts')
MODEL_PATH = os.path.join(ARTIFACTS_DIR, 'model.keras')
if not os.path.exists(MODEL_PATH) and os.path.exists(os.path.join(ARTIFACTS_DIR, 'fundify.keras')):
    MODEL_PATH = os.path.join(ARTIFACTS_DIR, 'fundify.keras')
PREPROCESSOR_PATH = os.path.join(ARTIFACTS_DIR, 'preprocessor.joblib')
METRICS_PATH = os.path.join(ARTIFACTS_DIR, 'metrics.json')

model = None
preprocessor = None
metrics = {}

@app.on_event("startup")
def load_artifacts():
    global model, preprocessor, metrics
    if os.path.exists(PREPROCESSOR_PATH):
        preprocessor = joblib.load(PREPROCESSOR_PATH)
        print("[INFO] Preprocessor loaded successfully.")
    else:
        print(f"[WARN] Preprocessor not found at {PREPROCESSOR_PATH}")

    if os.path.exists(MODEL_PATH):
        model = keras.models.load_model(MODEL_PATH)
        print("[INFO] Smart Grant ANN model loaded successfully.")
    else:
        print(f"[WARN] Model not found at {MODEL_PATH}")

    if os.path.exists(METRICS_PATH):
        with open(METRICS_PATH, 'r') as f:
            metrics = json.load(f)

class ProposalFeatures(BaseModel):
    title: Optional[str] = "Grant Proposal"
    budget: float = Field(..., gt=0, description="Requested budget in USD")
    duration: int = Field(12, ge=1, le=120, description="Project duration in months")
    teamSize: int = Field(3, ge=1, le=50, description="Number of team members")
    teamExperience: float = Field(5.0, ge=0, le=50, description="Average team experience in years")
    expectedROI: float = Field(100.0, description="Expected ROI / Impact %")
    innovationScore: float = Field(5.0, ge=1, le=10, description="Innovation score (1 to 10)")
    previousProjects: int = Field(1, ge=0, description="Number of prior completed projects")
    category: Optional[str] = "Computer Science & AI"
    grantType: Optional[str] = "RESEARCH"
    riskLevel: Optional[str] = "LOW"

class PredictionResponse(BaseModel):
    modelVersion: str
    approvalProbability: float
    priority: str
    predictedCategory: str
    riskScore: float
    explanation: Dict[str, float]
    caveat: str
    status: str

@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "smart-grant-ai-service",
        "modelLoaded": model is not None,
        "preprocessorLoaded": preprocessor is not None,
    }

@app.get("/model-info")
def model_info():
    return {
        "modelVersion": metrics.get("model_version", "smart-grant-v1.0-ann"),
        "architecture": "Multi-Task ANN: Shared Dense(64, ReLU) -> Dropout(0.2) -> Dense(32, ReLU) -> 4 Multi-Task Heads",
        "metrics": metrics,
        "syntheticDataCaveat": (
            "Visibly labeled synthetic data: This model was trained on 10,000 synthetic "
            "grant proposal records with deterministic rules for verification. It does NOT "
            "represent real-world government funding decisions."
        ),
    }

def compute_feature_attribution(input_vector, base_prediction):
    """
    Compute input feature attributions via sensitivity perturbation against feature baselines.
    Accurately labeled as feature attribution.
    """
    feature_names = preprocessor['feature_names']
    num_cols = preprocessor['num_cols']
    attributions = {}

    orig_vec = input_vector.copy()
    for i, col in enumerate(num_cols):
        perturbed_plus = orig_vec.copy()
        perturbed_plus[0, i] += 1.0
        preds_plus = model.predict(perturbed_plus, verbose=0)
        prob_plus = float(preds_plus['approval_probability'][0][0])
        diff = prob_plus - base_prediction
        attributions[col] = round(diff, 4)

    return attributions

@app.post("/predict", response_model=PredictionResponse)
def predict(features: ProposalFeatures):
    if model is None or preprocessor is None:
        raise HTTPException(status_code=503, detail="AI model or preprocessing artifacts not loaded.")

    try:
        num_cols = preprocessor['num_cols']
        cat_cols = preprocessor['cat_cols']

        num_df = pd.DataFrame([{
            'budget': features.budget,
            'duration': features.duration,
            'team_size': features.teamSize,
            'team_experience': features.teamExperience,
            'expected_roi': features.expectedROI,
            'innovation_score': features.innovationScore,
            'previous_projects': features.previousProjects,
        }])[num_cols]

        num_scaled = preprocessor['scaler'].transform(num_df)

        cat_df = pd.DataFrame([{
            'category': features.category or "Computer Science & AI",
            'grant_type': features.grantType or "RESEARCH",
            'risk_level': features.riskLevel or "LOW",
        }])[cat_cols]

        cat_encoded = preprocessor['encoder'].transform(cat_df)
        X = np.hstack([num_scaled, cat_encoded]).astype(np.float32)

        raw_preds = model.predict(X, verbose=0)

        approval_prob = float(raw_preds['approval_probability'][0][0])
        priority_idx = int(np.argmax(raw_preds['priority'][0]))
        category_idx = int(np.argmax(raw_preds['category'][0]))
        risk_score = float(raw_preds['risk_score'][0][0])

        priorities = preprocessor.get('priorities', ['low', 'medium', 'high'])
        categories = preprocessor.get('categories', [
            'Computer Science & AI',
            'Biotechnology & Health',
            'Clean Energy & Climate',
            'Advanced Materials & Quantum',
            'Social Innovation & Policy',
        ])

        pred_priority = priorities[priority_idx] if priority_idx < len(priorities) else 'medium'
        pred_category = categories[category_idx] if category_idx < len(categories) else 'Computer Science & AI'

        explanation = compute_feature_attribution(X, approval_prob)

        return PredictionResponse(
            modelVersion=metrics.get("model_version", "smart-grant-v1.0-ann"),
            approvalProbability=round(approval_prob, 4),
            priority=pred_priority,
            predictedCategory=pred_category,
            riskScore=round(risk_score, 4),
            explanation=explanation,
            caveat=(
                "Advisory AI estimation based on synthetic training data. "
                "Final decisions are strictly determined by human peer reviewers."
            ),
            status="success",
        )

    except Exception as e:
        print(f"Prediction error: {e}")
        raise HTTPException(status_code=500, detail=f"Inference execution failed: {str(e)}")
