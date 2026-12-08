import base64
import binascii
import json
import os
from datetime import datetime
from zoneinfo import ZoneInfo
from pathlib import Path
import random

from dotenv import load_dotenv

SCRAPER_DIR = Path(__file__).resolve().parent
load_dotenv(SCRAPER_DIR / ".env")

from notifications import (
    notify_wishlist_lowest_price,
    process_price_drop,
    retry_pending_notification_events,
)

# import botasaurus tools
from botasaurus.browser import browser, Driver

# code to allow to use firebase

# import firebase functionality
import firebase_admin

from firebase_admin import credentials
from firebase_admin import firestore

service_account_b64 = os.getenv("FIREBASE_SERVICE_ACCOUNT_B64")
if service_account_b64:
    try:
        service_account_json = base64.b64decode(
            service_account_b64,
            validate=True,
        ).decode("utf-8")
        cred = credentials.Certificate(json.loads(service_account_json))
    except (binascii.Error, UnicodeDecodeError, json.JSONDecodeError) as error:
        raise ValueError(
            "FIREBASE_SERVICE_ACCOUNT_B64 must contain base64-encoded "
            "Firebase Admin service-account JSON."
        ) from error
else:
    credential_file = SCRAPER_DIR / "ssentialServiceKey.json"
    if not credential_file.is_file():
        raise FileNotFoundError(
            "Firebase Admin credentials are missing. Set FIREBASE_SERVICE_ACCOUNT_B64 "
            "in scraper/.env or add scraper/ssentialServiceKey.json."
        )
    cred = credentials.Certificate(credential_file)

# initialize. make app point to database
firebase_admin.initialize_app(cred)

# object we use to communicate with firestore
db = firestore.client()

try:
    retry_pending_notification_events(db)
except Exception as error:
    print(f"Could not load pending notifications: {type(error).__name__}")

# find product url json file and product data json file
URLS_FILE = SCRAPER_DIR / "product_urls.json"
DATA_FILE = SCRAPER_DIR / "products.json"

all_products = []
seen_urls = set()
if URLS_FILE.exists():
    with open(URLS_FILE, "r") as file:
        seen_urls = set(json.load(file))

# javascript that returns the JSON-LD blocks on the page
GET_ALL_JSON_LD = """
return [...document.querySelectorAll('script[type="application/ld+json"]')]
    .map(s => s.textContent);
"""

# javascript that returns the JSON-LD blocks inside product cards
GET_CARD_JSON_LD = """
return [...document.querySelectorAll('a script[type="application/ld+json"]')]
    .map(s => s.textContent);
"""


def today():
    return datetime.now(ZoneInfo("America/New_York")).strftime("%Y-%m-%d")


# SSENSE's JSON-LD image urls contain a "__IMAGE_PARAMS__" placeholder that
# their site fills in; without it the url 404s, so fill in the size settings
IMAGE_PARAMS = "b_white,c_lpad,g_south,ar_2:3/f_auto,c_limit,w_480,q_85"


def image_url(product_data):
    image = product_data.get("image")
    return image.replace("__IMAGE_PARAMS__", IMAGE_PARAMS) if image else image


# add today's price to the product's priceHistory subcollection
# one document per day (id = date), so earlier days are never overwritten
# and a retry later the same day just refreshes today's entry
def save_price_history(doc_ref, product):
    doc_ref.collection("priceHistory").document(today()).set({
        "price": product["displayed_price"],
        "currency": product["currency"],
        "scraped_at": product["scraped_at"]
    })


def check_lowest_price_notifications(product):
    try:
        result = notify_wishlist_lowest_price(db, product)
        if result["sent"] or result["failed"]:
            print(
                f"Lowest-price email submissions for {product['product_id']}: "
                f"{result['sent']} sent, {result['failed']} failed."
            )
    except Exception as error:
        print(
            f"Could not check lowest-price notifications for "
            f"{product['product_id']}: {type(error).__name__}"
        )


def save_price_drop(doc_ref, old_price, new_price, price_changed_at, currency):
    doc_ref.collection("priceDrops").add({
        "old_price": old_price,
        "new_price": new_price,
        "currency": currency,
        "price_changed_at": price_changed_at
    })

