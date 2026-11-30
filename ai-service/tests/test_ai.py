"""
test_ai.py — Integration and Unit Tests for Fundify AI Service.
"""

import os
import sys
import json

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.main import app, load_artifacts

@pytest.fixture(scope="session", autouse=True)
def init_app():
    load_artifacts()

client = TestClient(app)

def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["modelLoaded"] is True
    assert data["preprocessorLoaded"] is True

def test_model_info_endpoint():
    response = client.get("/model-info")
    assert response.status_code == 200
    data = response.json()
    assert "modelVersion" in data
    assert "metrics" in data
    assert "syntheticDataCaveat" in data
    assert "synthetic" in data["syntheticDataCaveat"].lower()

def test_predict_finite_outputs_and_schema():
    payload = {
        "title": "Quantum Error Correction Neural Architectures",
        "budget": 250000.0,
        "duration": 24,
        "teamSize": 5,
        "teamExperience": 8.5,
        "expectedROI": 210.0,
        "innovationScore": 9.0,
        "previousProjects": 4,
        "category": "Computer Science & AI",
        "grantType": "RESEARCH",
        "riskLevel": "LOW",
    }
    response = client.post("/predict", json=payload)
    assert response.status_code == 200
    data = response.json()

    # Schema checks
    assert "modelVersion" in data
    assert "approvalProbability" in data
    assert "priority" in data
    assert "predictedCategory" in data
    assert "riskScore" in data
    assert "explanation" in data
    assert "caveat" in data

    # Finite bounds checks
    assert 0.0 <= data["approvalProbability"] <= 1.0
    assert 0.0 <= data["riskScore"] <= 1.0
    assert data["priority"] in ["low", "medium", "high"]
    assert np.isfinite(data["approvalProbability"])
    assert np.isfinite(data["riskScore"])

    # Attribution check
    assert len(data["explanation"]) > 0
    for k, v in data["explanation"].items():
        assert np.isfinite(v)

def test_predict_validation_errors():
    # Negative budget should trigger 422
    payload = {
        "budget": -500.0,
        "duration": 12,
        "teamSize": 3,
        "teamExperience": 2.0,
        "expectedROI": 50.0,
        "innovationScore": 5.0,
        "previousProjects": 1,
    }
    response = client.post("/predict", json=payload)
    assert response.status_code == 422
