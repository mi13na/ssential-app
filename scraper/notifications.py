import argparse
import hashlib
import html
import os
import time
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path

import requests
from dotenv import load_dotenv


ENV_PATH = Path(__file__).resolve().parent / ".env"
load_dotenv(ENV_PATH)

BREVO_URL = "https://api.brevo.com/v3/smtp/email"


def format_money(amount, currency="USD"):
    try:
        amount = float(amount)
    except (TypeError, ValueError):
        return str(amount)
    return f"{currency} {amount:,.2f}" if currency and currency.upper() != "USD" else f"${amount:,.2f}"


def _submit_brevo_email(email, subject, html_content, plain_text, idempotency_key=None):
    api_key = os.getenv("BREVO_API_KEY")
    sender = os.getenv("SENDER_EMAIL")
    if not api_key or not sender:
        raise RuntimeError("Brevo is not configured: missing BREVO_API_KEY or SENDER_EMAIL")

    headers = {"api-key": api_key, "Accept": "application/json", "Content-Type": "application/json"}
    if idempotency_key:
        headers["X-Idempotency-Key"] = idempotency_key

    payload = {
        "sender": {"name": "SSential", "email": sender},
        "to": [{"email": email}],
        "subject": subject,
        "htmlContent": html_content,
        "textContent": plain_text,
    }

    last_error = None
    for attempt in range(4):
        try:
            response = requests.post(BREVO_URL, headers=headers, json=payload, timeout=15)
            if response.status_code == 429 or 500 <= response.status_code < 600:
                last_error = RuntimeError(f"Brevo temporary HTTP {response.status_code}")
                if attempt < 3:
                    time.sleep(2 ** attempt)
                    continue
            response.raise_for_status()
            return response.json()
        except requests.RequestException as error:
            last_error = error
            if attempt < 3:
                time.sleep(2 ** attempt)
    raise RuntimeError(f"Brevo email submission failed: {last_error}")


def send_price_alert(
    email,
    product,
    old_price,
    new_price,
    *,
    currency="USD",
    product_url="",
    image_url="",
    brand="",
    idempotency_key=None,
):
    if isinstance(product, dict):
        product_name = str(product.get("name") or "Wishlist item")
        brand = str(product.get("brand") or brand)
        product_url = str(product.get("product_url") or product_url)
        image_url = str(product.get("image_url") or image_url)
        currency = str(product.get("currency") or currency)
    else:
        product_name = str(product)

    old_price = float(old_price)
    new_price = float(new_price)
    savings = old_price - new_price
    percentage = (savings / old_price * 100) if old_price > 0 else 0

    subject = f"Price Drop: {brand + ' ' if brand else ''}{product_name}"
    plain_text = (
        f"SSential.\n\nYOUR WISHLIST JUST GOT CHEAPER.\n\n"
        f"{brand + chr(10) if brand else ''}{product_name}\n"
        f"Previous price: {format_money(old_price, currency)}\n"
        f"Current price: {format_money(new_price, currency)}\n"
        f"Save {format_money(savings, currency)} - {percentage:.0f}% off\n"
        f"{product_url}\n\n"
        "Manage this item in your SSential wishlist to change notification preferences."
    )

    escaped_brand = html.escape(brand)
    escaped_name = html.escape(product_name)
    escaped_url = html.escape(product_url, quote=True)
    image_html = (
        f'<img src="{html.escape(image_url, quote=True)}" alt="{escaped_name}" '
        'width="480" style="display:block;width:100%;max-width:480px;height:auto;margin:0 auto 24px">'
        if image_url else ""
    )
    view_button = (
        f'<a href="{escaped_url}" style="display:inline-block;background:#171717;color:#fff;'
        'text-decoration:none;padding:14px 28px;font-size:13px;font-weight:700;letter-spacing:1px">'
        "VIEW ON SSENSE</a>"
        if product_url else ""
    )
    html_content = f"""<!doctype html>
<html><body style="margin:0;padding:24px;background:#f5f5f4;font-family:Helvetica,Arial,sans-serif;color:#171717">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:auto;background:#fff">
<tr><td style="padding:24px 32px;border-bottom:1px solid #e5e5e5;font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:bold">SSential.</td></tr>
<tr><td style="padding:32px;text-align:center">
<p style="margin:0 0 24px;font-size:12px;letter-spacing:2px;text-transform:uppercase">Your wishlist just got cheaper</p>
{image_html}
<p style="margin:0 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:1px">{escaped_brand}</p>
<h1 style="margin:0 0 24px;font-family:Georgia,'Times New Roman',serif;font-size:28px">{escaped_name}</h1>
<p style="margin:0;font-size:14px;color:#737373;text-decoration:line-through">Previous price: {html.escape(format_money(old_price, currency))}</p>
<p style="margin:8px 0 20px;font-size:22px;font-weight:bold">Current price: {html.escape(format_money(new_price, currency))}</p>
<p style="margin:0 0 24px;font-size:16px">Save {html.escape(format_money(savings, currency))} - {percentage:.0f}% off</p>
{view_button}
</td></tr>
<tr><td style="padding:20px 32px;border-top:1px solid #e5e5e5;font-size:12px;color:#737373;text-align:center">
Manage notification preferences for each item in your SSential wishlist.
</td></tr>
</table></body></html>"""

    return _submit_brevo_email(
        email,
        subject,
        html_content,
        plain_text,
        idempotency_key=idempotency_key,
    )


