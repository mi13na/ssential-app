from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
import firebase_admin
from firebase_admin import credentials, firestore

from pathlib import Path
SCRAPER_DIR = Path(__file__).resolve().parent
cred = credentials.Certificate(SCRAPER_DIR / "ssentialServiceKey.json")

firebase_admin.initialize_app(cred)
db = firestore.client()

NY = ZoneInfo("America/New_York")
cutoff = (datetime.now(NY) - timedelta(days=7)).date()
fixed = 0

for product_doc in db.collection("products").stream():
    ref = product_doc.reference

    # priceHistory docs are named by date (YYYY-MM-DD), so sorting by id sorts by day
    history = sorted(ref.collection("priceHistory").stream(), key=lambda d: d.id)
    prices = []
    for d in history:
        try:
            prices.append((d.id, float(d.to_dict()["price"])))
        except (KeyError, TypeError, ValueError):
            continue
    if len(prices) < 2:
        continue

    current_price = prices[-1][1]

    # walk from newest to oldest and find the latest day the price went down
    for i in range(len(prices) - 1, 0, -1):
        day, price = prices[i]
        before_price = prices[i - 1][1]
        if price < before_price:
            drop_date = datetime.fromisoformat(day).date()
            # only if it was recent and the price is still below the old one
            if drop_date >= cutoff and current_price < before_price:
                ref.update({
                    "previous_price": before_price,
                    "last_price_drop_at": datetime.fromisoformat(day)
                        .replace(hour=12, tzinfo=NY)
                        .isoformat(),
                })
                fixed += 1
                print("Backfilled", product_doc.id, before_price, "->", current_price)
            break

print(f"Done. {fixed} products updated.")