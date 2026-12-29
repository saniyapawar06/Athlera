export const sports = [
  "Squash",
  "Tennis",
  "Padel",
  "Badminton",
  "Table Tennis",
  "Pickleball",
] as const;
export type Sport = (typeof sports)[number];
export type Rules = {
  sport: Sport;
  doubles: boolean;
  best: number;
  variant: string;
  first: number;
  receiver: number;
  version: 1;
};
export const variants: Record<Sport, string[]> = {
  Squash: ["PAR 11"],
  Tennis: ["Advantage", "No-ad"],
  Padel: ["Advantage", "Golden Point", "Star Point"],
  Badminton: ["21", "15"],
  "Table Tennis": ["11"],
  Pickleball: ["11", "15", "21", "Rally 11", "Rally 15", "Rally 21"],
};
export function lengths(s: Sport, d: boolean) {
  return s === "Table Tennis"
    ? [1, 3, 5, 7]
    : s === "Tennis" || (s === "Squash" && !d)
      ? [1, 3, 5]
      : [1, 3];
}
export function check(ok: unknown, message = "Invalid score"): asserts ok {
  if (!ok) throw new Error(message);
}
export const sets = (r: Rules) => ["Tennis", "Padel"].includes(r.sport);
export function side(r: Rules, i: number) {
  return Math.floor(i / (r.doubles ? 2 : 1));
}
function partner(r: Rules, i: number) {
  return r.doubles ? i ^ 1 : i;
}
function limits(r: Rules) {
  if (r.sport === "Badminton") return r.variant === "15" ? [15, 21] : [21, 30];
  if (r.sport === "Pickleball")
    return [Number(r.variant.split(" ").pop()), Infinity];
  return [11, r.sport === "Squash" && r.doubles ? 11 : Infinity];
}
function done(a: number, b: number, target: number, cap = Infinity) {
  return (
    a > b &&
    a <= cap &&
    ((a === target && b <= a - 2) ||
      (a > target && b === a - 2) ||
      (a === cap && b === a - 1))
  );
}
// Set rows carry tie-break points in columns 3 and 4, in team order.
export function validate(r: Rules, rows: number[][]) {
  const won = [0, 0];
  for (const row of rows) {
    check(Math.max(...won) < r.best / 2, "Match already decided");
    check(row.every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 9999));
    const w = Number(row[1] > row[0]),
      a = row[w],
      b = row[1 - w];
    if (sets(r) && a === 7 && b === 6)
      check(
        row.length === 4 && done(row[2 + w], row[3 - w], 7),
        "Include valid tie-break points",
      );
    else
      check(
        row.length === 2 &&
          (sets(r)
            ? a <= 7 && done(a, b, 6)
            : done(a, b, ...(limits(r) as [number, number]))),
        "Check the winning margin and game limit",
      );
    won[w]++;
  }
  check(Math.max(...won) > r.best / 2, "Match is incomplete");
  return Number(won[1] > won[0]);
}
export function initial(r: Rules) {
  check(
    r.version === 1 &&
      variants[r.sport].includes(r.variant) &&
      lengths(r.sport, r.doubles).includes(r.best),
    "Invalid format",
  );
  check(
    [r.first, r.receiver].every(
      (n) => Number.isInteger(n) && n >= 0 && n < (r.doubles ? 4 : 2),
    ) && side(r, r.first) !== side(r, r.receiver),
    "Choose opposing server and receiver",
  );
  return {
    points: [0, 0],
    games: [0, 0],
    rows: [] as number[][],
    server: r.first,
    receiver: r.receiver,
    rotation: 0,
    box: 0,
    turn: 2,
    fault: false,
    ends: false,
    paused: false,
    winner: -1,
    positions: side(r, r.first) ? [r.receiver, r.first] : [r.first, r.receiver],
  };
}
export type Board = ReturnType<typeof initial>;
export type Call =
  | "Point"
  | "Let"
  | "Stroke"
  | "No let"
  | "Fault"
  | "Out"
  | "Tin"
  | "Pause"
  | "Resume"
  | "Undo";
