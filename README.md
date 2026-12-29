# ATHLERA

**Staging implementation** · React Native, Expo Router, React Native Web, strict TypeScript, Node.js, Express and MongoDB.

The original frontend and backend remain intact. Run the new app from [platform](platform) with Node 24. The preview builds the web app and starts its own isolated MongoDB replica set. The first run needs network access for package and database downloads.

```sh
cd platform
npm ci
node preview.cjs
```

Open [the local preview](http://127.0.0.1:3100). Use test identities only. Stopping the preview discards server records. Guest practice stays in the browser. For a persistent staging replica, set MONGO_URI in the server environment and use npm run web followed by npm start. The API uses the athlera_stage database. Never point this build at production.

## Try a match

1. Create two test accounts in separate browser profiles. Choose Squash on both. Keep the handles handy.
2. Choose **Score**, select best of one and enter the other handle in Player 2. Open the scorecard. Tap a side for a rally or choose **Enter Final Score** and enter 11-8.
3. Review and submit. The opponent opens **History** using the clock icon on the Sports dashboard and confirms or disputes the match. Refresh Sports for alerts and open Profile for records. Ratings stay provisional until five verified results per sport.
4. For live viewing, create a spectator link and open it in another window. Disable the link to end access. A referee can accept an invitation via History. An independent referee-created one-off stays unranked.
5. To try a league, create a private competition and invite handles. Each player joins from Compete. Close registration to draw. Doubles pairs follow join order. A public city and venue make a free competition visible in Events to signed-in users.

Social is closed by default. The integration suite exercises the approved adult flow with synthetic accounts. No public signup can grant that permission.

## Developer checks

Run npm run check and npm test from platform. The tests start their own temporary MongoDB 7.0.24 replica. Set MONGOMS_SYSTEM_BINARY for a compatible preinstalled mongod. Run npm run web then node --import tsx tests/browser.ts with CHROMIUM pointing to a Chromium executable. The smoke test creates a separate replica and synthetic accounts. The screenshots below use test data.

For Expo development use npm run mobile with EXPO_PUBLIC_BACKEND_URL set to a trusted API origin reachable from the device. The native client stores the session in SecureStore. The web client uses same-origin HTTP-only cookies. Set NODE_ENV=production only behind HTTPS. No production deployment has been validated.

[Build status](BUILD_STATUS.md) · [Requirements](REQUIREMENTS.md) · [Service connections](CONNECTORS.md) · [Screen captures](platform/evidence)

![Sports dashboard](platform/evidence/home1280.png)

![Courtside scoring with a tied score](platform/evidence/live.png)
