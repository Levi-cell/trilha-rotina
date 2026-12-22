"""Os testes usam o banco isolado do Django e uma credencial descartável."""
import secrets
from unittest.mock import patch

from django.conf import settings
from django.db import DatabaseError
from django.test import Client, TestCase, override_settings

from .models import CheckIn


@override_settings(TRILHA_TOKEN=secrets.token_urlsafe(32))
class ApiTests(TestCase):
    def setUp(self):
        self.api = Client(
            enforce_csrf_checks=True, HTTP_AUTHORIZATION="Bearer " + settings.TRILHA_TOKEN
        )
        self.data = {"date": "2027-01-03", "id": "simulado", "done": True}

    def send(self, **changes):
        return self.api.post("/api/check", self.data | changes, content_type="application/json")

    def test_public_health_and_restricted_data(self):
        self.assertEqual(self.client.get("/health").json(), {"ok": True})
        for header in ("", "Bearer wrong", "Basic wrong"):
            response = self.client.get("/api/state", HTTP_AUTHORIZATION=header)
            self.assertEqual(response.status_code, 401)
            self.assertEqual(response.headers["WWW-Authenticate"], "Bearer")
            self.assertEqual(self.client.post(
                "/api/check", self.data, content_type="application/json",
                HTTP_AUTHORIZATION=header
            ).status_code, 401)
        self.assertFalse(CheckIn.objects.exists())

    def test_untrusted_host_and_wrong_methods(self):
        self.assertEqual(self.client.get("/health", HTTP_HOST="host-invalido.test").status_code, 400)
        self.assertEqual(self.api.get("/api/check").status_code, 405)
        self.assertEqual(self.api.post("/api/state").status_code, 403)
        self.assertEqual(self.client.post("/api/state").status_code, 405)
        self.assertEqual(self.client.get("/admin/").status_code, 404)

    def test_same_check_twice_and_undo_twice(self):
        self.assertEqual(self.api.get("/api/state").json(), {"done": {}})
        self.assertEqual(self.send().json(), {"ok": True})
        created = CheckIn.objects.get().created_at
        self.assertEqual(self.send().json(), {"ok": True})
        self.assertEqual(CheckIn.objects.get().created_at, created)
        self.assertEqual(self.api.get("/api/state").json(), {"done": {"2027-01-03": ["simulado"]}})
        for _ in range(2):
            self.assertEqual(self.send(done=False).json(), {"ok": True})
        self.assertEqual(self.api.get("/api/state").json(), {"done": {}})

    def test_unique_per_day_and_task(self):
        self.send(date="2027-01-01", id="concurso-1")
        self.send(date="2027-01-02", id="concurso-1")
        self.send(date="2027-01-01", id="concurso-2")
        self.send(date="2027-01-01", id="concurso-1", done=False)
        state = self.api.get("/api/state")
        self.assertIn("no-store", state.headers["Cache-Control"])
        self.assertEqual(state.json()["done"], {
            "2027-01-01": ["concurso-2"],
            "2027-01-02": ["concurso-1"],
        })

    def test_unsupported_or_large_payload(self):
        self.assertEqual(self.api.post("/api/check", self.data).status_code, 415)
        self.assertEqual(self.send(id="a" * 3000).status_code, 413)
        for raw in (b"null", b"invalid", b"{}", b"[]", b"\xff", b"("):
            self.assertEqual(self.api.post("/api/check", raw, content_type="application/json").status_code, 400)

    def test_invalid_check_rejected_without_writes(self):
        for key, values in {
            "id": ["", "a" * 81, 9, None, ["a"], "a/b", "a b", "A"],
            "date": ["2026-02-29", "", "20270101", "2027-01-01 18:00", None, 25],
            "done": [0, 1, None, "yes", {}],
            "extra": [True],
        }.items():
            for value in values:
                with self.subTest(key=key, value=value):
                    self.assertEqual(self.send(**{key: value}).status_code, 400)
        self.assertFalse(CheckIn.objects.exists())

    def test_database_error_is_not_reported_as_success(self):
        with patch.object(CheckIn.objects, "get_or_create", side_effect=DatabaseError("private")):
            result = self.send()
        self.assertEqual(result.status_code, 503)
        self.assertFalse(result.json()["ok"])
        self.assertNotIn(b"private", result.content)
        self.assertFalse(CheckIn.objects.exists())
