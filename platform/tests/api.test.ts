import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { MongoClient } from "mongodb";
import { createApi } from "../server/api";
import { sports, variants } from "../shared/scoring";
import type { Match, Competition } from "../shared/model";
test("A03 A10 A11 A14 A19–21 authenticated Mongo replica workflows", async (t) => {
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
  await new Promise((resolve) => server.once("listening", () => resolve(true)));
  const addr = server.address();
  assert.ok(addr && typeof addr !== "string");
  const port = addr.port;
  const tokens: Record<string, string> = {};
  async function api(u: string, path: string, data?: unknown, status = 200) {
    const res = await fetch("http://127.0.0.1:" + port + "/api/v1/" + path, {
      method: data ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + tokens[u],
        "x-athlera-native": "1",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    assert.equal(res.status, status, JSON.stringify(json).slice(0, 160));
    return json;
  }
  const people = ["alpha", "bravo", "charlie", "delta", "referee", "other"];
  assert.deepEqual(await api("", "public/rankings"), []);
  await api(
    "",
    "onboarding",
    { method: "level", sport: "Squash", level: "Intermediate" },
    401,
  );
  await api(
    "",
    "oauth/exchange",
    { ticket: "a".repeat(64), verifier: randomUUID() },
    401,
  );
  for (const name of people) {
    tokens[name] = (
      await api(name, "signup", {
        name,
        _id: name,
        email: name + "@example.com",
        password: randomUUID(),
      })
    ).token;
    assert.deepEqual((await api(name, "me")).skills, {});
    const initial = { method: "level", sport: "Squash", level: "Intermediate" };
    await api(name, "onboarding", initial);
    await api(name, "onboarding", initial, 409);
  }
  await api(
    "",
    "login",
    { email: "alpha@example.com", password: randomUUID() },
    401,
  );
  const rules = {
    sport: "Squash",
    best: 1,
    doubles: false,
    first: 0,
    receiver: 1,
    version: 1,
    variant: "PAR 11",
  };
  const input = {
    rules,
    players: people.slice(0, 2),
    origin: "Playing",
    rated: true,
  };
  let m: Match = await api("alpha", "matches", input);
  const cmd = (op: string, extra = {}) => ({
    op,
    id: randomUUID(),
    revision: m.revision,
    ...extra,
  });
  const act = async (u: string, op: string, extra = {}) => {
    m = await api(u, "matches/" + m._id, cmd(op, extra));
  };
  await api("referee", "setup", { target: "alpha", sport: "Squash" });
  assert.equal((await api("alpha", "inbox")).alerts[0].setup, "Squash");
  await api("alpha", "setup", { target: "alpha", sport: "Squash" }, 400);
  const point = { rally: { team: 0, call: "Point" } };
  const stale = cmd("score", point);
  await api("bravo", "matches/" + m._id, stale, 403);
  await act("alpha", "score", point);
  await api("alpha", "matches/" + m._id, stale, 409);
  await act("alpha", "score", { rally: { call: "Undo", team: 0 } });
  await act("alpha", "invite", { target: "referee" });
  await act("referee", "accept");
  await act("referee", "score", point);
  await act("alpha", "revoke");
  await api("referee", "matches/" + m._id, cmd("score", point), 403);
  await act("alpha", "score", { rally: { call: "Undo", team: 0 } });
  assert.equal(m.board.points[0], 0);
  assert.equal(m.canUndo, false);
  await act("alpha", "share");
  assert.equal(m.canUndo, false);
  const link = "watch/" + m.watch;
  assert.equal((await api("", link)).state, "Live");
  await act("alpha", "unshare");
  await api("", link, undefined, 404);
  await act("alpha", "manual", { rows: [[11, 7]] });
  assert.equal(m.canUndo, true);
  await act("alpha", "score", { rally: { call: "Undo", team: 0 } });
  assert.equal(m.state, "Live");
  assert.deepEqual(m.board.rows, []);
  assert.equal(m.canUndo, false);
  await act("alpha", "manual", { rows: [[11, 9]] });
  await act("alpha", "submit");
  assert.equal((await api("alpha", "me")).skills.Squash.count, 0);
  await api("alpha", "matches/" + m._id, cmd("confirm"), 403);
  const req = cmd("confirm");
  await Promise.all([1, 2].map(() => api("bravo", "matches/" + m._id, req)));
  assert.equal((await api("alpha", "me")).skills.Squash.count, 1);
  assert.equal(
    await client.db("athlera_stage").collection("ledger").countDocuments(),
    2,
  );
  assert.equal(
    (await api("alpha", "inbox")).awards.filter(
      (a: { title: string }) => a.title === "First verified win",
    ).length,
    1,
  );
  assert.equal(
    (await api("bravo", "inbox")).alerts.filter(
      (a: { title: string }) => a.title === "Squash · Verified",
    ).length,
    1,
  );
  for (const doubles of [false, true]) {
    const players = people.slice(0, doubles ? 4 : 2);
    const r = { ...rules, doubles, receiver: doubles ? 2 : 1 };
    for (const manual of [true, false]) {
      m = await api("referee", "matches", {
        rules: r,
        players,
        origin: "Refereeing",
        rated: true,
      });
      if (manual) await act("referee", "manual", { rows: [[11, 8]] });
      else for (let i = 0; i < 11; i++) await act("referee", "score", point);
      await act("referee", "submit");
      assert.equal(m.state, "Unranked");
      assert.equal(m.rated, false);
    }
    for (const sport of sports) {
      const config = { ...r, sport, variant: variants[sport][0] };
      for (const manual of [true, false]) {
        m = await api("alpha", "matches", { ...input, players, rules: config });
        const n =
          sport === "Badminton"
            ? 21
            : ["Tennis", "Padel"].includes(sport)
              ? 6
              : 11;
        if (manual) await act("alpha", "manual", { rows: [[n, 0]] });
        else
          for (let i = 0; i < 50 && m.state === "Live"; i++)
            await act("alpha", "score", point);
        assert.deepEqual(m.board.rows, [[n, 0]]);
        await act("alpha", "submit");
        for (const user of players.slice(1)) await act(user, "confirm");
        assert.equal(m.state, "Verified");
        if (!doubles && sport === "Squash") {
          const publicBoard = await api("", "public/rankings?sport=Squash");
          assert.equal(publicBoard.length, manual ? 0 : 2);
          if (!manual)
            assert.deepEqual(Object.keys(publicBoard[0]).sort(), [
              "handle",
              "value",
            ]);
        }
      }
    }
  }
  assert.equal((await api("alpha", "me")).skills.Squash.count, 5);
  m = await api("alpha", "matches", input);
  await act("alpha", "manual", { rows: [[11, 0]] });
  await act("alpha", "submit");
  await act("bravo", "dispute");
  assert.equal(m.state, "Disputed");
  assert.equal((await api("alpha", "me")).skills.Squash.count, 5);
  const cup: Competition = await api("referee", "competitions", {
    title: "Open",
    rules,
    format: "League",
    meetings: 1,
    playoffs: 0,
    rated: true,
    city: "Pune",
    venue: "Club",
    capacity: 2,
  });
  const path = "competitions/" + cup._id;
  await api("alpha", path, { op: "join" });
  await api("bravo", path, { op: "join" });
  await api("other", path, { op: "join" }, 403);
  await api("referee", path, { op: "draw" });
  const spectator = (await api("other", "competitions"))[0];
  assert.equal(spectator.registrationClosed, true);
  assert.equal(spectator.enrolled, 2);
  assert.deepEqual(spectator.players, []);
  assert.deepEqual(spectator.fixtures, []);
  await api("alpha", path, { op: "schedule", index: 0 }, 403);
  m = await api("referee", "matches", {
    ...input,
    competition: cup._id,
    fixture: 0,
  });
  await act("referee", "manual", { rows: [[11, 8]] });
  await act("referee", "submit");
  assert.equal(m.state, "Verified");
  assert.equal(
    (await api("referee", "competitions"))[0].champion,
    m.players[0],
  );
  for (const doubles of [false, true])
    for (const sport of sports)
      for (const manual of [true, false]) {
        const config = {
          ...rules,
          sport,
          variant: variants[sport][0],
          doubles,
          receiver: doubles ? 2 : 1,
        };
        const cup = await api("referee", "competitions", {
          title: "Fixture",
          rules: config,
          format: "Knockout",
          meetings: 1,
          playoffs: 0,
          rated: true,
          city: "Pune",
          venue: "Club",
          capacity: doubles ? 4 : 2,
        });
        const path = "competitions/" + cup._id;
        const players = people.slice(0, cup.capacity);
        for (const user of players) await api(user, path, { op: "join" });
        await api("referee", path, { op: "draw" });
        m = await api("referee", "matches", {
          ...input,
          competition: cup._id,
          fixture: 0,
        });
        assert.equal(m.players.length, cup.capacity);
        const n =
          sport === "Badminton"
            ? 21
            : ["Tennis", "Padel"].includes(sport)
              ? 6
              : 11;
        if (manual) await act("referee", "manual", { rows: [[n, 0]] });
        else
          for (let i = 0; i < 50 && m.state === "Live"; i++)
            await act("referee", "score", point);
        assert.deepEqual(m.board.rows, [[n, 0]]);
        await act("referee", "submit");
        assert.equal(m.state, "Verified");
        assert.equal(
          await client
            .db("athlera_stage")
            .collection("ledger")
            .countDocuments({ match: m._id }),
          players.length,
        );
      }
  await api("other", "social", undefined, 403);
  await client
    .db("athlera_stage")
    .collection<{ _id: string; approved: boolean }>("adultAccess")
    .insertMany(people.slice(0, 3).map((_id) => ({ _id, approved: true })));
  await api("alpha", "social", {
    op: "post",
    body: "Singles tomorrow",
    sport: "Tennis",
    city: "Pune",
    expires: Date.now() + 60000,
  });
  const post = (await api("bravo", "social")).posts[0]._id;
  await api("bravo", "social", { op: "ask", id: post });
  const id = (await api("alpha", "social")).requests[0]._id;
  const thread = "social/thread/" + id;
  await api("bravo", thread, { body: "test" }, 403);
  await api("alpha", "social", { op: "accept", id });
  await api("bravo", thread, { body: "hello" });
  assert.equal((await api("alpha", thread))[0].body, "hello");
  await api("charlie", thread, undefined, 403);
  await api("alpha", "social", { op: "block", target: "bravo" });
  await api("bravo", thread, undefined, 403);
  assert.equal((await api("bravo", "social")).posts.length, 0);
});
