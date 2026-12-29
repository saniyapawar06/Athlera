import { chromium, type Page } from "playwright-core";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { MongoClient } from "mongodb";
import { createApi } from "../server/api";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
async function smoke() {
  const db = await MongoMemoryReplSet.create({
    binary: { version: "7.0.24" },
    replSet: { count: 1, args: ["--nounixsocket"] },
  });
  const client = await MongoClient.connect(db.getUri());
  const server = (await createApi(client)).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", () => resolve(true)));
  const addr = server.address();
  assert.ok(addr && typeof addr !== "string");
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  console.log(browser.version());
  const url = "http://127.0.0.1:" + addr.port;
  const btn = (p: Page, name: string) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const fill = (p: Page, label: string, v: string) =>
    p
      .locator("input")
      .and(p.getByLabel(label, { exact: true }))
      .fill(v);
  async function signup(name: string, width: number) {
    const p = await browser.newPage({ viewport: { width, height: 850 } });
    p.on("pageerror", (e) => console.error(e.message));
    p.setDefaultTimeout(6000);
    await p.goto(url);
    await btn(p, "New here? Sign up");
    await fill(p, "Email", name + "@example.com");
    await fill(p, "Password", randomUUID());
    await fill(p, "Display name", name);
    await fill(p, "Handle", name);
    await btn(p, "Squash");
    await btn(p, "Create account");
    await p.getByText("Hi, " + name).waitFor();
    await p.screenshot({ path: "/tmp/home" + width + ".png" });
    return p;
  }
  try {
    const a = await signup("alice", 1280),
      b = await signup("brian", 375);
    await btn(a, "Score Match");
    await btn(a, "1");
    await fill(a, "Player 2", "brian");
    await btn(a, "Open scorecard");
    await btn(a, "Enter Final Score");
    await fill(a, "Game scores, separated by commas", "11-8");
    await btn(a, "Review score");
    await btn(a, "Submit result");
    await a.getByText("Waiting for brian").waitFor();
    await btn(b, "History");
    await b.getByText("alice / brian", { exact: false }).first().click();
    await btn(b, "Confirm result");
    await b.getByText("Rating change", { exact: true }).first().waitFor();
    await b.screenshot({ path: "/tmp/result.png" });
    await a.reload();
    await a.getByText("Hi, alice").waitFor();
    await btn(a, "Score Match");
    await fill(a, "Player 2", "brian");
    await btn(a, "Open scorecard");
    await a.getByText("Live Score", { exact: true }).waitFor();
    await a.context().setOffline(true);
    await btn(a, "Point for team A");
    await btn(a, "Point for team B");
    await a.getByText("2 pending", { exact: false }).waitFor();
    await a.context().setOffline(false);
    await a
      .getByText("2 pending", { exact: false })
      .waitFor({ state: "hidden", timeout: 12000 });
    await a.getByText("1 · Point alice", { exact: false }).waitFor();
    await a.getByText("2 · Point brian", { exact: false }).waitFor();
    await a.screenshot({ path: "/tmp/live.png" });
    await btn(a, "Profile");
    await btn(a, "Sign out");
    await btn(a, "Continue as Guest");
    await a.setViewportSize({ width: 320, height: 720 });
    await btn(a, "Score Match");
    await fill(a, "Player 1", "Ava");
    await fill(a, "Player 2", "Ben");
    await btn(a, "Open scorecard");
    await btn(a, "Point for team A");
    await btn(a, "Undo");
    await a.screenshot({ path: "/tmp/guest.png" });
    console.log("Browser workflows passed");
  } catch (e) {
    for (const ctx of browser.contexts())
      for (const p of ctx.pages())
        console.error((await p.locator("body").innerText()).slice(0, 500));
    throw e;
  } finally {
    await browser.close();
    server.close();
    await client.close();
    await db.stop();
  }
}
smoke().catch((e) => {
  console.error(e);
  process.exit(1);
});