export type Rally = { call: Call; team: number };
export function display(r: Rules, b: Board, i: number) {
  const a = b.points[i],
    c = b.points[1 - i];
  if (!sets(r) || (b.games[0] === 6 && b.games[1] === 6)) return String(a);
  return a > c && a >= 4 ? "AD" : String([0, 15, 30, 40][Math.min(3, a)]);
}
export function advance(r: Rules, prev: Board, { call, team }: Rally) {
  const b = {
    ...prev,
    points: [...prev.points],
    games: [...prev.games],
    positions: [...prev.positions],
    rows: [...prev.rows],
  };
  check(
    b.winner < 0 && [0, 1].includes(team) && call !== "Undo",
    "Play has ended",
  );
  if (call === "Resume") {
    check(b.paused);
    b.paused = false;
    return b;
  }
  check(!b.paused, "Resume first");
  if (call === "Pause") {
    b.paused = true;
    return b;
  }
  const s = r.sport,
    serving = side(r, b.server),
    p = b.points,
    g = b.games;
  if (call === "Let") return b;
  if (["Stroke", "No let", "Tin"].includes(call))
    check(s === "Squash" && !r.doubles, "Unavailable call");
  if (call === "Fault" && sets(r) && !b.fault) {
    b.fault = true;
    return b;
  }
  b.fault = false;
  const w =
      call === "Fault"
        ? 1 - serving
        : ["No let", "Out", "Tin"].includes(call)
          ? 1 - team
          : team,
    l = 1 - w;
  const order = [
    r.first,
    r.receiver,
    partner(r, r.first),
    partner(r, r.receiver),
  ];
  function rotate(n: number) {
    b.server = order[n % 4];
    b.receiver = order[(n + 1) % 4];
  }
  let row: number[];
  if (sets(r)) {
    const tb = g[0] === 6 && g[1] === 6;
    p[w]++;
    const total = p[0] + p[1];
    b.box = total % 2;
    if (tb) {
      if (total % 6 === 0) b.ends = !b.ends;
      rotate(b.rotation + Math.ceil(total / 2));
      if (!done(p[w], p[l], 7)) return b;
    } else {
      const decider =
        r.variant === "Star Point"
          ? 6
          : r.variant === "Advantage"
            ? Infinity
            : 4;
      if (p[w] < 4 || (p[w] - p[l] < 2 && p[w] < decider)) return b;
    }
    g[w]++;
    b.points = [0, 0];
    b.box = 0;
    rotate(++b.rotation);
    if ((g[0] + g[1]) % 2) b.ends = !b.ends;
    if (!tb && !done(g[w], g[l], 6)) return b;
    row = tb ? [...g, ...p] : g;
    b.games = [0, 0];
  } else {
    const [target, cap] = limits(r);
    const rally = r.variant.startsWith("Rally");
    if (s === "Pickleball" && serving !== w && !rally) {
      if (r.doubles && b.turn === 1) {
        b.turn = 2;
        b.server = partner(r, b.server);
        b.box ^= 1;
      } else {
        b.turn = 1;
        b.server = b.positions[w];
        b.box = r.doubles ? 0 : p[w] % 2;
      }
      b.receiver = b.box
        ? partner(r, b.positions[side(r, b.server) ^ 1])
        : b.positions[side(r, b.server) ^ 1];
      return b;
    }
    p[w]++;
    const deciding = b.rows.length === r.best - 1;
    if (s === "Table Tennis") {
      const total = p[0] + p[1];
      if (total % 2 === 0 || Math.min(...p) >= 10) {
        const old = b.server;
        b.server = b.receiver;
        b.receiver = partner(r, old);
      }
      if (deciding && p[w] === 5 && p[l] < 5) {
        b.ends = !b.ends;
        b.receiver = partner(r, b.receiver);
      }
    } else if (s === "Squash") {
      if (w !== serving) {
        rotate(++b.rotation);
        b.box = 0;
      } else b.box ^= 1;
    } else {
      if (
        s === "Badminton" &&
        deciding &&
        p[w] === Math.ceil(target / 2) &&
        p[l] < p[w]
      )
        b.ends = !b.ends;
      if (s === "Badminton" || rally)
        b.box = serving !== w && rally ? 0 : p[w] % 2;
      else b.box ^= 1;
      if (rally)
        b.positions[w] =
          p[w] % 2
            ? partner(r, initial(r).positions[w])
            : initial(r).positions[w];
      else if (serving === w) b.positions[w] = partner(r, b.positions[w]);
      b.server = b.box ? partner(r, b.positions[w]) : b.positions[w];
      b.receiver = b.box ? partner(r, b.positions[l]) : b.positions[l];
    }
    if (!done(p[w], p[l], target, cap)) return b;
    row = p;
    b.points = [0, 0];
    b.turn = 2;
    b.box = 0;
    b.ends = !b.ends;
    b.positions = initial(r).positions;
    if (s === "Table Tennis") {
      rotate((b.rows.length + 1) % 2);
    } else {
      const next =
        s === "Pickleball" ? side(r, r.first) ^ ((b.rows.length + 1) % 2) : w;
      b.server = b.positions[next];
      b.receiver = b.positions[next ^ 1];
      b.rotation = Number(next !== side(r, r.first));
    }
  }
  b.rows.push(row);
  if (b.rows.filter((x) => x[w] > x[l]).length > r.best / 2)
    b.winner = validate(r, b.rows);
  return b;
}
export function replay(r: Rules, events: Rally[]) {
  const stack = [initial(r)];
  for (const e of events) {
    if (e.call === "Undo") {
      check(stack.length > 1, "Nothing to undo");
      stack.pop();
    } else stack.push(advance(r, stack[stack.length - 1], e));
  }
  return stack[stack.length - 1];
}