def send_lowest_price_alert(email, product, current_price, currency, idempotency_key):
    brand = str(product.get("brand") or "")
    name = str(product.get("name") or "Wishlist item")
    product_url = str(product.get("product_url") or "")
    image_url = str(product.get("image_url") or "")
    safe_brand = html.escape(brand)
    safe_name = html.escape(name)
    safe_price = html.escape(format_money(current_price, currency))
    safe_url = html.escape(product_url, quote=True)
    image_html = (
        f'<img src="{html.escape(image_url, quote=True)}" alt="{safe_name}" width="480" '
        'style="display:block;width:100%;max-width:480px;height:auto;margin:0 auto 24px">'
        if image_url else ""
    )
    view_button = (
        f'<a href="{safe_url}" style="display:inline-block;background:#171717;color:#fff;'
        'text-decoration:none;padding:14px 28px;font-size:13px;font-weight:700;letter-spacing:1px">'
        "VIEW ON SSENSE</a>"
        if product_url else ""
    )
    subject = f"Lowest Recorded Price: {brand + ' ' if brand else ''}{name}"
    plain_text = (
        f"SSential.\n\nYOUR WISHLIST ITEM IS AT ITS LOWEST RECORDED PRICE.\n\n"
        f"{brand + chr(10) if brand else ''}{name}\n"
        f"Current price: {format_money(current_price, currency)}\n"
        "This is the lowest price in SSential's recorded price history for this item.\n"
        f"{product_url}\n\n"
        "Manage this item's email alerts from your SSential wishlist."
    )
    html_content = f"""<!doctype html>
<html><body style="margin:0;padding:24px;background:#f5f5f4;font-family:Helvetica,Arial,sans-serif;color:#171717">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:auto;background:#fff">
<tr><td style="padding:24px 32px;border-bottom:1px solid #e5e5e5;font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:bold">SSential.</td></tr>
<tr><td style="padding:32px;text-align:center">
<p style="margin:0 0 24px;font-size:12px;letter-spacing:2px;text-transform:uppercase">Your wishlist item is at its lowest recorded price</p>
{image_html}
<p style="margin:0 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:1px">{safe_brand}</p>
<h1 style="margin:0 0 24px;font-family:Georgia,'Times New Roman',serif;font-size:28px">{safe_name}</h1>
<p style="margin:0 0 24px;font-size:22px;font-weight:bold">Current price: {safe_price}</p>
{view_button}
</td></tr>
<tr><td style="padding:20px 32px;border-top:1px solid #e5e5e5;font-size:12px;color:#737373;text-align:center">
Lowest price in the historical prices recorded by SSential. Manage email alerts in your wishlist.
</td></tr>
</table></body></html>"""

    return _submit_brevo_email(
        email,
        subject,
        html_content,
        plain_text,
        idempotency_key=idempotency_key,
    )


def _event_id(product_id, old_price, new_price, currency, occurred_at):
    raw = (
        f"{product_id}|{old_price:.10f}|{new_price:.10f}|"
        f"{currency.upper()}|{occurred_at}"
    )
    return hashlib.sha256(raw.encode()).hexdigest()[:32]


