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
  const password = randomUUID();
  async function signup(name: string, width: number) {
    const p = await browser.newPage({ viewport: { width, height: 850 } });
    p.on("pageerror", (e) => console.error(e.message));
    p.setDefaultTimeout(6000);
    await p.goto(url);
    await p.getByLabel("Email", { exact: true }).waitFor();
    if (width === 375) await p.screenshot({ path: "/tmp/access.png" });
    await p
      .getByRole("button", { name: "Sign up", exact: true })
      .first()
      .click();
    await fill(p, "Email", name + "@example.com");
    await fill(p, "Password", password);
    await fill(p, "Display name", name);
    await fill(p, "Handle", name);
    assert.equal(await p.getByText("Squash").count(), 0);
    await p
      .getByRole("button", { name: "Create account", exact: true })
      .last()
      .click();
    await btn(p, "Squash");
    await p.getByText(/after 3 verified/).waitFor();
    if (width === 375) {
      await p.screenshot({ path: "/tmp/onboarding.png" });
      await btn(p, "I have a rating");
      await btn(p, "SquashLevels");
      await fill(p, "Current rating", "2300");
      const picker = p.waitForEvent("filechooser");
      await btn(p, "Attach screenshot");
      await (await picker).setFiles("/tmp/access.png");
      await p.getByText("Replace screenshot").waitFor();
      await btn(p, "Submit rating for review");
    } else await btn(p, "Start provisional rating");
    await p.getByText(name, { exact: true }).waitFor();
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
    await a.getByText("alice", { exact: true }).first().waitFor();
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
    // Exercise the original bracket with actual competition and fixture IDs.
    const post = async (page: Page, path: string, data: unknown) => {
      const response = await page.request.post(url + "/api/v1/" + path, {
        data,
      });
      assert.ok(response.ok(), path + " " + response.status());
      return response.json();
    };
    const cup = await post(a, "competitions", {
      title: "Club knockout",
      format: "Knockout",
      rules: {
        sport: "Squash",
        doubles: false,
        variant: "PAR 11",
        version: 1,
        first: 0,
        receiver: 1,
        best: 3,
      },
      meetings: 1,
      playoffs: 0,
      rated: true,
      city: "Pune",
      venue: "Club",
      capacity: 4,
    });
    const path = "competitions/" + cup._id;
    for (const page of [a, b]) await post(page, path, { op: "join" });
    for (const name of ["clara", "david"]) {
      const page = await browser.newPage();
      await post(page, "signup", {
        _id: name,
        name,
        email: name + "@example.com",
        password: randomUUID(),
      });
      await post(page, path, { op: "join" });
      await page.close();
    }
    await post(a, path, { op: "draw" });
    await btn(a, "Competitions");
    await btn(a, "Club knockout");
    await a
      .getByRole("button", { name: /versus/ })
      .first()
      .click();
    await a.getByText("Live Score", { exact: true }).waitFor();
    await btn(a, "Profile");
    await btn(a, "Sign out");
    await btn(a, "Continue as Guest");
    await btn(a, "Competitions");
    await a.getByText("Club knockout").waitFor();
    await btn(a, "Rankings");
    await a.getByText("Log in to unlock").waitFor();
    await btn(a, "Social");
    await btn(a, "Log in to unlock");
    await fill(a, "Email", "ALICE@example.com");
    await fill(a, "Password", password);
    await btn(a, "Sign in");
    await a.getByText("alice", { exact: true }).first().waitFor();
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
    await a
      .getByRole("button", { name: "Point for team A" })
      .scrollIntoViewIfNeeded();
    await a.screenshot({ path: "/tmp/guest.png" });
    await btn(a, "Back");
    await a.getByText("Ava / Ben").first().waitFor();
    await btn(a, "Home");
    await btn(a, "Score Match");
    await btn(a, "Open scorecard");
    await btn(a, "Back");
    await a.getByText("Player 1 / Player 2").first().waitFor();
    await a.getByText("Ava / Ben").first().waitFor();
    for (const page of [a, b]) {
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
        true,
      );
    }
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
