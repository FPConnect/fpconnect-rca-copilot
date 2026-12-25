"""Transactional e-mail over authenticated, encrypted SMTP."""

from email.message import EmailMessage
from email.utils import formataddr
import smtplib
import ssl

from app.core.config import settings

TIMEOUT_SECONDS = 15


class EmailDeliveryError(Exception):
    """The mail server refused the message or could not be reached."""


def send_registration_code(to: str, code: str, valid_minutes: int, language: str) -> None:
    """Send a registration code to the address being confirmed."""
    message = EmailMessage()
    message["From"] = formataddr(("OPSPECTA", settings.email_from))
    message["To"] = to
    if language == "en-US":
        message["Subject"] = "Your OPSPECTA confirmation code"
        message.set_content(
            f"Your code to create an OPSPECTA account is {code}.\n\n"
            f"It is valid for {valid_minutes} minutes. Do not share it with anyone.\n\n"
            "If you did not ask for this account, ignore this message.\n"
        )
    else:
        message["Subject"] = "Seu código de confirmação da OPSPECTA"
        message.set_content(
            f"Seu código para criar a conta na OPSPECTA é {code}.\n\n"
            f"Ele vale por {valid_minutes} minutos. Não compartilhe com ninguém.\n\n"
            "Se você não pediu este cadastro, ignore esta mensagem.\n"
        )

    context = ssl.create_default_context()
    try:
        if settings.smtp_port == 465:
            server = smtplib.SMTP_SSL(
                settings.smtp_host, 465, timeout=TIMEOUT_SECONDS, context=context
            )
        else:
            server = smtplib.SMTP(
                settings.smtp_host, settings.smtp_port, timeout=TIMEOUT_SECONDS
            )
        with server:
            if settings.smtp_port != 465:
                server.starttls(context=context)
            server.login(settings.smtp_username, settings.smtp_password)
            server.send_message(message)
    except (OSError, UnicodeError, smtplib.SMTPException) as exc:
        raise EmailDeliveryError(type(exc).__name__) from exc