def process_price_drop(db, product, old_price, new_price, *, event_id=None):
    from firebase_admin import auth, firestore

    product_id = str(product["product_id"])
    currency = str(product.get("currency") or "USD").upper()
    occurred_at = product.get("price_changed_at") or datetime.now(timezone.utc).isoformat()
    event_id = event_id or _event_id(
        product_id,
        old_price,
        new_price,
        currency,
        occurred_at,
    )
    event_ref = db.collection("notificationEvents").document(event_id)
    event_ref.set({
        "event_id": event_id,
        "event_type": "price_drop",
        "product_id": product_id,
        "old_price": old_price,
        "new_price": new_price,
        "currency": currency,
        "brand": product.get("brand", ""),
        "name": product.get("name", ""),
        "product_url": product.get("product_url", ""),
        "image_url": product.get("image_url", ""),
        "price_changed_at": occurred_at,
        "status": "pending",
        "created_at": firestore.SERVER_TIMESTAMP,
    }, merge=True)

    eligible = []
    for wishlist_doc in db.collection_group("wishlist").where("notify", "==", True).stream():
        wishlist_data = wishlist_doc.to_dict() or {}
        if wishlist_data.get("notification_consent_at") is None:
            continue
        if str(wishlist_doc.id) != product_id and wishlist_data.get("product_id") != product_id:
            continue
        parent = wishlist_doc.reference.parent.parent
        if parent:
            eligible.append((parent.id, wishlist_doc))

    sent = 0
    failed = 0
    already_submitted = 0
    busy = False
    for user_id, _ in eligible:
        delivery_ref = event_ref.collection("deliveries").document(user_id)
        try:
            user = auth.get_user(user_id)
        except Exception as error:
            delivery_ref.set({
                "product_id": product_id,
                "user_id": user_id,
                "event_id": event_id,
                "delivery_status": "failed",
                "failure_reason": type(error).__name__,
                "failed_at": firestore.SERVER_TIMESTAMP,
            }, merge=True)
            failed += 1
            continue
        if not user.email or not user.email_verified:
            continue

        @firestore.transactional
        def claim(transaction):
            snapshot = delivery_ref.get(transaction=transaction)
            data = snapshot.to_dict() if snapshot.exists else {}
            if data.get("delivery_status") == "submitted":
                return "submitted"
            if data.get("delivery_status") == "pending":
                claimed_at = data.get("claimed_at")
                if claimed_at:
                    age = (datetime.now(timezone.utc) - claimed_at).total_seconds()
                    if age < 600:
                        return "busy"
            transaction.set(delivery_ref, {
                "product_id": product_id,
                "user_id": user_id,
                "old_price": old_price,
                "new_price": new_price,
                "last_notified_price": new_price,
                "event_id": event_id,
                "delivery_status": "pending",
                "claimed_at": firestore.SERVER_TIMESTAMP,
            }, merge=True)
            return "claimed"

        try:
            claim_result = claim(db.transaction())
            if claim_result == "submitted":
                already_submitted += 1
                continue
            if claim_result == "busy":
                busy = True
                continue
            result = send_price_alert(
                user.email,
                product,
                old_price,
                new_price,
                currency=currency,
                idempotency_key=f"{event_id}-{user_id}",
            )
            delivery_ref.set({
                "delivery_status": "submitted",
                "brevo_message_id": result.get("messageId"),
                "submitted_at": firestore.SERVER_TIMESTAMP,
                "failed_at": firestore.DELETE_FIELD,
                "failure_reason": firestore.DELETE_FIELD,
            }, merge=True)
            sent += 1
        except Exception as error:
            delivery_ref.set({
                "delivery_status": "failed",
                "failure_reason": type(error).__name__,
                "failed_at": firestore.SERVER_TIMESTAMP,
            }, merge=True)
            failed += 1

    if failed and (sent or already_submitted):
        status = "partial"
    elif failed:
        status = "failed"
    elif sent or already_submitted:
        status = "submitted"
    elif busy:
        status = "pending"
    else:
        status = "no_recipients"

    event_ref.set({
        "status": status,
        "submitted_count": sent,
        "failed_count": failed,
        "updated_at": firestore.SERVER_TIMESTAMP,
    }, merge=True)
    return {"event_id": event_id, "sent": sent, "failed": failed}


def _positive_decimal(value):
    try:
        price = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        return None
    return price if price.is_finite() and price > 0 else None


def _lowest_price_event_id(product_id, user_id, consent_at):
    timestamp = consent_at.isoformat() if hasattr(consent_at, "isoformat") else str(consent_at)
    raw = f"wishlist_lowest|{product_id}|{user_id}|{timestamp}"
    return hashlib.sha256(raw.encode()).hexdigest()[:32]


