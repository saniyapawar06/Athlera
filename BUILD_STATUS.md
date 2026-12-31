# ATHLERA staging
Base e683f9a on main has Expo Router, five sport profiles, Python scoring, MongoDB access and competition/social screens. Its squash profile disables doubles. No running legacy environment or data snapshot was supplied. Local baseline pytest unavailable. Other remote branches differ and remain untouched.

New runtime isolated in platform/ pending parity, migration rehearsal and approval. No production cutover. Never connect staging to a live database.

## User journeys on 31 December 2026

Strict TypeScript checks, 41 automated tests, the browser smoke suite and eight additional browser journeys passed locally. Expo exported web, Android and iOS bundles. The final sign-in accessibility labels were retested on web.

Tests use the exported web app in Chromium 143 with synthetic accounts and temporary MongoDB 7.0.24 replica sets. Browser widths range from 320 to 1280 CSS pixels. The tests run against Express on loopback. See [browser smoke tests](platform/tests/browser.ts), [extended journeys](platform/tests/journeys.ts) and [local instructions](README.md#developer-checks).

| Area | Checks |
|---|---|
| Access | Empty form, duplicate email, incorrect password, Enter key login, logout, expired session and guest recovery |
| Onboarding | Reload before choosing a sport, provisional level, screenshot attachment, adding a second sport and saving a profile edit |
| Guest scoring | Singles and doubles in all six sports, malformed results, correction, tie-break entry, local history after reload and offline scoring |
| Rated play | Player search, pending results, disputes, three verified results, ranking and achievement. The original smoke test also checks two offline rallies and reconnect |
| Organising | Private league invitation, withdrawal, re-entry, fixture scoring, confirmation and standings. Knockout bracket navigation uses seeded fixtures |
| Officials and spectators | Referee invitation, acceptance and manual result, player confirmation, read-only viewing and revocation |
| Community | Restricted account experience and two approved test accounts posting, following, liking, commenting, matching, messaging and blocking |

The test changes cover a phone layout that obscured player search, profile edits lost to a refresh, stale history after a dispute, guest corrections, misleading registration controls and missing manual referee notifications. Private invitations remain valid until the draw so withdrawing players can rejoin.

The local checks cannot establish live OAuth consent, screenshot review, email delivery, paid entries, production migration, real-device behaviour, accessibility across assistive technologies or performance under load. Community test approval is confined to the disposable test database.

## Access update on 30 December 2026

Strict TypeScript checks and 41 tests passed locally. Chromium covered signup, both rating paths, screenshot attachment, sign-out, email login, guest history, public events and rankings. A separate preview restart preserved a test account. Provider tests exercised configuration, state, cookies, cancellation and replay rejection. Live provider logins, physical devices and screenshot review remain unverified.

## Verification on 29 December 2026

| Target | Evidence | Status |
|---|---|---|
| Clean working copy | Node 24.24.0, npm ci, strict tsc, 39 tests passed, zero failed | Passed locally |
| Database | Temporary MongoDB 7.0.24 replica set on loopback. Used MONGOMS_SYSTEM_BINARY because MongoDB 8 failed to start on this host. No external database tested | Passed locally |
| Web | Expo web export. preview.cjs served HTML and GET /api/v1/health returned ok | Passed locally |
| Browser | Chromium 143.0.7499.0, two isolated contexts. Signup, squash submission and confirmation, session reload, two queued offline rallies, reconnect, sign-out and guest scoring with undo | Passed locally at 1280, 375 and 320 CSS pixels. See [captures](platform/evidence) |
| Mobile | Expo export produced Android and iOS Hermes bundles. No simulator, device, signed application or store build | Bundle only |
| GitHub Actions | Pull request workflow committed | Remote execution unverified |
| Migration, external providers, live deployment, load, accessibility and recovery | See [connector register](CONNECTORS.md) | Outstanding |

The clean test count includes 38 domain tests and one multi-account integration test. The subsequent run added a seven-game anomaly test and passed 40 of 40 tests. The integration case also checks player setup requests, stale revisions and unauthorised opponent writes. That integration test runs the 48 permutations of six sports, singles and doubles, live and manual entry, one-off and fixture. It uses best-of-one straight victories, the first profile for each sport and independently officiated fixtures. It also covers referee-created unranked matches, duplicate confirmation, disputes, private threads, blocking and revoking spectator links. This does not prove all federation rules, tournament variations or every failure mode.

## Continue here

1. Finish rule profiles and match recovery. Implement audited corrections and voids with deterministic dependent ledger replay and draw freezes. Add scorer lease expiry, offline conflict resolution, durable background sync, separate session concurrency tests and measured latency. Current spectator reads poll each second. Approval after a dispute is still unavailable.
2. Reconcile legacy IDs, passwords, data and bracket behaviour from an approved snapshot. Test backup and rollback before any cutover. The existing Python application remains the baseline. The staging service only initialises its own collections and indexes.
3. Add verified email, reset, live OAuth credentials, evidence review, camera and avatar editing, tutorial, settings, export and deletion, moderator console, abuse controls and eligibility review. Restrict to test identities until these are complete.
4. Complete pairing choice, connected bracket presentation, fixture scheduling, paid registration and waitlists, social discovery, moderation, notifications, sponsor demo and operations. Current draws pair doubles in registration order. Social access requires a separate adultAccess approval record. Only free events are implemented.
5. Complete device, accessibility, cross-browser, visual regression, performance and service verification. Produce approved release configurations and store materials. No public rollout or payments.

## Rules and calculation notes

Profiles use the supplied specification and are versioned as v1. The 15-point badminton option is explicit. No automatic date switch is enabled. Pickleball rally play uses a point on each rally. References checked on 29 December 2026 include [Badminton Australia](https://www.badminton.org.au/newsevents/bwf-15-point-scoring-system-adopted-by-badminton-australia/), [USA Pickleball section 14](https://usapickleball.org/docs/rules/USAP-Official-Rulebook.pdf?court=2026) and [WSF international doubles](https://data.englandsquash.com/files?fileName=WSF+International+Doubles+2022.pdf). Full edition snapshots and independent rule review remain open, especially individual doubles receiving order, deciding-set options, expedite, service boxes, intervals and injury states.

The anomaly formula is preserved. For a seven-game match, winning 4–3 with nonpositive point dominance gives 0.55/7, below 0.08. Shorter best-of formats cannot go below 0.55/5. The seven-game table tennis test verifies the 0.7 factor. Population reads are suitable for staging only. Full ranking materialisation and scalable pagination remain open.

## Original interface restoration

The staging app uses the palette, bundled fonts, sport cards, navigation and courtside panel design from the original Expo frontend on main. The connected bracket in platform/ui/KnockoutBracket.tsx is adapted from frontend/src/components/KnockoutBracket.tsx. It renders generated rounds. The Fixtures tab remains available for scheduling and as a list alternative. The mobile navigation includes Rankings, with Profile and History in the dashboard header. The desktop view keeps the sidebar. The dashboard uses verified wins for its middle statistic because the staging API does not supply a weekly total.

Strict TypeScript and all 40 tests passed locally. Chromium smoke testing also opened an actual fixture from a four-player knockout. The updated web export and both mobile bundles built successfully. Native device review remains outstanding.
