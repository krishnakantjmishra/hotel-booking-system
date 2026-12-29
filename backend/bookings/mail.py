import logging
from email.utils import parseaddr

import requests
from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def send_guest_email(subject, message, recipient):
    """Return provider acceptance only. Never log codes, addresses or response bodies."""
    sender = settings.DEFAULT_FROM_EMAIL
    if not sender:
        logger.error("Guest mail requires DEFAULT_FROM_EMAIL")
        return False
    try:
        if settings.BREVO_API_KEY:
            name, address = parseaddr(sender)
            response = requests.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={"api-key": settings.BREVO_API_KEY},
                json={
                    "sender": {"name": name or "Roamwell", "email": address},
                    "to": [{"email": recipient}],
                    "subject": subject,
                    "textContent": message,
                },
                timeout=(3, 8),
                allow_redirects=False,
            )
            if response.status_code == 201 and response.json().get("messageId"):
                return True
            logger.error("Brevo did not accept guest mail (HTTP %s)", response.status_code)
            return False

        if not settings.EMAIL_BACKEND or (
            settings.RENDER_EXTERNAL_HOSTNAME and settings.EMAIL_BACKEND in {
                "django.core.mail.backends.console.EmailBackend",
                "django.core.mail.backends.dummy.EmailBackend",
                "django.core.mail.backends.locmem.EmailBackend",
                "django.core.mail.backends.filebased.EmailBackend",
            }
        ):
            logger.error("Configure BREVO_API_KEY or a delivery backend for guest mail")
            return False
        return send_mail(subject, message, sender, [recipient], fail_silently=False) == 1
    except Exception as exc:
        logger.error("Guest mail failed (%s)", type(exc).__name__)
        return False
