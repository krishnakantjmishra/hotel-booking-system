from unittest.mock import patch

import requests
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from .models import OTPRequest


@override_settings(BREVO_API_KEY="test-key", DEFAULT_FROM_EMAIL="sender@example.invalid")
class MailTests(TestCase):
    def request_code(self):
        return APIClient().post("/api/v1/bookings/otp/request/",
                                {"email": "guest@example.invalid"}, format="json")

    @patch("bookings.mail.requests.post")
    def test_accepted(self, post):
        post.return_value.status_code = 201
        post.return_value.json.return_value = {"messageId": "test-id"}
        result = self.request_code()
        self.assertEqual(result.status_code, 200)
        payload = post.call_args.kwargs["json"]
        self.assertEqual(payload["to"][0]["email"], "guest@example.invalid")
        code = payload["textContent"].split(" is ")[1][:6]
        self.assertNotIn(code, result.content.decode())
        self.assertTrue(OTPRequest.objects.get().check_otp(code))

    @patch("bookings.mail.requests.post")
    def test_rejected(self, post):
        post.return_value.status_code = 401
        self.assertEqual(self.request_code().status_code, 503)
        self.assertTrue(OTPRequest.objects.get().used)

    @patch("bookings.mail.requests.post", side_effect=requests.Timeout)
    def test_timeout(self, post):
        self.assertEqual(self.request_code().status_code, 503)
        self.assertTrue(OTPRequest.objects.get().used)

    @override_settings(BREVO_API_KEY="", EMAIL_BACKEND=None)
    def test_unconfigured(self):
        self.assertEqual(self.request_code().status_code, 503)

    @override_settings(BREVO_API_KEY="", EMAIL_BACKEND="django.core.mail.backends.smtp.EmailBackend")
    @patch("bookings.mail.send_mail", return_value=0)
    def test_smtp_zero_messages(self, send):
        self.assertEqual(self.request_code().status_code, 503)
