from __future__ import annotations

import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from src.config import load_notification_config

logger = logging.getLogger(__name__)

SMTP_HOST = "smtp.gmail.com"
SMTP_PORT = 465


def send_scrape_report(report_html: str, subject: str) -> bool:
    config = load_notification_config()
    if not config.email_configured:
        logger.info("Email not configured, skipping report email")
        return False

    return _send_html_email(
        sender=config.email_sender,
        password=config.email_password,
        recipients=list(config.email_recipients),
        subject=subject,
        html_body=report_html,
    )


def send_oos_alert(products: list[dict]) -> bool:
    config = load_notification_config()
    if not config.email_configured:
        logger.info("Email not configured, skipping OOS alert email")
        return False

    rows = "\n".join(
        f'<tr><td>{p["product_name"]}</td>'
        f'<td>{p["platform_name"]}</td>'
        f'<td>{p["consecutive_scrapes"]}</td></tr>'
        for p in products
    )

    html = f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;padding:16px;">
  <h2 style="color:#e74c3c;">Out-of-Stock Alert</h2>
  <p>{len(products)} product(s) have been out of stock for multiple consecutive scrapes.</p>
  <table style="border-collapse:collapse;width:100%;">
    <tr style="background:#ecf0f1;">
      <th style="padding:8px;text-align:left;">Product</th>
      <th style="padding:8px;text-align:left;">Platform</th>
      <th style="padding:8px;text-align:right;">Consecutive OOS</th>
    </tr>
    {rows}
  </table>
</body></html>"""

    return _send_html_email(
        sender=config.email_sender,
        password=config.email_password,
        recipients=list(config.email_recipients),
        subject="[ALERT] Products Out of Stock",
        html_body=html,
    )


def _send_html_email(
    sender: str,
    password: str,
    recipients: list[str],
    subject: str,
    html_body: str,
) -> bool:
    msg = MIMEMultipart("alternative")
    msg["From"] = sender
    msg["To"] = ", ".join(recipients)
    msg["Subject"] = subject
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT) as server:
            server.login(sender, password)
            server.sendmail(sender, recipients, msg.as_string())
        logger.info("Email sent: %s", subject)
        return True
    except Exception:
        logger.error("Failed to send email: %s", subject, exc_info=True)
        return False
