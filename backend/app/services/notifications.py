import smtplib
from email.message import EmailMessage
from urllib.parse import quote
import httpx
from sqlalchemy.orm import Session
from app.config import settings
from app.models import Notification


def create_dashboard_notification(
    db: Session,
    title: str,
    message: str,
    order_id: int | None = None,
    channel: str = "dashboard",
) -> Notification:
    notif = Notification(
        order_id=order_id,
        title=title,
        message=message,
        channel=channel,
        is_read=False,
    )
    db.add(notif)
    db.commit()
    db.refresh(notif)
    return notif


def send_owner_email_notification(subject: str, body: str) -> bool:
    """Send email notification to owner if SMTP is configured. Fails silently in dev."""
    if not (settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD and settings.OWNER_NOTIFICATION_EMAIL):
        return False
    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = settings.SMTP_USER
        msg["To"] = settings.OWNER_NOTIFICATION_EMAIL
        msg.set_content(body)

        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception:
        return False


def build_whatsapp_link(phone_number: str, message: str) -> str:
    digits = "".join(ch for ch in phone_number if ch.isdigit())
    if len(digits) == 10:
        digits = f"91{digits}"
    return f"https://wa.me/{digits}?text={quote(message)}"


def send_whatsapp_cloud_message(to_number: str, message: str) -> bool:
    """Send WhatsApp message via Official WhatsApp Business Cloud API if configured."""
    if not (settings.WHATSAPP_API_TOKEN and settings.WHATSAPP_PHONE_NUMBER_ID):
        return False
    digits = "".join(ch for ch in to_number if ch.isdigit())
    if len(digits) == 10:
        digits = f"91{digits}"

    url = f"https://graph.facebook.com/{settings.WHATSAPP_API_VERSION}/{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
    headers = {
        "Authorization": f"Bearer {settings.WHATSAPP_API_TOKEN}",
        "Content-Type": "application/json",
    }
    payload = {
        "messaging_product": "whatsapp",
        "to": digits,
        "type": "text",
        "text": {"body": message},
    }
    try:
        resp = httpx.post(url, headers=headers, json=payload, timeout=10.0)
        return resp.status_code in (200, 201)
    except Exception:
        return False
