import logging

import requests
from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def send_guest_email(subject, message, recipient):
    """Return provider acceptance only. Never log codes, addresses or response bodies."""
    try:
        if settings.MAIL_RELAY_SECRET:
            if len(settings.MAIL_RELAY_SECRET) < 32 or not settings.MAIL_RELAY_URL.startswith("https://"):
                logger.error("Invalid SMTP relay configuration")
                return False
            response = requests.post(
                settings.MAIL_RELAY_URL,
                headers={"Authorization": "Bearer " + settings.MAIL_RELAY_SECRET},
                json={"subject": subject, "message": message, "recipient": recipient},
                timeout=(3, 15),
                allow_redirects=False,
            )
            if response.status_code == 200 and response.json().get("accepted") is True:
                return True
            logger.error("SMTP relay did not accept mail (HTTP %s)", response.status_code)
            return False

        sender = settings.DEFAULT_FROM_EMAIL
        if not sender or not settings.EMAIL_BACKEND or (
            settings.RENDER_EXTERNAL_HOSTNAME and settings.EMAIL_BACKEND in {
                "django.core.mail.backends.console.EmailBackend",
                "django.core.mail.backends.dummy.EmailBackend",
                "django.core.mail.backends.locmem.EmailBackend",
                "django.core.mail.backends.filebased.EmailBackend",
            }
        ):
            logger.error("Configure MAIL_RELAY_SECRET or a delivery backend for guest mail")
            return False
        return send_mail(subject, message, sender, [recipient], fail_silently=False) == 1
    except Exception as exc:
        logger.error("Guest mail failed (%s)", type(exc).__name__)
        return False