# open the browser, close it automatically once the function finishes
# headless=False means you can see the browser
# raise_exception + close_on_crash: on an error, exit with a failure instead of
# pausing for Enter, so run_daily.sh sees it failed and retries on the next trigger
@browser(
    headless=os.getenv("SCRAPER_HEADLESS", "false").lower() == "true",
    output=None,
    raise_exception=True,
    close_on_crash=True,
)
def scrape(driver: Driver, data):

    # FIRST PATHWAY: UPLOAD FIRST TIME
    # check if scraper empty
    if not seen_urls:
        print("No saved product URLs found. Discovering products...")

        page_number = 1
        target_products = 200

        while len(all_products) < target_products:

            # Open current page
            category_url = f"https://www.ssense.com/en-us/women?page={page_number}"
            driver.get(category_url, bypass_cloudflare=True)
            driver.sleep(random.uniform(3, 5))

            print(f"SSENSE Page {page_number} opened!", flush=True)

            # Check verification
            if "just a moment" in driver.title.lower():
                print("SSENSE returned a security verification page.")
                break

            # Find product cards
            cards = driver.run_js(GET_CARD_JSON_LD)
            print(f"Found {len(cards)} product cards.")

            products_before_page = len(all_products)

            # Go through each product card
            for card in cards:

                product_data = json.loads(card)
                product_url = product_data["url"]
                product_id = str(product_data["productID"])

                # Skip duplicates
                if product_url in seen_urls:
                    continue

                seen_urls.add(product_url)

                # Create product dictionary
                product = {
                    "product_id": product_id,
                    "brand": product_data["brand"]["name"],
                    "name": product_data["name"],
                    "product_url": product_data["url"],
                    "image_url": image_url(product_data),
                    "displayed_price": product_data["offers"]["price"],
                    "currency": product_data["offers"]["priceCurrency"],
                    "scraped_at": datetime.now(
                        ZoneInfo("America/New_York")
                    ).isoformat()
                }

                # Add product to list
                all_products.append(product)

                print(f"Products collected: {len(all_products)}")

                # Stop when we reach 200
                if len(all_products) >= target_products:
                    break

            if len(all_products) == products_before_page:
                print("No new products found. Stopping.")
                break

            # Check if target reached
            if len(all_products) >= target_products:
                print("Reached 200 products!")
                break

            # Move to next page
            page_number += 1

            # Wait 2-5 seconds
            wait_time = random.randint(2, 5)
            print(f"Waiting {wait_time} seconds...")
            driver.sleep(wait_time)

        # fail so run_daily.sh retries instead of marking today done
        if not all_products:
            raise RuntimeError("No products collected.")

        # Save product URLs
        with open(URLS_FILE, "w") as file:
            json.dump(list(seen_urls), file, indent=4)

        # Save product data locally
        with open(DATA_FILE, "w") as file:
            json.dump(all_products, file, indent=4)

        print(f"Successfully saved {len(all_products)} products!")

        # ADDING TO FIRESTORE
        # add product to database.
            # store with product id to prevent duplicates
            # doc_ref stores specific document u select

        # Upload products to Firestore
        for product in all_products:
            product_id = product["product_id"]

            # Create product document reference
            doc_ref = db.collection("products").document(product_id)

            # Upload product information
            # merge=True keeps any fields already on the document
            doc_ref.set(product, merge=True)

            # Add today's price to the price history
            save_price_history(doc_ref, product)
            check_lowest_price_notifications(product)

        print("Uploaded products to Firestore!")


    else:
        # SECOND PATHWAY: UPDATE EXISTING PRODUCTS

        # Access products collection
        products_ref = db.collection("products")

        # Retrieve all product documents
        products = list(products_ref.stream())

        print("Checking products in Firestore...")

        updated_count = 0

        # Go through each product
        for product_doc in products:

            # Retrieve document ID and product information
            product_id = product_doc.id
            saved_data = product_doc.to_dict()
            product_url = saved_data["product_url"]
            old_price = saved_data.get("displayed_price")

            # Wait before opening next product
            wait_time = random.randint(3, 5)
            print(f"Waiting {wait_time} seconds...")
            driver.sleep(wait_time)

            print(f"Opening: {product_url}")

            try:
                driver.get(product_url, bypass_cloudflare=True)
            except Exception as error:
                print(f"Could not open product. {error}")
                continue

            print("Product page opened!")

            # Extract product JSON-LD
            product_data = None

            for raw in driver.run_js(GET_ALL_JSON_LD):
                try:
                    block = json.loads(raw)
                except json.JSONDecodeError:
                    continue

                if isinstance(block, dict) and block.get("@type") == "Product":
                    product_data = block
                    break

            if product_data is None:
                print("No product data found on page. Skipping.")
                continue

            # Normalize and validate prices before comparing currencies or sending alerts.
            try:
                old_currency = str(saved_data.get("currency") or "").upper()
                new_currency = str(product_data["offers"]["priceCurrency"] or "").upper()
                new_price = float(product_data["offers"]["price"])
                old_price = float(old_price) if old_price is not None else None
            except (KeyError, TypeError, ValueError):
                print(f"Invalid price data for product {product_id}. Skipping.")
                continue

            if not (new_currency and new_price > 0):
                print(f"Price or currency is missing or invalid for product {product_id}. Skipping.")
                continue

            # # Preserve previous price-drop date
            # price_dropped_at = saved_data.get("last_price_drop_at")

            # # Check whether the price decreased
            # if (
            #     old_price is not None
            #     and saved_data.get("currency") == new_currency
            #     and new_price < float(old_price)
            # ):
            #     price_dropped_at = datetime.now(
            #         ZoneInfo("America/New_York")
            #     ).isoformat()

            #     # Save price-drop event
            #     save_price_drop(
            #         product_doc.reference,
            #         float(old_price),
            #         new_price,
            #         price_dropped_at
            #     )

            # Keep the existing drop info unless the price changes
            price_dropped_at = saved_data.get("last_price_drop_at")
            previous_price = saved_data.get("previous_price")
            price_drop_detected = False

            if old_price is not None and old_price > 0 and old_currency == new_currency:
                if new_price < old_price:
                    price_drop_detected = True
                    # price went down: remember the old price for the badge
                    previous_price = old_price
                    price_dropped_at = datetime.now(
                        ZoneInfo("America/New_York")
                    ).isoformat()

                    # Save price-drop event
                    save_price_drop(
                        product_doc.reference,
                        old_price,
                        new_price,
                        price_dropped_at,
                        new_currency,
                    )
                    try:
                        notification_result = process_price_drop(
                            db,
                            {
                                "product_id": product_id,
                                "brand": product_data["brand"]["name"],
                                "name": product_data["name"],
                                "product_url": product_data["url"],
                                "image_url": image_url(product_data),
                                "currency": new_currency,
                                "price_changed_at": price_dropped_at,
                            },
                            old_price,
                            new_price,
                        )
                        if notification_result["sent"] or notification_result["failed"]:
                            print(
                                f"Price-drop email submissions for {product_id}: "
                                f"{notification_result['sent']} sent, "
                                f"{notification_result['failed']} failed."
                            )
                    except Exception as error:
                        print(f"Could not process price-drop notifications for {product_id}: {error}")
                elif new_price > old_price:
                    # price went back up: no more badge
                    previous_price = None
                    price_dropped_at = None

            # Create updated product dictionary
            product = {
                "product_id": product_id,
                "brand": product_data["brand"]["name"],
                "name": product_data["name"],
                "displayed_price": product_data["offers"]["price"],
                #"last_price_drop_at": price_dropped_at,
                                "previous_price": previous_price if previous_price is not None else firestore.DELETE_FIELD,
                "currency": new_currency,
                "product_url": product_data["url"],
                "image_url": image_url(product_data),
                "category": "Womenswear" if "/women/" in product_url else "Other",
                "scraped_at": datetime.now(
                    ZoneInfo("America/New_York")
                ).isoformat()
            }

            # Update Firebase product
            doc_ref = product_doc.reference

            #delete these added fields aaaaah
            doc_ref = product_doc.reference

            doc_ref.update({
                "color": firestore.DELETE_FIELD,
                "description": firestore.DELETE_FIELD,
                "materials": firestore.DELETE_FIELD,
                "made_in": firestore.DELETE_FIELD,
                "features": firestore.DELETE_FIELD,
                "subcategory": firestore.DELETE_FIELD
            })

            doc_ref.update(product)

            doc_ref.update(product)

            # Save daily price history
            save_price_history(doc_ref, product)
            if not price_drop_detected:
                check_lowest_price_notifications(product)

            updated_count += 1

            print(f"Updated Firebase product: {product_id}")

        print(f"Updated {updated_count} of {len(products)} products.")

        if updated_count == 0:
            raise RuntimeError("No products were updated.")


# Run the scraper
scrape()