import os
import time
import unittest
from unittest.mock import patch

import jwt

os.environ["JWT_SECRET"] = "ci-ai-test-secret-with-at-least-thirty-two-characters"

from app import create_app
from modelosAI import routes as model_routes
from sistemaExperto import routes as expert_routes

TEST_SECRET = os.environ["JWT_SECRET"]


def token(subject="507f1f77bcf86cd799439011", **extra):
    now = int(time.time())
    claims = {"sub": subject, "iat": now, "exp": now + 300, **extra}
    return jwt.encode(claims, TEST_SECRET, algorithm="HS256")


def authorization(subject="507f1f77bcf86cd799439011"):
    return {"Authorization": f"Bearer {token(subject)}"}


class AICommunicationTests(unittest.TestCase):
    def setUp(self):
        app = create_app()
        app.config.update(TESTING=True)
        self.client = app.test_client()

    def test_health_responds_without_running_models(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["X-Health-Status"], "healthy")
        self.assertEqual(response.headers["X-Content-Type-Options"], "nosniff")
        self.assertEqual(response.get_json()["service"], "swira-ai")

    def test_clinical_endpoint_checks_jwt_and_returns_api_contract(self):
        with patch.object(model_routes, "clinicPrediction", return_value=41.25):
            denied = self.client.post("/api/modelosAI/obtenerPrediccionClinica", json={})
            self.assertEqual(denied.status_code, 401)

            response = self.client.post(
                "/api/modelosAI/obtenerPrediccionClinica", json={}, headers=authorization(),
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"prediccionClinica": 41.25})

    def test_behavioral_endpoint_passes_validated_features_to_adapter(self):
        received = {}

        def fake_prediction(data):
            received.update(data)
            return 26.5

        with patch.object(model_routes, "conductualPrediction", side_effect=fake_prediction):
            response = self.client.post(
                "/api/modelosAI/obtenerPrediccionConductual",
                json={"Age": 52, "Education": 4, "PhysActivity": 1},
                headers=authorization("507f1f77bcf86cd799439012"),
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"prediccionConductual": 26.5})
        self.assertEqual(received["Education"], 4)
        self.assertEqual(received["PhysActivity"], 1)

    def test_expert_guide_endpoint_returns_expected_communication_shape(self):
        result = {
            "analisis": "Respuesta simulada",
            "explicaciones": ["Factor simulado"],
            "recomendaciones": ["Recomendación simulada"],
        }
        fake_compute = ({result_key: result[result_key] for result_key in result},
                        {"radar": {"values": []}}, 35.5, 12.25)
        with patch.object(expert_routes, "_compute_expert", return_value=fake_compute):
            response = self.client.post(
                "/api/sistemaExperto/obtenerGuiaCompleta",
                json={"clinico": {}, "conductual": {}},
                headers=authorization("507f1f77bcf86cd799439013"),
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {
            "prediccionClinica": 35.5,
            "prediccionConductual": 12.25,
            "resumen": "Respuesta simulada",
            "explicaciones": ["Factor simulado"],
            "recomendaciones": ["Recomendación simulada"],
            "datosGraficas": {"radar": {"values": []}},
        })

    def test_rejects_invalid_features_and_gmail_scoped_tokens(self):
        invalid = self.client.post(
            "/api/modelosAI/obtenerPrediccionClinica",
            json={"glu_suero": {"$gt": 0}}, headers=authorization("507f1f77bcf86cd799439014"),
        )
        self.assertEqual(invalid.status_code, 400)
        self.assertIn("glucosa en ayunas", invalid.get_json()["error"]["message"])

        scoped = token(
            "507f1f77bcf86cd799439015", aud="swira-gmail", scope="gmail:send-guide",
        )
        denied = self.client.post(
            "/api/modelosAI/obtenerPrediccionClinica", json={},
            headers={"Authorization": f"Bearer {scoped}"},
        )
        self.assertEqual(denied.status_code, 401)


if __name__ == "__main__":
    unittest.main()
