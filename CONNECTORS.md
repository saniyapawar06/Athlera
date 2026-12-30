# Connection register • 30 December 2026

Only local test services and repository writes have been exercised. No external customer data or payment credentials have been used. No new paid subscriptions. Provider accounts, costs, scopes and callback URLs marked pending must be agreed before enabling their features.

| Service | Owner and purpose | Scope / configuration | Check and revocation |
|---|---|---|---|
| GitHub | saniyapawar06/Athlera · source and checks | Connector branch writes. CI needs read-only contents. No runtime token | Branch written. Remove repository access in GitHub app settings. CI execution unverified |
| Express | Local developer · API and static web | HOST defaults to loopback, PORT to 3100. Native builds need EXPO_PUBLIC_BACKEND_URL pointing to the API origin | GET /api/v1/health and home HTML passed. Stop the process to revoke |
| MongoDB | Local persistent preview replica set · staging records | MONGO_URI only in server environment for persistent mode. Dedicated athlera_stage database. Needs CRUD, collection and index creation. No production access | Local 7.0.24 transactions passed. Stopping preserves preview records. Rotate any persistent database user in hosting secret manager |
| Hosting, DNS, HTTPS, monitoring | Pending owner and budget | Private staging domain, secrets manager and redacted monitoring needed | Unconnected |
| Mail, Google and Apple | Pending owner and budget | Verification, recovery, client IDs and callback allowlist pending | Provider flows implemented, live credentials pending. Password signup uses unverified addresses in staging |
| Private storage, scanning and city data | Pending | Evidence and photo storage, coarse location. No precise coordinates needed | Unconnected |
| Push and mobile signing | Pending | Apple Developer, Play Console and Expo build team. Bundle IDs, push credentials and association domains pending | Bundling only. No distribution |
| Payments | Pending merchant and market review | Hosted checkout, connected payees and signed webhook scope pending | Disabled. Free events only |

## Owner decisions before external testing

1. Identify the authorised staging host, domain and database project. Grant project-only access via provider consoles. Supply a backed-up anonymised migration snapshot through protected storage. Keep the source database untouched.
2. Confirm the operating entity, age policy, launch countries, merchant eligibility and support contact. Authorise provider accounts and costs before any paid provisioning. Place credentials only in the selected service's secrets manager.
3. Confirm iOS and Android identifiers and team access before signing. Approve migration, public launch and store submission separately after release evidence is complete.

No background deployment or provider setup is scheduled. No secrets belong in Git, screenshots or chat.

## Provider sign-in

Use a server-only `platform/.env` file locally or injected environment variables on a staging host. Restart the server after changes. Keep secrets out of Expo public variables, logs and Git.

1. Set `AUTH_ORIGIN` to the exact web origin without a trailing slash. Local Google testing defaults to `http://127.0.0.1:3100`. Open this same address in your browser.
2. In Google Cloud configure consent and test users, then create a web OAuth client. Register `http://127.0.0.1:3100/api/v1/oauth/google/callback` for local use or the corresponding HTTPS callback for staging. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
3. For Apple use a public HTTPS staging origin. Associate a Services ID with a primary App ID enabled for Sign in with Apple. Register the domain and the full return URL ending in `/api/v1/oauth/apple/callback`. Set `APPLE_SERVICE_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID` and `APPLE_PRIVATE_KEY` (PKCS#8 PEM with actual line breaks or literal backslash-n separators). Enable HTTPS cookies with `NODE_ENV=production` and forward the original host.
4. Check `/api/v1/oauth/options` for configuration availability. Test consent, cancellation, first login and returning login with approved test identities. Existing accounts with matching email addresses must use their original sign-in method. Credentials are never merged by email.
5. For native testing use a development build with the registered `athlera-stage://auth` scheme and `EXPO_PUBLIC_BACKEND_URL` equal to the HTTPS origin. The app exchanges a short-lived ticket with its verifier. Revoke keys in provider consoles when retiring the integration.
