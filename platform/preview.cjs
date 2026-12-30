// From platform/ run npm ci once, then node preview.cjs. Local test data only.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { once } = require("node:events");
const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
const { MongoClient } = require("mongodb");
require("tsx/cjs");
const { createApi } = require("./server/api.ts");

async function preview() {
  process.chdir(__dirname);
  if (fs.existsSync(".env")) process.loadEnvFile(".env");
  console.log("Building ATHLERA for local use...");
  const build = spawnSync(
    process.execPath,
    [require.resolve("expo/bin/cli"), "export", "--platform", "web"],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        CI: "1",
        EXPO_OFFLINE: "1",
        EXPO_NO_DOTENV: "1",
        EXPO_PUBLIC_BACKEND_URL: "",
      },
    },
  );
  if (build.error) throw build.error;
  if (build.status !== 0)
    throw Error("Web build failed. Check the output above.");

  console.log(
    "Starting local MongoDB. The first run may download a database binary.",
  );
  const dbPath = path.join(
    require("node:os").homedir(),
    ".athlera",
    "preview-v1",
  );
  fs.mkdirSync(dbPath, { recursive: true, mode: 0o700 });
  const db = await MongoMemoryReplSet.create({
    binary: { version: "7.0.24" },
    instanceOpts: [{ dbPath, port: 37117 }],
    replSet: {
      count: 1,
      args: process.platform === "win32" ? [] : ["--nounixsocket"],
      ip: "127.0.0.1",
      storageEngine: "wiredTiger",
    },
  });
  let client,
    server,
    stopping = false;
  async function stop() {
    if (stopping) return;
    stopping = true;
    if (server?.listening) {
      server.close();
      server.closeAllConnections();
    }
    try {
      await client?.close();
    } finally {
      await db.stop({ doCleanup: false });
    }
  }
  try {
    client = await MongoClient.connect(db.getUri());
    const app = await createApi(client);
    server = app.listen(3100, "127.0.0.1");
    await once(server, "listening");
    console.log("Open http://127.0.0.1:3100 — use test accounts only.");
    console.log(
      "Ctrl+C stops the preview. Accounts and test data persist in ~/.athlera/preview-v1.",
    );
    for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, stop);
  } catch (error) {
    await stop();
    throw error;
  }
}
preview().catch((error) => {
  console.error(
    error.code === "EADDRINUSE"
      ? "Port 3100 is busy. Stop the previous preview."
      : error,
  );
  process.exitCode = 1;
});
