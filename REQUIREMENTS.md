# Traceability

Open unless evidence is recorded in BUILD_STATUS.md. Partial coverage never implies release acceptance.

| ID | Scope | Implementation or tracking | Route and policy | Evidence target |
|---|---|---|---|---|
| I.1 | Start with the real project | BUILD_STATUS.md | Release checklist | A18, A23 |
| I.1A | Connect services while building each feature | BUILD_STATUS.md | Release checklist | A18, A23 |
| I.2 | Product map and finished user experience | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| I.3 | Visual direction | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| I.3A | Senior engineering and design review | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| I.4 | Scoring contract for twelve sport and team-size combinations | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| I.4A | Who plays, who scores and whose rating changes | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| I.5 | Ratings, verification and match integrity | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| I.6 | Competitions, discovery and money | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| I.7 | Community and commercial readiness | server/social.ts · ui/social.tsx | /social · approved adults and blocks | A16 |
| I.8 | Production and release | BUILD_STATUS.md | Release checklist | A18, A23 |
| II.1 | PRODUCT VISION | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| II.2 | BRAND POSITIONING | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| II.3 | DESIGN DIRECTION | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| II.4 | CROSS-PLATFORM ARCHITECTURE | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| II.5 | LAUNCH SPORTS | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| II.6 | SPORT-SPECIFIC RATINGS | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.7 | PROVISIONAL RATINGS | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.8 | ATHLERA RATING ENGINE | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.9 | MARGIN-OF-VICTORY CALCULATION | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.10 | RATING CHANGE FORMULA | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.11 | RATING EXPLANATION TO USERS | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.12 | VERIFIED RESULTS | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.13 | UNIVERSAL ATHLETE SCORE | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.14 | UNIVERSAL SCORE BREAKDOWN | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.15 | MAIN APP NAVIGATION | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| II.16 | MOBILE NAVIGATION | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| II.17 | DESKTOP NAVIGATION | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| II.18 | GLOBAL HEADER | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| II.19 | MY SPORTS DASHBOARD | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| II.20 | SPORT DETAIL PAGE | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.21 | SPORT LEADERBOARD | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.22 | SPORT SCORES TAB | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.23 | SPORT OVERVIEW TAB | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.24 | MATCH ENTRY METHODS | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.25 | COMPLETED RESULT ENTRY | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.26 | LIVE SCORER | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.27 | LIVE MATCH CORE FEATURES | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.28 | FINAL RESULT REVIEW | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.29 | SQUASH SCORING • SINGLES | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.30 | TENNIS SCORING | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.31 | PADEL SCORING | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.32 | BADMINTON SCORING • 21-POINT PROFILE | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.33 | PICKLEBALL SCORING | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.33A | TABLE TENNIS | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.34 | DOUBLES SUPPORT | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.35 | ADVANCED REFEREE CONTROLS | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.36 | PRE-MATCH / REFEREE MODE | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.37 | MATCH HISTORY DETAIL | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.38 | LIVE SPECTATOR MODE | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.39 | PLAYER STATISTICS | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.40 | PLAYER PROFILE | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.41 | UNIVERSAL LEADERBOARD | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.42 | COMPETITION SYSTEM | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| II.43 | CREATE COMPETITION | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| II.44 | LEAGUE FORMAT | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| II.45 | LEAGUE PLAYOFFS | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| II.46 | TOURNAMENT FORMAT | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| II.47 | KNOCKOUT FORMAT | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| II.48 | COMPETITION FIXTURES | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| II.49 | PUBLIC VS PRIVATE COMPETITIONS | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| II.50 | ENTRY FEES | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| II.51 | COMPETITION MANAGEMENT | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| II.52 | EVENTS / TOURNAMENTS NEAR ME | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| II.53 | EVENT FILTERS | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| II.54 | EVENT DETAIL | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| II.55 | LOCATION PRIVACY | server/social.ts · ui/social.tsx | /social · approved adults and blocks | A16 |
| II.56 | SOCIAL / COMMUNITY | server/social.ts · ui/social.tsx | /social · approved adults and blocks | A16 |
| II.57 | NEARBY PLAYERS | server/social.ts · ui/social.tsx | /social · approved adults and blocks | A16 |
| II.58 | LOOKING TO PLAY | server/social.ts · ui/social.tsx | /social · approved adults and blocks | A16 |
| II.59 | PLAY REQUESTS | server/social.ts · ui/social.tsx | /social · approved adults and blocks | A16 |
| II.60 | MESSAGING | server/social.ts · ui/social.tsx | /social · approved adults and blocks | A16 |
| II.61 | FRIENDS / FOLLOWING | server/social.ts · ui/social.tsx | /social · approved adults and blocks | A16 |
| II.62 | COMMUNITY FEED | server/social.ts · ui/social.tsx | /social · approved adults and blocks | A16 |
| II.63 | FEED INTERACTIONS | server/social.ts · ui/social.tsx | /social · approved adults and blocks | A16 |
| II.64 | ACHIEVEMENTS | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.65 | GAMIFICATION | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | A02, A12 |
| II.66 | NOTIFICATIONS | server/api.ts · ui/pending.ts | /matches · actions and revisions | A10, A11, A20 |
| II.67 | ONBOARDING | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| II.68 | AUTHENTICATION | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| II.69 | USER ROLES | server/api.ts · ui/pending.ts | /matches · actions and revisions | A10, A11, A20 |
| II.70 | DATABASE MODEL | server/api.ts · ui/pending.ts | /matches · actions and revisions | A10, A11, A20 |
| II.71 | DATA INTEGRITY | server/api.ts · ui/pending.ts | /matches · actions and revisions | A10, A11, A20 |
| II.72 | REALTIME FEATURES | server/api.ts · ui/pending.ts | /matches · actions and revisions | A10, A11, A20 |
| II.73 | SECURITY / PRIVACY | server/api.ts · ui/pending.ts | /matches · actions and revisions | A10, A11, A20 |
| II.74 | DEMO / SEED DATA | Open | Not exercised | — |
| II.75 | SAMPLE EVENTS | Open | Not exercised | — |
| II.76 | EMPTY STATES | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| II.77 | LOADING / ERROR STATES | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| II.78 | ACCESSIBILITY | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| II.79 | PERFORMANCE | server/api.ts · ui/pending.ts | /matches · actions and revisions | A10, A11, A20 |
| II.80 | SEARCH | server/api.ts · ui/pending.ts | /matches · actions and revisions | A10, A11, A20 |
| II.81 | SETTINGS | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts |
| II.82 | CORE USER JOURNEY 1 — RATED MATCH | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.83 | CORE USER JOURNEY 2 — LIVE MATCH | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | A03–A11, A19–21 |
| II.84 | CORE USER JOURNEY 3 — LEAGUE | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| II.85 | CORE USER JOURNEY 4 — KNOCKOUT | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| II.86 | CORE USER JOURNEY 5 — FIND A PLAYER | server/social.ts · ui/social.tsx | /social · approved adults and blocks | A16 |
| II.87 | CORE USER JOURNEY 6 — PUBLIC EVENT | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | A13–15 |
| II.88 | TESTING REQUIREMENTS | BUILD_STATUS.md | Release checklist | A18, A23 |
| II.89 | BASELINE ACCEPTANCE CRITERIA | BUILD_STATUS.md | Release checklist | A18, A23 |
| II.90 | DO NOT DO THESE THINGS | BUILD_STATUS.md | Release checklist | A18, A23 |
| II.91 | BUILD ORDER | BUILD_STATUS.md | Release checklist | A18, A23 |
| II.92 | FINAL PRODUCT PRINCIPLE | BUILD_STATUS.md | Release checklist | A18, A23 |
| A01 | Session and guest | app/index.tsx · ui/core.tsx | Session and web UI | browser.ts · journeys.ts |
| A02 | Sport seeding | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | Open |
| A03 | 48 match paths | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | api.test.ts |
| A04 | Squash | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | domain.test.ts |
| A05 | Tennis | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | domain.test.ts |
| A06 | Padel | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | domain.test.ts |
| A07 | Badminton | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | domain.test.ts |
| A08 | Table tennis | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | domain.test.ts |
| A09 | Pickleball | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | domain.test.ts |
| A10 | Concurrent and offline scoring | server/api.ts · ui/pending.ts | /matches · actions and revisions | api.test.ts |
| A11 | Verification and disputes | server/api.ts · ui/pending.ts | /matches · actions and revisions | api.test.ts · journeys.ts |
| A12 | Ratings and UAS | shared/ratings.ts · server/api.ts | /me, /rankings · account and ledger | domain.test.ts |
| A13 | Draws | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | domain.test.ts |
| A14 | Fixture permissions | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | api.test.ts |
| A15 | Registration and payments | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | journeys.ts (free registration only) |
| A16 | Community | server/social.ts · ui/social.tsx | /social · approved adults and blocks | api.test.ts · journeys.ts |
| A17 | Campaigns | Open | Not exercised | Open |
| A18 | Privacy and recovery | BUILD_STATUS.md | Release checklist | Open |
| A19 | Unranked referees | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | api.test.ts · journeys.ts |
| A20 | Delegation | ui/play.tsx · shared/scoring.ts | /matches · owner, scorer, participant | api.test.ts · journeys.ts |
| A21 | Independent officials | shared/draw.ts · ui/competitions.tsx | /competitions · owner and membership | api.test.ts |
| A22 | Onboarding and achievements | app/index.tsx · ui/core.tsx | Session and web UI | Partial coverage · journeys.ts |
| A23 | Clean build and deployment | BUILD_STATUS.md | Release checklist | browser.ts |
