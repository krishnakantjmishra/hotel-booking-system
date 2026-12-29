"""Server-only Gmail SMTP delivery for the Django booking service."""
import hmac
import json
import os
import re
import smtplib
import ssl
from email.message import EmailMessage
from http import HTTPStatus


def deliver(environ):
    if environ["REQUEST_METHOD"] != "POST":
        return 405
    secret = os.getenv("MAIL_RELAY_SECRET", "").strip()
    if len(secret) < 32:
        return 503
    supplied = environ.get("HTTP_AUTHORIZATION", "")
    if not hmac.compare_digest(supplied.encode(), ("Bearer " + secret).encode()):
        return 401
    sender = os.getenv("EMAIL_HOST_USER", "").strip()
    password = os.getenv("EMAIL_HOST_PASSWORD", "").replace(" ", "")
    if not sender or not password:
        return 503
    try:
        size = int(environ.get("CONTENT_LENGTH") or 0)
        if not 0 < size <= 8192:
            return 400
        data = json.loads(environ["wsgi.input"].read(size))
        recipient, subject, body = data["recipient"], data["subject"], data["message"]
        if not re.fullmatch(r"[^\s@,;<>]+@[^\s@,;<>]+", recipient):
            return 400
        if subject == "Your Roamwell login code":
            if not re.fullmatch(r"Your Roamwell login code is [0-9]{6}\. It expires in 10 minutes\. Do not share it\.", body):
                return 400
        elif not subject.startswith("Booking confirmation - ") or "Your booking (id: " not in body:
            return 400
        mail = EmailMessage()
        mail["From"] = f"Roamwell <{sender}>"
        mail["To"] = recipient
        mail["Subject"] = subject
        mail.set_content(body)
    except (ValueError, TypeError, KeyError, AttributeError):
        return 400

    try:
        with smtplib.SMTP("smtp.gmail.com", 587, timeout=8) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            smtp.login(sender, password)
            if smtp.send_message(mail, from_addr=sender, to_addrs=[recipient]):
                return 502
    except OSError as exc:
        print("SMTP delivery failed", type(exc).__name__)
        return 502
    return 200


def app(environ, start_response):
    status = HTTPStatus(deliver(environ))
    start_response(f"{status.value} {status.phrase}",
                   [("Content-Type", "application/json"), ("Cache-Control", "no-store")])
    return [json.dumps({"accepted": status == 200}).encode()]
