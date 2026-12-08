# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

## Firebase setup

1. Create a Firebase project and register a Web app.
2. In Firebase Console, enable Google under **Authentication → Sign-in method** and create a Firestore database.
3. Add `localhost` and your deployed hostname under **Authentication → Settings → Authorized domains**.
4. Copy `.env.example` to `.env.local` and fill in the Web app config values from **Project settings → General → Your apps**. Restart the Vite dev server after changing environment variables.
5. Firestore product documents use `product_id`, `image_url`, `displayed_price`, and `currency`; the Shop maps these fields to the product card's expected values.
6. The Inventory page reads each signed-in user's `users/{uid}/inventory` subcollection; documents are displayed as JSON until the collection schema is defined.

The `/login` page signs in with Google. The Shop waits for an authenticated user before reading and showing Firestore products and prices. In Firebase Console, authorize the hostname you use to run the app (for local development, `localhost`; add `127.0.0.1` too if you browse using that address). `src/auth/AuthProvider.jsx` provides Firebase auth state and actions. Other components can import `useAuth` from `src/auth/useAuth.js` and destructure `{ user, loading, signIn, signOut }` without importing or calling Firebase. `src/hooks/useFirestoreCollection.js` provides a realtime collection hook that returns `{ documents, loading, error }`; `src/hooks/usePriceHistory.js` reads the latest 90 `products/{productId}/priceHistory` records and returns them in date order for the product detail chart.

Publish the rules in [firestore.rules](./firestore.rules) from **Firebase Console → Firestore Database → Rules**. Signed-in users can read products and their price history but cannot write either; users can read and write only their own `users/{uid}/...` documents. The Admin SDK scraper bypasses client rules. The Firebase web config is intended to be public; never put service-account credentials in this app or in a `VITE_` variable.

The price history query also needs the index in `firestore.indexes.json`. Deploy the rules and index with `firebase deploy --only firestore:rules,firestore:indexes --project ssential-g4`, or create the index from the link shown in the Firestore query error.

Email matching also requires a single-field `wishlist.notify` index with collection-group scope. It is included in `firestore.indexes.json`; deploy it once from an account with Firestore index permissions. If the CLI reports a permissions error, open Firebase Console → Firestore Database → Indexes and create the `wishlist` / `notify` ascending collection-group index. The scheduled GitHub Actions workflow runs the scraper every six hours after its secrets and indexes are configured; you do not need to start the scraper manually.

Wishlist items are stored at `users/{uid}/wishlist/{productId}` with `saved_at`, `saved_price`, and `notify: false` by default. Users explicitly enable email alerts with the bell control; consent is recorded in `notification_consent_at`. On the next scrape, an opted-in item whose current price matches its lowest recorded price receives a one-time email; later drops continue to send price-drop emails.

The scraper emails users when a product they saved with email alerts enabled drops in price. Configure Brevo credentials in the untracked `scraper/.env` file before running the scheduled scraper:

```sh
BREVO_API_KEY="your-brevo-api-key"
SENDER_EMAIL="alerts@your-verified-sender.example"
DEMO_EMAIL="your-explicit-test-recipient@example.com"
```

The scheduled job loads `scraper/.env` for local runs and GitHub Actions secrets for hosted runs. The Wishlist page and product cards let users turn alerts on or off for each saved item. Only explicitly opted-in, verified email addresses are eligible; older wishlist records without a consent timestamp are treated as opted out. Brevo and the Firebase service-account key must remain private and must never be added to Vite environment variables or committed to git.

For local scraping, Firebase Admin credentials can be supplied either as the ignored `scraper/ssentialServiceKey.json` file or as a base64-encoded service-account JSON in `FIREBASE_SERVICE_ACCOUNT_B64` in `scraper/.env`. The `VITE_FIREBASE_*` web configuration values are not Admin credentials. If storing the service account in the env file, download the private JSON from Firebase Console → Project settings → Service accounts, then base64-encode it locally without printing it:

```sh
python3 -c 'import base64,pathlib; src=pathlib.Path("/path/to/downloaded-service-account.json"); env=pathlib.Path("scraper/.env"); line="FIREBASE_SERVICE_ACCOUNT_B64="+base64.b64encode(src.read_bytes()).decode(); old=env.read_text() if env.exists() else ""; env.write_text(old.rstrip()+"\n"+line+"\n")'
```

Replace the source path with the downloaded JSON path. Never commit that source JSON or `scraper/.env`.

## Price-drop email setup

1. Rotate any previously exposed Brevo key and create a new key in Brevo.
2. Add `BREVO_API_KEY` and `SENDER_EMAIL` to `scraper/.env`, GitHub Actions Secrets, or the local process environment.
3. Authorize the current machine's public IP in Brevo if IP authorization is enabled. Hosted GitHub runners use changing IP ranges, so verify the integration for each runner environment and configure Brevo sender/IP restrictions accordingly.
4. Run `python3 scraper/notifications.py --dry-run` to validate demo price comparison and command setup without sending email.
5. Run `python3 scraper/notifications.py --demo --recipient test@example.com` to send one explicit test email. You can also set `DEMO_EMAIL` instead of passing `--recipient`.
6. Run the normal scraper with `python3 scraper/scrape.py`.

For the six-hour GitHub Actions schedule, add repository Actions secrets named `FIREBASE_SERVICE_ACCOUNT` (the full Admin service-account JSON), `BREVO_API_KEY`, and `SENDER_EMAIL`. The local scraper run only happens when you start it; the GitHub Actions workflow provides scheduled checks.

The backend writes `notificationEvents/{eventId}` and per-user delivery records before email submission. Failed, partial, and pending events are retried on the next scraper run. A submitted delivery is skipped on reruns. Brevo idempotency keys reduce duplicate delivery risk, but a crash after Brevo accepts a request and before Firestore is updated can still produce a duplicate; rerun tracking is therefore best-effort across that provider/database boundary.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
