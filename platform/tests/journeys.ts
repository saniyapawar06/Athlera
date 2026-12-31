import assert from "node:assert/strict";
import { chromium, type Page } from "playwright-core";
import { MongoClient } from "mongodb";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { createApi } from "../server/api";
import { sports } from "../shared/scoring";

async function journeys() {
  const db = await MongoMemoryReplSet.create({
    binary: { version: "7.0.24" },
    replSet: {
      count: 1,
      args: process.platform === "win32" ? [] : ["--nounixsocket"],
    },
  });
  const client = await MongoClient.connect(db.getUri());
  const server = (await createApi(client)).listen(0, "127.0.0.1");
  await once(server, "listening");
  const addr = server.address();
  assert.ok(addr && typeof addr !== "string");
  const root = "http://127.0.0.1:" + addr.port;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const errors: string[] = [];
  const page = async (width: number, url = root) => {
    const p = await browser.newPage({
      viewport: { width, height: 720 },
      hasTouch: width < 800,
    });
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 500) errors.push(r.url());
    });
    await p.goto(url);
    return p;
  };
  const button = (p: Page, name: string) =>
    p.getByRole("button", { name, exact: true }).first();
  const click = async (p: Page, ...names: string[]) => {
    for (const name of names) await button(p, name).click();
  };
  const fill = (p: Page, label: string, value: string) =>
    p
      .locator("input")
      .and(p.getByLabel(label, { exact: true }))
      .fill(value);
  const see = (p: Page, text: string | RegExp) =>
    p.getByText(text).first().waitFor();
  const fits = async (p: Page) =>
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  const password = randomUUID();
  async function register(name: string, width: number) {
    const p = await page(width);
    await click(p, "Sign up", "Create account");
    await see(p, /valid email/i);
    await fill(p, "Email", name + "@example.com");
    await fill(p, "Password", password);
    await fill(p, "Handle", "@" + name);
    await click(p, "Create account");
    await see(p, "Choose your sport");
    await p.reload();
    await click(p, "Squash", "Start provisional rating");
    await see(p, "Welcome back");
    return p;
  }
  const score = "Game scores, separated by commas";
  async function run(name: string, fn: () => Promise<void>) {
    if (
      process.env.JOURNEY_FILTER &&
      !new RegExp(process.env.JOURNEY_FILTER, "i").test(name)
    )
      return;
    try {
      await fn();
      console.log("PASS", name);
    } catch (e) {
      console.error(name, String(e).slice(0, 2200));
      for (const context of browser.contexts())
        for (const p of context.pages()) {
          await p.screenshot({
            path: "/tmp/failed-" + p.viewportSize()?.width + ".png",
          });
          console.error((await p.locator("body").innerText()).slice(0, 650));
        }
      errors.push(name);
    } finally {
      for (const c of browser.contexts()) await c.close();
    }
  }
  try {
    await run(
      "Guest correction, multiple sports, singles and doubles",
      async () => {
        const p = await page(320);
        await click(p, "Continue as Guest");
        for (const sport of sports)
          for (const mode of ["Singles", "Doubles"]) {
            await click(p, "Score Match", sport, mode, "1", "Open scorecard");
            if (mode === "Doubles")
              await click(p, "Pause", "Resume", "Point for team A", "Undo");
            await click(p, "Enter Final Score");
            const row =
              sport === "Badminton"
                ? "21-18"
                : sport === "Padel" || sport === "Tennis"
                  ? "7-6 (8-6)"
                  : "11-7";
            await fill(p, score, "3-3");
            await click(p, "Review score");
            await see(p, /winning margin/);
            await fill(p, score, row);
            await click(p, "Review score");
            await button(p, "Save unranked result").waitFor();
            await fits(p);
            await click(p, "Undo");
            await fill(p, score, row);
            await click(p, "Review score", "Save unranked result");
            await see(p, /Completed · Unranked/i);
            await click(p, "Back");
          }
        await p.reload();
        await click(p, "Continue as Guest", "Practice history");
        await see(p, "Played & invited");
        assert.equal(
          await p.getByRole("button", { name: /Player 1.*Player 2/i }).count(),
          12,
        );
      },
    );
    await run("Profile, second sport and spectator access", async () => {
      const a = await register("courtone", 390),
        b = await register("courttwo", 1024);
      await click(a, "Profile");
      await fill(a, "Display name", "Alex Example");
      await click(a, "Save profile");
      await see(a, "Alex Example");
      await click(a, "Add sport", "Tennis", "Start provisional rating");
      await see(a, "Welcome back");
      await click(a, "Score Match");
      await fill(a, "Player 2", "courtt");
      await click(
        a,
        "Search for Player 2",
        "courttwo @courttwo",
        "Open scorecard",
        "Create spectator link",
      );
      const link = await a.getByText(/\?watch=/).innerText();
      const viewer = await page(360, link);
      await see(viewer, /Best of 3/);
      assert.equal(await button(viewer, "Point for team A").count(), 0);
      await click(a, "Disable spectator link");
      await see(viewer, "Spectator link unavailable");
      await click(a, "Abandon match");
      await see(a, /Abandoned/i);
      await click(b, "Social");
      await see(b, /approved adult/i);
    });
    await run("Organise a private league, invite, join and play", async () => {
      const a = await register("leagueone", 1280),
        b = await register("leaguetwo", 375);
      await click(a, "Competitions", "Create competition");
      await fill(a, "Competition name", "Saturday league");
      await click(a, "1", "Create private competition");
      await click(a, "Join");
      await button(a, "Withdraw").waitFor();
      await fill(a, "Invite athlete by handle", "leaguetwo");
      await click(a, "Invite");
      await see(a, "Invited @leaguetwo");
      await click(b, "Competitions", "Saturday league", "Join");
      await button(b, "Withdraw").waitFor();
      await click(b, "Withdraw");
      await button(b, "Join").waitFor();
      await click(b, "Join");
      await button(b, "Withdraw").waitFor();
      await click(a, "Refresh");
      await see(a, /leagueone, leaguetwo/i);
      await click(
        a,
        "Close registration and draw",
        "Score fixture",
        "Enter Final Score",
      );
      await fill(a, score, "11-6");
      await click(a, "Review score", "Submit result");
      await see(a, /Waiting for/);
      await click(b, "Home");
      await see(b, "Confirm result");
      await click(b, "History");
      await b
        .getByText(/leagueone.*\/.*leaguetwo|leaguetwo.*\/.*leagueone/i)
        .first()
        .click();
      await click(b, "Confirm result");
      await see(b, "Rating change");
      await click(a, "Competitions", "Saturday league");
      await see(a, /Champion|Winner/i);
    });
    await run(
      "Approved community, requests, private chat and blocking",
      async () => {
        const a = await register("socialone", 360),
          b = await register("socialtwo", 1024);
        await client
          .db("athlera_stage")
          .collection<{ _id: string; approved: boolean }>("adultAccess")
          .insertMany(
            ["socialone", "socialtwo"].map((_id) => ({ _id, approved: true })),
          );
        await click(a, "Social", "Looking to Play");
        await fill(a, "City", "Pune");
        await fill(
          a,
          "Time, format and skill preference",
          "Saturday morning singles",
        );
        await click(a, "Post for 24 hours");
        await see(a, "Saturday morning singles");
        await click(b, "Social", "Follow");
        await button(b, "Unfollow").waitFor();
        await click(b, "Like · 0");
        await button(b, "Unlike · 1").waitFor();
        await click(b, "Comment");
        await fill(b, "Comment", "Nice!");
        await click(b, "Publish comment");
        await see(b, "Nice!");
        await click(b, "I’m interested");
        await button(b, "Cancel").waitFor();
        await click(a, "Refresh", "Accept", "Message");
        await fill(a, "Private message", "Does ten work?");
        await click(a, "Send");
        await see(a, "Does ten work?");
        await click(b, "Refresh", "Message");
        await see(b, "Does ten work?");
        await click(b, "Back to requests", "Block");
        await button(b, "Unblock socialone").waitFor();
        assert.equal(await b.getByText("Saturday morning singles").count(), 0);
      },
    );
    await run(
      "Bad credentials, keyboard login and expired account recovery",
      async () => {
        const p = await register("testinglogin", 360);
        await click(p, "Profile", "Sign out", "Sign up");
        await fill(p, "Email", "testinglogin@example.com");
        await fill(p, "Password", password);
        await fill(p, "Handle", "unusedname");
        await click(p, "Create account");
        await see(p, /already registered/i);
        await click(p, "Log in");
        await fill(p, "Password", "wrong-password");
        await click(p, "Sign in");
        await see(p, /Check your email and password/);
        await fill(p, "Password", password);
        await p.getByLabel("Password", { exact: true }).press("Enter");
        await see(p, "Welcome back");
        await p.context().clearCookies();
        await click(p, "History");
        await see(p, "Sign in to continue");
        await click(p, "Continue as Guest");
        await see(p, "Guest practice");
        assert.equal(await p.getByText("testinglogin").count(), 0);
      },
    );
    await run(
      "Three confirmations unlock ranking, disputed match stays out",
      async () => {
        const a = await register("ratedone", 1280),
          b = await register("ratedtwo", 375);
        for (let i = 0; i < 4; i++) {
          await click(a, "Score Match", "1");
          await fill(a, "Player 2", "ratedtwo");
          await click(a, "Open scorecard", "Enter Final Score");
          await fill(a, score, "11 - " + (4 + i));
          await click(a, "Review score", "Submit result");
          await see(a, /Waiting for ratedtwo/);
          await click(b, i === 0 ? "History" : "Back");
          await b
            .getByRole("button", { name: /Pending.*ratedone/i })
            .first()
            .click();
          if (i === 0) {
            await click(b, "Dispute");
            await see(b, /Disputed · Rated/i);
          } else {
            await click(b, "Confirm result");
            await see(b, "Rating change");
          }
          await click(a, "Home");
          if (i < 3) await see(a, i + " / 3 VERIFIED");
          else await see(a, "ESTABLISHED");
        }
        await click(a, "Rankings", "Squash");
        await see(a, "@ratedtwo");
        await click(b, "Home");
        await see(b, "ESTABLISHED");
        await click(b, "Profile");
        await see(b, "Established rating");
      },
    );
    await run("Referee handoff and manual score review", async () => {
      const owner = await register("teamone", 390),
        opponent = await register("teamtwo", 375),
        official = await register("referee", 1024);
      await click(owner, "Score Match", "1");
      await fill(owner, "Player 2", "teamtwo");
      await click(owner, "Open scorecard");
      await fill(owner, "Referee handle", "referee");
      await click(owner, "Invite referee");
      await button(owner, "Revoke referee access").waitFor();
      await click(official, "History");
      await official.getByText("teamone / teamtwo").first().click();
      await click(official, "Accept referee invitation", "Enter Final Score");
      await fill(official, score, "11-7");
      await click(official, "Review score");
      await see(official, "Waiting for @teamone");
      await click(owner, "Submit result");
      await see(owner, "Waiting for teamtwo");
      await click(opponent, "History");
      await opponent.getByText("teamone / teamtwo").first().click();
      await click(opponent, "Confirm result");
      await see(opponent, "Rating change");
      await see(official, "Rating change");
    });
    await run(
      "Offline guest, provider guidance and unranked refereeing",
      async () => {
        const p = await page(360);
        await click(p, "Continue with Google");
        await see(p, /Google sign-in needs/);
        await click(p, "Continue with Apple");
        await see(p, /Apple sign-in needs/);
        await p.context().setOffline(true);
        await click(p, "Continue as Guest", "Browse events");
        await see(p, /Guest practice still works offline/);
        await click(
          p,
          "Score Match",
          "I’m Refereeing",
          "1",
          "Continue Unranked",
        );
        await click(p, "Enter Final Score");
        await fill(p, score, "11-6");
        await click(p, "Review score", "Save unranked result");
        await see(p, "Completed · Unranked");
        await click(p, "Back");
        await see(p, "Player 1 / Player 2");
        await p.context().setOffline(false);
        await click(p, "Competitions");
        await see(p, "Public events");
      },
    );
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.close();
    await client.close();
    await db.stop();
  }
}
journeys().catch((e) => {
  console.error(e);
  process.exit(1);
});