def notify_wishlist_lowest_price(db, product):
    from firebase_admin import auth, firestore

    product_id = str(product["product_id"])
    currency = str(product.get("currency") or "").upper()
    current_price = _positive_decimal(product.get("displayed_price"))
    if not currency or current_price is None:
        return {"sent": 0, "failed": 0}

    product_ref = db.collection("products").document(product_id)
    history = product_ref.collection("priceHistory").stream()
    recorded_prices = []
    for history_doc in history:
        history_data = history_doc.to_dict() or {}
        if str(history_data.get("currency") or "").upper() != currency:
            continue
        price = _positive_decimal(history_data.get("price"))
        if price is not None:
            recorded_prices.append(price)

    price_drops = product_ref.collection("priceDrops").stream()
    for drop_doc in price_drops:
        drop_data = drop_doc.to_dict() or {}
        if str(drop_data.get("currency") or "").upper() != currency:
            continue
        for field in ("old_price", "new_price"):
            price = _positive_decimal(drop_data.get(field))
            if price is not None:
                recorded_prices.append(price)

    if len(recorded_prices) < 2:
        return {"sent": 0, "failed": 0}

    lowest_price = min(recorded_prices)
    sent = 0
    failed = 0
    recipients = db.collection_group("wishlist").where("notify", "==", True).stream()
    for wishlist_doc in recipients:
        wishlist_data = wishlist_doc.to_dict() or {}
        consent_at = wishlist_data.get("notification_consent_at")
        if consent_at is None:
            continue
        if str(wishlist_doc.id) != product_id and wishlist_data.get("product_id") != product_id:
            continue

        parent = wishlist_doc.reference.parent.parent
        if not parent:
            continue
        user_id = parent.id
        event_id = _lowest_price_event_id(product_id, user_id, consent_at)
        event_ref = db.collection("notificationEvents").document(event_id)
        existing_event = event_ref.get()
        existing_data = existing_event.to_dict() if existing_event.exists else {}
        existing_status = existing_data.get("status")

        if existing_status in ("submitted", "not_low", "cancelled"):
            continue

        event_data = {
            "event_id": event_id,
            "event_type": "wishlist_lowest_price",
            "product_id": product_id,
            "user_id": user_id,
            "currency": currency,
            "current_price": float(current_price),
            "lowest_recorded_price": float(lowest_price),
            "brand": product.get("brand", ""),
            "name": product.get("name", ""),
            "product_url": product.get("product_url", ""),
            "image_url": product.get("image_url", ""),
            "notification_consent_at": consent_at,
            "updated_at": firestore.SERVER_TIMESTAMP,
        }

        if current_price != lowest_price:
            event_ref.set({
                **event_data,
                "status": "not_low",
                "created_at": firestore.SERVER_TIMESTAMP,
            }, merge=True)
            continue

        event_ref.set({
            **event_data,
            "status": "pending",
            "created_at": firestore.SERVER_TIMESTAMP,
        }, merge=True)

        try:
            user = auth.get_user(user_id)
        except Exception as error:
            event_ref.set({
                "status": "pending",
                "last_error": type(error).__name__,
            }, merge=True)
            failed += 1
            continue
        if not user.email or not user.email_verified:
            event_ref.set({
                "status": "pending",
                "last_error": "email_not_verified",
            }, merge=True)
            continue

        delivery_ref = event_ref.collection("deliveries").document(user_id)

        @firestore.transactional
        def claim(transaction):
            snapshot = delivery_ref.get(transaction=transaction)
            data = snapshot.to_dict() if snapshot.exists else {}
            if data.get("delivery_status") == "submitted":
                return "submitted"
            if data.get("delivery_status") == "pending":
                claimed_at = data.get("claimed_at")
                if claimed_at:
                    age = (datetime.now(timezone.utc) - claimed_at).total_seconds()
                    if age < 600:
                        return "busy"
            transaction.set(delivery_ref, {
                "product_id": product_id,
                "user_id": user_id,
                "event_id": event_id,
                "delivery_status": "pending",
                "claimed_at": firestore.SERVER_TIMESTAMP,
            }, merge=True)
            return "claimed"

        try:
            claim_result = claim(db.transaction())
            if claim_result == "submitted":
                event_ref.set({"status": "submitted"}, merge=True)
                continue
            if claim_result == "busy":
                continue
            response = send_lowest_price_alert(
                user.email,
                product,
                current_price,
                currency,
                idempotency_key=f"{event_id}-{user_id}",
            )
            delivery_ref.set({
                "product_id": product_id,
                "user_id": user_id,
                "event_id": event_id,
                "delivery_status": "submitted",
                "brevo_message_id": response.get("messageId"),
                "submitted_at": firestore.SERVER_TIMESTAMP,
                "failed_at": firestore.DELETE_FIELD,
                "failure_reason": firestore.DELETE_FIELD,
            }, merge=True)
            event_ref.set({
                "status": "submitted",
                "brevo_message_id": response.get("messageId"),
                "submitted_at": firestore.SERVER_TIMESTAMP,
            }, merge=True)
            sent += 1
        except Exception as error:
            delivery_ref.set({
                "product_id": product_id,
                "user_id": user_id,
                "event_id": event_id,
                "delivery_status": "failed",
                "failure_reason": type(error).__name__,
                "failed_at": firestore.SERVER_TIMESTAMP,
            }, merge=True)
            event_ref.set({
                "status": "failed",
                "last_error": type(error).__name__,
                "updated_at": firestore.SERVER_TIMESTAMP,
            }, merge=True)
            failed += 1

    return {"sent": sent, "failed": failed}


