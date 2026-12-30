import test from "node:test";
import assert from "node:assert/strict";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { MongoClient } from "mongodb";
import { createApi } from "../server/api";
import { once } from "node:events";

test("Provider redirects require configuration and a matching, single-use browser session", async (t) => {
  const db = await MongoMemoryReplSet.create({
    binary: { version: "7.0.24" },
    replSet: { count: 1, args: ["--nounixsocket"] },
  });
  const client = await MongoClient.connect(db.getUri());
  const server = (await createApi(client)).listen(0, "127.0.0.1");
  t.after(async () => {
    server.close();
    await client.close();
    await db.stop();
  });
  await once(server, "listening");
  const addr = server.address();
  assert.ok(addr && typeof addr !== "string");
  const origin = "http://127.0.0.1:" + addr.port;
  const path = origin + "/api/v1/oauth/";
  process.env.AUTH_ORIGIN = origin;
  delete process.env.GOOGLE_CLIENT_ID;
  assert.equal((await fetch(path + "google/start")).status, 503);
  process.env.GOOGLE_CLIENT_ID = "test-client";
  process.env.GOOGLE_CLIENT_SECRET = "test-only";
  process.env.APPLE_SERVICE_ID = "example.test";
  process.env.APPLE_PRIVATE_KEY = "unused";
  process.env.APPLE_TEAM_ID = "test-team";
  process.env.APPLE_KEY_ID = "test-key";
  assert.deepEqual(await (await fetch(path + "options")).json(), {
    origin,
    google: true,
    apple: false,
  });
  for (const provider of ["google", "apple"]) {
    const apple = provider === "apple";
    if (apple) process.env.AUTH_ORIGIN = origin.replace("http:", "https:");
    const start = await fetch(path + provider + "/start", {
      redirect: "manual",
    });
    const redirect = new URL(start.headers.get("location")!);
    assert.equal(
      redirect.hostname,
      apple ? "appleid.apple.com" : "accounts.google.com",
    );
    assert.equal(
      redirect.searchParams.get("redirect_uri"),
      process.env.AUTH_ORIGIN + "/api/v1/oauth/" + provider + "/callback",
    );
    const state = redirect.searchParams.get("state")!;
    assert.ok(state && redirect.searchParams.get("nonce"));
    const cookie = start.headers.get("set-cookie")!.split(";")[0];
    const callback = async (value: string) => {
      const params = new URLSearchParams({ state, error: "access_denied" });
      const response = await fetch(
        path + provider + "/callback" + (apple ? "" : "?" + params),
        {
          redirect: "manual",
          headers: { cookie: value },
          method: apple ? "POST" : "GET",
          body: apple ? params : undefined,
        },
      );
      return response.headers.get("location");
    };
    assert.equal(await callback(""), "/?auth=expired");
    assert.equal(await callback(cookie), "/?auth=cancelled");
    assert.equal(await callback(cookie), "/?auth=expired");
  }
});
