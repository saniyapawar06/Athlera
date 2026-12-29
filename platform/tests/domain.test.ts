import test from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  initial,
  replay,
  validate,
  sports,
  variants,
  type Rules,
  type Sport,
  type Call,
  type Board,
} from "../shared/scoring";
import { rating, uas, percentile } from "../shared/ratings";
import { league, knockout, standings, progress } from "../shared/draw";
function rules(
  sport: Sport,
  doubles = false,
  variant = variants[sport][0],
): Rules {
  return {
    sport,
    doubles,
    variant,
    best: 1,
    first: 0,
    receiver: doubles ? 2 : 1,
    version: 1,
  };
}
function play(r: Rules, teams: number[], b = initial(r)): Board {
  return teams.reduce((a, team) => advance(r, a, { team, call: "Point" }), b);
}
for (const s of sports)
  for (const d of [false, true])
    for (const v of variants[s])
      test("A03 " + [s, d ? "pairs" : "solo", v].join(" "), () => {
        const r = rules(s, d, v);
        const events: { team: number; call: Call }[] = [];
        let b = initial(r);
        for (let i = 0; i < 500 && b.winner < 0; i++) {
          events.push({ team: i % 4 === 3 ? 1 : 0, call: "Point" });
          assert.deepEqual(
            replay(r, [...events, { team: 0, call: "Undo" }]),
            b,
          );
          b = advance(r, b, events.at(-1)!);
        }
        assert.equal(b.winner, 0);
        assert.equal(validate(r, b.rows), 0);
        assert.deepEqual(replay(r, events), b);
        assert.throws(() => play(r, [0], b));
        assert.throws(() => validate(r, b.rows.concat(b.rows)));
      });
test("A04 mirrored calls and exact undo", () => {
  const r = rules("Squash");
  for (const i of [0, 1]) {
    const events = Array.from({ length: 20 }, (_, j) => ({
      team: j % 2,
      call: "Point" as Call,
    }));
    const before = replay(r, events);
    events.push({ team: i, call: "Let" }, { team: 1 - i, call: "Stroke" });
    assert.equal(replay(r, events).points[1 - i], 11);
    events.push({ team: 1 - i, call: "No let" });
    assert.deepEqual(replay(r, events).points, [11, 11]);
    events.push({ team: 0, call: "Undo" }, { team: 0, call: "Undo" });
    assert.deepEqual(replay(r, events), before);
  }
  assert.throws(() => validate(r, [[11, 10]]));
  validate(rules("Squash", true), [[11, 10]]);
  validate({ ...r, best: 5 }, [
    [11, 8],
    [10, 12],
    [11, 2],
    [8, 11],
    [12, 10],
  ]);
});
test("A05 advantage and tie-break", () => {
  const r = rules("Tennis");
  let b = play(r, [0, 1, 0, 1, 0, 1, 0, 1]);
  for (const call of ["Fault", "Let", "Fault"] as const)
    b = advance(r, b, { call, team: 0 });
  assert.deepEqual(b.points, [4, 5]);
  b = play(
    r,
    Array.from({ length: 48 }, (_, i) => Math.floor(i / 4) % 2),
  );
  assert.deepEqual(b.games, [6, 6]);
  b = play(r, [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0], b);
  assert.deepEqual(b.rows, [[7, 6, 8, 6]]);
  for (const row of [
    [6, 5],
    [7, 6, 7, 6],
    [8, 6],
  ])
    assert.throws(() => validate(r, [row]));
  for (const row of [
    [6, 4],
    [7, 5],
  ])
    validate(r, [row]);
});
test("A06 deuce modes", () => {
  for (const v of variants.Padel) {
    const r = rules("Padel", true, v);
    assert.equal(
      play(r, [
        0,
        1,
        0,
        1,
        0,
        1,
        ...(v === "Golden Point" ? [] : [0, 1, 0, 1]),
        0,
      ]).games[0],
      v === "Advantage" ? 0 : 1,
    );
  }
});
test("A07 caps", () => {
  for (const [v, n] of [
    ["21", 30],
    ["15", 21],
  ] as const) {
    const r = rules("Badminton", true, v);
    validate(r, [[n, n - 1]]);
    assert.throws(() => validate(r, [[n + 1, n - 1]]));
  }
  for (const x of [
    [21, 19],
    [22, 20],
  ])
    validate(rules("Badminton"), [x]);
});
test("A08 table service", () => {
  const r = rules("Table Tennis", true);
  const b = play(
    r,
    Array.from({ length: 20 }, (_, i) => i % 2),
  );
  assert.ok(b.ends);
  assert.equal(play(r, [0], b).server, b.receiver);
  validate(r, [[12, 10]]);
  assert.throws(() => validate(r, [[11, 10]]));
});
test("A09 side-outs", () => {
  const r = rules("Pickleball", true);
  let b = initial(r);
  for (const [w, id, turn] of [
    [1, 2, 1],
    [0, 3, 2],
    [0, 0, 1],
  ]) {
    b = play(r, [w], b);
    assert.equal(b.server, id);
    assert.equal(b.turn, turn);
    assert.deepEqual(b.points, [0, 0]);
  }
});
test("A12 probabilities, floor, precision, UAS", () => {
  const gain = (a: number, b: number, n = 0) =>
    rating("Squash", [], [a, b], 0, [[11, n]]).changes[0].change;
  assert.ok(gain(1000, 2000) > gain(2000, 1000));
  assert.ok(gain(1000, 1000) > gain(1000, 1000, 9));
  assert.equal(gain(1000, 0), 0);
  const x = rating("Tennis", Array(30).fill(2), [2, 2, 2, 2], 0, [[6, 2]]);
  assert.equal(x.sigma, 0.175);
  assert.equal(
    x.changes.reduce((a, c) => a + c.change, 0),
    0,
  );
  assert.equal(percentile(2, [1, 2, 2, 3]), 0.5);
  assert.equal(uas({}), 500);
  const a = {
    Squash: 0.91,
    Tennis: 0.7,
    Padel: 0.67,
    Badminton: 0.8,
    Pickleball: 0.62,
  };
  assert.equal(uas(a), 700);
  assert.equal(uas({ ...a, "Table Tennis": 0.74 }), 740);
});
test("A13 league and knockout", () => {
  const p = Array.from({ length: 13 }, (_, i) => String(i + 1)),
    f = league(p.slice(0, 5), 2);
  assert.equal(f.length, 20);
  for (const n of p.slice(0, 5))
    assert.equal(f.filter((x) => x.players.includes(n)).length, 8);
  assert.equal(progress(f, [], 4), undefined);
  f.forEach((x) => (x.winner = x.players[0]));
  progress(f, standings(p.slice(0, 5), f, {}), 4);
  assert.equal(f.length, 22);
  const k = knockout(p);
  assert.equal(k.filter((x) => x.winner).length, 3);
  let champ;
  do {
    k.forEach((x) => (x.winner = x.players[0]));
    champ = progress(k, [], 0);
  } while (!champ);
  assert.equal(champ, "1");
  assert.equal(k.filter((x) => x.players.length === 2).length, 12);
});

test("A12 seven-game anomaly threshold is reachable", () => {
  const rows = [
    [11, 9],
    [0, 11],
    [11, 9],
    [0, 11],
    [11, 9],
    [0, 11],
    [11, 9],
  ];
  const winner = validate({ ...rules("Table Tennis"), best: 7 }, rows);
  const result = rating("Table Tennis", [], [800, 1200], winner, rows);
  assert.ok(result.margin < 0.08);
  assert.equal(result.anomaly, 0.7);
});