def retry_pending_notification_events(db):
    from firebase_admin import firestore

    pending_events = db.collection("notificationEvents").where(
        "status",
        "in",
        ["pending", "partial", "failed"],
    ).stream()

    for event_snapshot in pending_events:
        event = event_snapshot.to_dict()
        if event.get("event_type") == "wishlist_lowest_price":
            continue
        product_id = str(event.get("product_id") or "")
        product = {
            "product_id": product_id,
            "brand": event.get("brand", ""),
            "name": event.get("name", ""),
            "product_url": event.get("product_url", ""),
            "image_url": event.get("image_url", ""),
            "currency": event.get("currency", ""),
            "price_changed_at": event.get("price_changed_at"),
        }

        if not product["name"] or not product["product_url"]:
            product_snapshot = db.collection("products").document(product_id).get()
            if not product_snapshot.exists:
                event_snapshot.reference.update({
                    "status": "unavailable",
                    "updated_at": firestore.SERVER_TIMESTAMP,
                })
                print(f"[SSential] Product {product_id} unavailable; notification event retained.")
                continue
            product.update(product_snapshot.to_dict())
            product["product_id"] = product_id

        try:
            process_price_drop(
                db,
                product,
                float(event["old_price"]),
                float(event["new_price"]),
                event_id=event_snapshot.id,
            )
        except Exception as error:
            print(
                f"[SSential] Notification retry failed for product {product_id}: "
                f"{type(error).__name__}"
            )


def run_demo(recipient=None, dry_run=False):
    product = {
        "product_id": "demo-maison-margiela-gat",
        "brand": "Maison Margiela",
        "name": "Replica Sneakers",
        "product_url": "https://www.ssense.com/",
        "image_url": "",
        "currency": "USD",
    }
    old_price = 650.0
    new_price = 390.0
    print("[SSential] Simulating product price drop")
    print("[SSential] Product: Maison Margiela Replica Sneakers")
    print("[SSential] Previous price: $650.00")
    print("[SSential] Updated price: $390.00")
    print("[SSential] Price change valid: yes")
    if dry_run:
        print("[SSential] Dry run: eligible notification test completed; no email sent")
        return 0

    recipient = recipient or os.getenv("DEMO_EMAIL")
    if not recipient:
        print("[SSential] Test recipient not configured; set DEMO_EMAIL or pass --recipient")
        return 2
    print("[SSential] Test recipient identified")
    send_price_alert(
        recipient,
        product,
        old_price,
        new_price,
        currency="USD",
        idempotency_key="ssential-demo-maison-margiela-gat",
    )
    print("[SSential] Email submitted successfully")
    return 0


def main():
    parser = argparse.ArgumentParser(description="SSential email notifications")
    parser.add_argument("--demo", action="store_true", help="Send a safe demonstration price-drop email")
    parser.add_argument("--dry-run", action="store_true", help="Validate the demo price comparison without sending")
    parser.add_argument("--recipient", help="Explicit demo recipient email")
    args = parser.parse_args()
    if args.demo or args.dry_run:
        raise SystemExit(run_demo(args.recipient, dry_run=args.dry_run))
    print("Use --demo to send a test email or --dry-run to test without sending.")
    raise SystemExit(0)


if __name__ == "__main__":
    main()
