import { calibrationMatches, levels } from "../shared/onboarding";
import { startingSport, cleanScreenshot } from "./evidence";
import { installOAuth } from "./oauth";
import { community } from "./social";
import express, { type ErrorRequestHandler } from "express";
import {
  randomBytes,
  randomUUID,
  createHash,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { MongoClient, type ClientSession, MongoServerError } from "mongodb";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import {
  initial,
  validate,
  advance,
  sports,
  side,
  type Sport,
  type Rally,
} from "../shared/scoring";
import { rating, percentile, policy, uas } from "../shared/ratings";
import {
  entrants,
  lineup,
  league,
  knockout,
  standings,
  progress,
} from "../shared/draw";
import type {
  AlertRow,
  Award,
  Profile,
  Match,
  Competition,
} from "../shared/model";
const hash = promisify(scrypt);
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const secret = () => randomBytes(32).toString("hex");
const handle = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,24}$/);
const credentials = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(10).max(128),
});
const rules = z.strictObject({
  sport: z.enum(sports),
  best: z.int(),
  doubles: z.boolean(),
  variant: z.string(),
  first: z.int(),
  receiver: z.int(),
  version: z.literal(1),
});
const participant = z.union([
  handle,
  z.string().regex(/^~[a-zA-Z0-9 ._-]{1,30}$/),
]);
const rally = z.strictObject({
  call: z.enum([
    "Point",
    "Let",
    "Stroke",
    "No let",
    "Out",
    "Tin",
    "Fault",
    "Pause",
    "Resume",
    "Undo",
  ]),
  team: z.int().min(0).max(1),
});
const action = z.strictObject({
  id: z.uuid(),
  revision: z.int().nonnegative(),
  op: z.enum([
    "score",
    "manual",
    "submit",
    "confirm",
    "dispute",
    "invite",
    "accept",
    "revoke",
    "share",
    "unshare",
    "abandon",
  ]),
  rally: rally.optional(),
  rows: z.array(z.array(z.int()).max(4)).max(7).optional(),
  target: handle.optional(),
});
class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
function requireThat(
  v: unknown,
  msg = "Access denied",
  status = 403,
): asserts v {
  if (!v) throw new Problem(msg, status);
}
function legal<T>(fn: () => T) {
  try {
    return fn();
  } catch (e) {
    throw new Problem((e as Error).message);
  }
}
const seed = (s: Sport, selected = false) => ({
  value: policy[s][selected ? 2 : 1],
  peak: policy[s][selected ? 2 : 1],
  wins: 0,
  count: 0,
  run: 0,
  best: 0,
});
type Account = {
  _id: string;
  email: string;
  salt: string;
  key: string;
  name: string;
  skills: Profile["skills"];
  identity?: string;
};
type Event = {
  _id: string;
  match: string;
  actor: string;
  revision: number;
  request: z.infer<typeof action>;
  previous: number;
  at: Date;
  board: Match["board"];
};
export async function createApi(
  client: MongoClient,
  database = "athlera_stage",
) {
  const db = client.db(database),
    app = express(),
    api = express.Router();
  const users = db.collection<Account>("accounts"),
    evidence = db.collection("ratingEvidence"),
    sessions = db.collection<{ _id: string; user: string; expires: Date }>(
      "sessions",
    ),
    matches = db.collection<Match>("matches"),
    events = db.collection<Event>("actions"),
    alerts = db.collection<AlertRow>("alerts"),
    awards = db.collection<Award>("awards"),
    ledger = db.collection("ledger"),
    cups = db.collection<Competition>("competitions");
  await Promise.all([
    alerts.createIndex({ user: 1, created: -1 }),
    awards.createIndex({ user: 1, sport: 1, title: 1 }, { unique: true }),
    users.createIndex({ identity: 1 }, { unique: true, sparse: true }),
    evidence.createIndex({ user: 1, sport: 1 }, { unique: true }),
    evidence.createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    users.createIndex({ email: 1 }, { unique: true }),
    sessions.createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    matches.createIndex({ players: 1, created: -1 }),
    matches.createIndex({ owner: 1, created: -1 }),
    matches.createIndex({ watch: 1 }, { sparse: true, unique: true }),
    events.createIndex({ match: 1, revision: 1 }, { unique: true }),
    ledger.createIndex({ match: 1, user: 1 }, { unique: true }),
    cups.createIndex({ players: 1 }),
    cups.createIndex({ city: 1 }),
  ]);
  await db
    .collection("migrations")
    .updateOne(
      { version: 1 },
      { $setOnInsert: { at: new Date() } },
      { upsert: true },
    );
  app.disable("x-powered-by");
  async function issue(user: string) {
    const token = secret(),
      expires = new Date(Date.now() + 86400000 * 14);
    await sessions.insertOne({ _id: digest(token), user, expires });
    return { token, expires };
  }
  function setSession(res: express.Response, token: string, expires: Date) {
    res.cookie("athlera", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      expires,
      path: "/api/v1",
    });
  }
  await installOAuth(app, db, issue, setSession);
  app.use("/api/v1", api);
  api.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      req.method !== "GET" &&
      (!req.is("application/json") ||
        req.get("sec-fetch-site") === "cross-site")
    )
      return res.sendStatus(403);
    next();
  });
  api.use((req, res, next) => {
    if (req.path === "/onboarding") return next();
    express.json({ limit: "24kb" })(req, res, next);
  });
  api.get("/health", async (_, res) => {
    await db.command({ ping: 1 });
    res.json({ ok: true });
  });
  api.get("/watch/:token", async (req, res) => {
    const m = await matches.findOne({ watch: req.params.token });
    requireThat(m, "Link unavailable", 404);
    const { rules, board, state, players, rated, revision } = m;
    res.json({ rules, board, state, players, rated, revision });
  });
  api.post(
    ["/signup", "/login"],
    rateLimit({ limit: 40, windowMs: 900000 }),
    async (req, res) => {
      const parsed = credentials.safeParse(req.body);
      requireThat(
        parsed.success,
        "Enter a valid email and a password of 10 to 128 characters.",
        400,
      );
      const { email, password } = parsed.data;
      let account = await users.findOne({ email });
      const salt = account?.salt ?? secret(),
        key = (await hash(password, salt, 64)) as Buffer;
      if (req.path === "/signup") {
        const parsedHandle = handle.safeParse(
          typeof req.body._id === "string"
            ? req.body._id.trim().replace(/^@/, "")
            : null,
        );
        requireThat(
          parsedHandle.success,
          "Choose a handle with 3–24 letters, numbers or underscores.",
          400,
        );
        const _id = parsedHandle.data;
        const name =
          z
            .string()
            .trim()
            .max(48)
            .parse(req.body.name ?? "") || _id;
        requireThat(
          !account,
          "This email is already registered. Sign in instead.",
          409,
        );
        requireThat(
          !(await users.findOne({ _id })),
          "This handle is taken. Try another.",
          409,
        );
        account = {
          _id,
          name,
          email,
          salt,
          key: key.toString("hex"),
          skills: {},
        };
        await users.insertOne(account);
      } else
        requireThat(
          account &&
            !account.identity &&
            timingSafeEqual(Buffer.from(account.key, "hex"), key),
          "Check your email and password",
          401,
        );
      const { token, expires } = await issue(account._id);
      if (req.get("x-athlera-native") === "1") res.json({ token });
      else {
        setSession(res, token, expires);
        res.json({ ok: true });
      }
    },
  );
  api.get("/public/events", async (_, res) => {
    const rows = await cups
      .find(
        { city: { $type: "string", $ne: "" } },
        {
          projection: {
            _id: 0,
            title: 1,
            city: 1,
            venue: 1,
            format: 1,
            "rules.sport": 1,
          },
        },
      )
      .limit(50)
      .toArray();
    res.json(rows);
  });
  async function rankings(req: express.Request, res: express.Response) {
    const sport = z.enum(sports).optional().parse(req.query.sport);
    const list = await profiles(
      await users
        .find(
          sport
            ? { ["skills." + sport + ".count"]: { $gte: calibrationMatches } }
            : {
                $or: sports.map((s) => ({
                  ["skills." + s + ".count"]: { $gte: calibrationMatches },
                })),
              },
          { projection: { name: 1, skills: 1 } },
        )
        .toArray(),
    );
    const value = (a: Profile) => (sport ? a.skills[sport]!.value : a.uas);
    const start = z.coerce
      .number()
      .int()
      .nonnegative()
      .parse(req.query.start ?? 0);
    const sorted = list
      .sort((a, b) => value(b) - value(a) || a._id.localeCompare(b._id))
      .slice(start, start + 50);
    res.json(
      req.path === "/rankings"
        ? sorted
        : sorted.map((a) => ({ handle: a._id, value: value(a) })),
    );
  }
  api.get(
    "/public/rankings",
    rateLimit({ limit: 90, windowMs: 60000 }),
    rankings,
  );
  api.use(async (req, res, next) => {
    const token =
      req.get("authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1] ??
      req.get("cookie")?.match(/(?:^|; )athlera=([a-f0-9]{64})/)?.[1];
    const auth =
      token &&
      (await sessions.findOne({
        _id: digest(token),
        expires: { $gt: new Date() },
      }));
    requireThat(auth, "Sign in to continue", 401);
    res.locals.user = auth.user;
    res.locals.session = auth._id;
    next();
  });
  api.post(
    "/setup",
    rateLimit({ limit: 12, windowMs: 60000 }),
    async (req, res) => {
      const { target, sport } = z
        .strictObject({ target: handle, sport: z.enum(sports) })
        .parse(req.body);
      const u: string = res.locals.user;
      requireThat(
        target !== u && (await users.findOne({ _id: target })),
        "Choose another registered player",
        400,
      );
      const key = [u, target, sport].join("-");
      await alerts.updateOne(
        { _id: key },
        {
          $set: {
            user: target,
            title: "Start " + sport + " for @" + u + " to referee",
            match: "",
            setup: sport,
            read: false,
            created: new Date().toISOString(),
          },
        },
        { upsert: true },
      );
      res.json({ ok: true });
    },
  );
  api.get("/inbox", async (_, res) => {
    const user = res.locals.user;
    res.json({
      alerts: await alerts
        .find({ user })
        .sort({ created: -1 })
        .limit(50)
        .toArray(),
      awards: await awards.find({ user }).toArray(),
    });
  });
  api.post("/inbox/:id", async (req, res) => {
    await alerts.updateOne(
      { _id: req.params.id, user: res.locals.user },
      { $set: { read: true } },
    );
    res.json({ ok: true });
  });
  api.post("/logout", async (_, res) => {
    await sessions.deleteOne({ _id: res.locals.session });
    res.clearCookie("athlera", { path: "/api/v1" }).json({ ok: true });
  });
  async function population(s: Sport, session?: ClientSession) {
    const rows = await users
      .find(
        { ["skills." + s + ".count"]: { $gte: calibrationMatches } },
        { session, projection: { skills: 1 } },
      )
      .toArray();
    return rows.map((u) => u.skills[s]!.value);
  }
  async function profiles(accounts: Account[]) {
    const pools = await Promise.all(sports.map((s) => population(s)));
    return accounts.map(({ _id, name, skills }) => {
      const percentiles = Object.fromEntries(
        sports.map((s, i) => [
          s,
          (skills[s]?.count ?? 0) >= calibrationMatches
            ? percentile(skills[s]!.value, pools[i])
            : 0.5,
        ]),
      );
      return { _id, name, skills, percentiles, uas: uas(percentiles) };
    });
  }
  api.get("/me", async (_, res) => {
    const user = res.locals.user;
    const account = await users.findOne({ _id: user });
    requireThat(account, "Sign in to continue", 401);
    const [profile] = await profiles([account]);
    const claims = await evidence
      .find(
        { user },
        { projection: { _id: 0, sport: 1, provider: 1, rating: 1, status: 1 } },
      )
      .toArray();
    res.json({ ...profile, claims });
  });
  api.post(
    "/onboarding",
    rateLimit({ limit: 30, windowMs: 60000 }),
    express.json({ limit: "8mb" }),
    async (req, res) => {
      const user: string = res.locals.user;
      const input = startingSport.parse(req.body);
      const sport = input.sport;
      const skill = seed(sport, true);
      let image: Buffer | undefined;
      if (input.method === "external") {
        try {
          image = await cleanScreenshot(input.screenshot);
        } catch {
          throw new Problem(
            "Choose a valid PNG, JPEG or WebP screenshot under 5 MB.",
          );
        }
      } else {
        const values = (await population(sport)).sort((a, b) => a - b);
        const idx = levels.indexOf(input.level);
        if (values.length >= 10)
          skill.value =
            values[
              Math.floor(
                [0.1, 0.28, 0.5, 0.72, 0.88, 0.96][idx] * (values.length - 1),
              )
            ];
        else if (idx === 0) skill.value = policy[sport][1];
        skill.peak = skill.value;
      }
      await transact(async (session) => {
        const result = await users.updateOne(
          { _id: user, ["skills." + sport]: { $exists: false } },
          { $set: { ["skills." + sport]: skill } },
          { session },
        );
        requireThat(
          result.modifiedCount,
          "This sport already has a rating. Refresh your profile.",
          409,
        );
        if (input.method === "external")
          await evidence.insertOne(
            {
              user,
              sport,
              provider: input.provider,
              rating: input.rating,
              image,
              status: "Pending",
              created: new Date(),
              expires: new Date(Date.now() + 30 * 86400000),
            },
            { session },
          );
      });
      res.json({ ok: true });
    },
  );
  api.post("/me", async (req, res) => {
    const name = z.string().trim().min(1).max(48).parse(req.body.name);
    await users.updateOne({ _id: res.locals.user }, { $set: { name } });
    res.json({ ok: true });
  });
  api.get("/players", async (req, res) => {
    const q = z
      .string()
      .trim()
      .max(24)
      .regex(/^[a-z0-9_ ]*$/i)
      .parse(req.query.q ?? "");
    const re = new RegExp("^" + q, "i");
    res.json(
      await users
        .find({ $or: [{ _id: re }, { name: re }] }, { projection: { name: 1 } })
        .limit(20)
        .toArray(),
    );
  });
  api.get("/rankings", rankings);
  const transact = <T>(fn: (session: ClientSession) => Promise<T>) =>
    client.withSession((session) =>
      session.withTransaction(() => fn(session), { timeoutMS: 10000 }),
    );
  const visible = (m: Match, u: string) =>
    m.owner === u ||
    m.scorer === u ||
    m.invite === u ||
    (m.rated && m.players.includes(u));
  const view = (m: Match, u: string) =>
    m.owner === u
      ? m
      : { ...m, watch: undefined, invite: m.invite === u ? u : undefined };
  api.get("/matches", async (_, res) => {
    const u = res.locals.user;
    const list = await matches
      .find({
        $or: [
          { owner: u },
          { scorer: u },
          { invite: u },
          { players: u, rated: true },
        ],
      })
      .sort({ created: -1 })
      .limit(100)
      .toArray();
    res.json(list.map((m) => view(m, u)));
  });
  api.get("/matches/:id", async (req, res) => {
    const m = await matches.findOne({ _id: req.params.id }),
      u = res.locals.user;
    requireThat(m && visible(m, u));
    const log = await events
      .find(
        { match: m._id },
        {
          projection: {
            "request.op": 1,
            "request.rally": 1,
            at: 1,
            actor: 1,
            revision: 1,
          },
        },
      )
      .sort({ revision: -1 })
      .limit(100)
      .toArray();
    res.json({ ...view(m, u), log });
  });
  api.post("/matches", async (req, res) => {
    const input = z
      .strictObject({
        rules,
        players: z.array(participant).max(4),
        origin: z.enum(["Playing", "Refereeing"]),
        rated: z.boolean(),
        competition: z.uuid().optional(),
        fixture: z.int().nonnegative().optional(),
      })
      .parse(req.body);
    const owner: string = res.locals.user;
    res.json(
      await transact(async (session) => {
        const opts = { session };
        const cup = input.competition
          ? await cups.findOne({ _id: input.competition }, opts)
          : null;
        const fixture = cup?.fixtures[input.fixture ?? -1];
        if (input.competition)
          requireThat(
            cup &&
              fixture &&
              !fixture.match &&
              !fixture.winner &&
              (cup.owner === owner || lineup(fixture.players).includes(owner)),
          );
        const r = cup?.rules ?? input.rules,
          players = fixture ? lineup(fixture.players) : input.players;
        const origin = cup ? "Competition" : input.origin;
        requireThat(
          players.length === (r.doubles ? 4 : 2) &&
            new Set(
              players.map((p) => p.replace(/^~/, "").trim().toLowerCase()),
            ).size === players.length &&
            players.every((p) => p.trim().length > 1),
          "Fill every slot with a different player",
          400,
        );
        if (!cup)
          requireThat(
            origin === "Playing"
              ? players[0] === owner
              : !players.some(
                  (p) => p.replace(/^~/, "").trim().toLowerCase() === owner,
                ),
            "Check the scorer and lineup",
            400,
          );
        const rated = cup ? cup.rated : origin === "Playing" && input.rated;
        const ids = players.filter((p) => !p.startsWith("~"));
        requireThat(
          (!rated || ids.length === players.length) &&
            (await users.countDocuments({ _id: { $in: ids } }, opts)) ===
              ids.length,
          "Use registered handles for rated play",
          400,
        );
        if (rated)
          await users.updateMany(
            { _id: { $in: ids }, ["skills." + r.sport]: { $exists: false } },
            { $set: { ["skills." + r.sport]: seed(r.sport) } },
            opts,
          );
        const m: Match = {
          _id: randomUUID(),
          owner,
          scorer: owner,
          players,
          origin,
          rated,
          rules: r,
          board: legal(() => initial(r)),
          revision: 0,
          confirmed: [],
          state: "Live",
          created: new Date().toISOString(),
        };
        if (cup && fixture) {
          m.competition = cup._id;
          fixture.match = m._id;
          await cups.replaceOne({ _id: cup._id }, cup, opts);
        }
        await matches.insertOne(m, opts);
        return m;
      }),
    );
  });
  async function impact(m: Match, session: ClientSession, commit = false) {
    const sport = m.rules.sport;
    const accounts = await users
      .find({ _id: { $in: m.players } }, { session })
      .toArray();
    const skills = m.players.map(
      (name) =>
        accounts.find((a) => a._id === name)!.skills[sport] ?? seed(sport),
    );
    const result = rating(
      sport,
      await population(sport, session),
      skills.map((s) => s.value),
      m.board.winner,
      m.board.rows,
    );
    if (commit)
      for (const [i, user] of m.players.entries()) {
        const skill = skills[i],
          change = result.changes[i],
          win = side(m.rules, i) === m.board.winner;
        skill.value = change.after;
        skill.count++;
        skill.wins += Number(win);
        skill.peak = Math.max(skill.peak, skill.value);
        skill.run = win ? skill.run + 1 : 0;
        skill.best = Math.max(skill.best, skill.run);
        await users.updateOne(
          { _id: user },
          { $set: { ["skills." + sport]: skill } },
          { session },
        );
        const milestones = [
          [win && skill.wins === 1, "First verified win"],
          [win && skill.run === 5, "Five wins in a row"],
          [
            win &&
              m.board.rows[0][m.board.winner] <
                m.board.rows[0][1 - m.board.winner],
            "Comeback win",
          ],
          [skill.count === calibrationMatches, "Established rating"],
          [win && result.probability < 0.35, "Upset victory"],
        ] as const;
        for (const [earned, title] of milestones)
          if (earned)
            await awards.updateOne(
              { user, sport, title },
              {
                $setOnInsert: { match: m._id, date: new Date().toISOString() },
              },
              { upsert: true, session },
            );
        await ledger.insertOne(
          {
            match: m._id,
            user,
            sport,
            ...change,
            revision: m.revision,
            at: new Date(),
          },
          { session },
        );
      }
    return result;
  }
  async function complete(m: Match, session: ClientSession) {
    m.state = m.rated ? "Verified" : "Unranked";
    if (m.rated) m.impact = await impact(m, session, true);
    if (!m.competition) return;
    const cup = await cups.findOne({ _id: m.competition }, { session });
    const f = cup?.fixtures.find((x) => x.match === m._id);
    requireThat(cup && f && !f.winner);
    f.winner = f.players[m.board.winner];
    m.impact?.changes.forEach((x, i) => (cup.ratings[m.players[i]] = x.after));
    const entries = entrants(cup.players, cup.rules.doubles);
    for (const entry of entries) {
      const ids = lineup([entry]);
      cup.ratings[entry] =
        ids.reduce((total, id) => total + cup.ratings[id], 0) / ids.length;
    }
    const champion = progress(
      cup.fixtures,
      standings(entries, cup.fixtures, cup.ratings),
      cup.playoffs,
    );
    if (champion) cup.champion = champion;
    await cups.replaceOne({ _id: cup._id }, cup, { session });
  }
  api.post("/matches/:id", async (req, res) => {
    const u: string = res.locals.user,
      a = action.parse(req.body),
      id = req.params.id;
    res.json(
      await transact(async (session) => {
        const opts = { session },
          m = await matches.findOne({ _id: id }, opts);
        requireThat(m && visible(m, u));
        const prior = await events.findOne({ _id: a.id }, opts);
        if (prior) {
          requireThat(
            prior.actor === u &&
              prior.match === id &&
              JSON.stringify(prior.request) === JSON.stringify(a),
          );
          return view(m, u);
        }
        requireThat(
          m.revision === a.revision,
          "Score changed on another device. Reload to review.",
          409,
        );
        const last = await events.findOne(
          { match: id, revision: m.revision },
          opts,
        );
        let previous = last?.previous ?? 0;
        const owner = m.owner === u,
          playing = m.players.includes(u),
          live = m.state === "Live";
        m.revision++;
        switch (a.op) {
          case "invite":
            requireThat(
              owner &&
                live &&
                a.target &&
                m.origin === "Playing" &&
                !m.invite &&
                m.scorer === u &&
                m.rated &&
                !m.players.includes(a.target) &&
                (await users.findOne({ _id: a.target }, opts)),
            );
            m.invite = a.target;
            m.expires = Date.now() + 3600000;
            break;
          case "accept":
            requireThat(
              live && u === m.invite && Date.now() < (m.expires ?? 0),
            );
            m.scorer = u;
            delete m.invite;
            break;
          case "revoke":
            requireThat(owner && live);
            m.scorer = u;
            delete m.invite;
            break;
          case "share":
          case "unshare":
            requireThat(owner && !m.competition);
            if (a.op === "share") m.watch = secret();
            else delete m.watch;
            break;
          case "abandon":
            requireThat(
              owner && !m.competition && (live || m.state === "Review"),
            );
            m.state = "Abandoned";
            delete m.watch;
            break;
          case "score": {
            requireThat(
              m.scorer === u &&
                a.rally &&
                (live || (m.state === "Review" && a.rally.call === "Undo")),
            );
            if (a.rally.call === "Undo") {
              const top = await events.findOne(
                { match: id, revision: previous },
                opts,
              );
              requireThat(top, "Nothing to undo", 400);
              const before = await events.findOne(
                { match: id, revision: previous - 1 },
                opts,
              );
              m.board = before?.board ?? initial(m.rules);
              previous = before?.previous ?? 0;
              m.state = "Live";
              delete m.impact;
            } else {
              m.board = legal(() => advance(m.rules, m.board, a.rally!));
              previous = m.revision;
            }
            break;
          }
          case "manual":
            requireThat(live && m.scorer === u && previous === 0 && a.rows);
            m.board.winner = legal(() => validate(m.rules, a.rows!));
            m.board.rows = a.rows;
            previous = m.revision;
            break;
          case "submit": {
            requireThat(owner && m.state === "Review");
            const official = m.competition && !playing;
            if (!m.rated || official) await complete(m, session);
            else {
              requireThat(playing);
              m.confirmed = [u];
              m.state = "Pending";
            }
            break;
          }
          case "confirm":
            requireThat(
              m.state === "Pending" && playing && !m.confirmed.includes(u),
            );
            m.confirmed.push(u);
            if (m.confirmed.length === m.players.length)
              await complete(m, session);
            break;
          case "dispute":
            requireThat(playing && m.state === "Pending");
            m.state = "Disputed";
            break;
        }
        if (m.state === "Live" && m.board.winner >= 0) {
          m.state = "Review";
          if (m.rated) m.impact = await impact(m, session);
        }
        if (a.op === "revoke" || a.op === "accept")
          await alerts.deleteMany(
            { match: id, title: "Referee invitation" },
            opts,
          );
        const notify = async (user: string, title: string) =>
          alerts.insertOne(
            {
              _id: a.id + "-" + user,
              user,
              match: id,
              title,
              read: false,
              created: new Date().toISOString(),
            },
            opts,
          );
        if (a.op === "invite" && m.invite)
          await notify(m.invite, "Referee invitation");
        if (
          m.state === "Review" &&
          m.owner !== u &&
          (a.op === "score" || a.op === "manual")
        )
          await notify(m.owner, "Review finished score");
        if (m.state === "Pending" && a.op === "submit")
          for (const n of m.players)
            if (n !== u) await notify(n, "Confirm result");
        if (
          ["Verified", "Disputed"].includes(m.state) &&
          ["confirm", "submit", "dispute"].includes(a.op)
        )
          for (const n of m.players)
            await notify(n, m.rules.sport + " · " + m.state);
        m.canUndo = previous > 0;
        await matches.replaceOne({ _id: id }, m, opts);
        await events.insertOne(
          {
            _id: a.id,
            match: id,
            actor: u,
            revision: m.revision,
            request: a,
            previous,
            board: m.board,
            at: new Date(),
          },
          opts,
        );
        return view(m, u);
      }),
    );
  });
  api.get("/competitions", async (_, res) => {
    const u = res.locals.user;
    const list = await cups
      .find({
        $or: [
          { owner: u },
          { players: u },
          { invited: u },
          { city: { $ne: "" } },
        ],
      })
      .limit(100)
      .toArray();
    res.json(
      list.map((c) =>
        c.owner === u
          ? c
          : {
              ...c,
              invited: c.invited.includes(u) ? [u] : [],
              ...(!c.players.includes(u)
                ? {
                    fixtures: [],
                    ratings: {},
                    players: [],
                    enrolled: c.players.length,
                    registrationClosed: !!c.fixtures.length || !!c.champion,
                  }
                : {}),
            },
      ),
    );
  });
  api.post("/competitions", async (req, res) => {
    const data = z
      .strictObject({
        title: z.string().trim().min(2).max(60),
        rules,
        format: z.enum(["League", "Tournament", "Knockout"]),
        meetings: z.int().min(1).max(4),
        playoffs: z.union([
          z.literal(0),
          z.literal(2),
          z.literal(4),
          z.literal(8),
          z.literal(16),
        ]),
        rated: z.boolean(),
        city: z.string().trim().max(50),
        venue: z.string().trim().max(80),
        capacity: z.int().min(2).max(64),
      })
      .parse(req.body);
    legal(() => initial(data.rules));
    requireThat(
      (!data.rules.doubles ||
        (data.capacity % 2 === 0 && data.capacity >= 4)) &&
        (!data.city || data.venue) &&
        (data.format !== "Tournament" || data.playoffs > 0) &&
        data.capacity >= data.playoffs * (data.rules.doubles ? 2 : 1),
      "Check capacity, venue and playoff size",
      400,
    );
    const c: Competition = {
      ...data,
      _id: randomUUID(),
      owner: res.locals.user,
      players: [],
      fixtures: [],
      invited: [],
      ratings: {},
    };
    await cups.insertOne(c);
    res.json(c);
  });
  api.post("/competitions/:id", async (req, res) => {
    const u = res.locals.user,
      { op, target, index, at } = z
        .strictObject({
          op: z.enum(["invite", "join", "leave", "draw", "schedule"]),
          target: handle.optional(),
          index: z.int().nonnegative().optional(),
          at: z.iso.datetime().optional(),
        })
        .parse(req.body);
    await transact(async (session) => {
      const c = await cups.findOne({ _id: req.params.id }, { session });
      requireThat(c && (!c.fixtures.length || op === "schedule"));
      const owner = u === c.owner;
      if (op === "join") {
        requireThat(
          (owner || c.city || c.invited.includes(u)) &&
            !c.players.includes(u) &&
            c.players.length < c.capacity,
        );
        c.players.push(u);
        // Retain private invitations so withdrawing players can rejoin before the draw.
        if (c.city) c.invited = c.invited.filter((n) => n !== u);
      } else if (op === "leave") {
        requireThat(c.players.includes(u));
        c.players = c.players.filter((n) => n !== u);
      } else if (op === "invite") {
        requireThat(
          owner &&
            target &&
            !c.invited.includes(target) &&
            !c.players.includes(target) &&
            (await users.findOne({ _id: target }, { session })),
        );
        c.invited.push(target);
      } else if (op === "schedule") {
        const f = c.fixtures[index ?? -1];
        requireThat(owner && f && !f.winner && !f.match);
        requireThat(
          !at ||
            !c.fixtures.some(
              (x) =>
                x !== f &&
                x.at === at &&
                x.players.some((n) => f.players.includes(n)),
            ),
          "Player conflict",
          409,
        );
        if (at) f.at = at;
        else delete f.at;
      } else {
        requireThat(
          owner &&
            c.players.length >=
              Math.max(2, c.playoffs) * (c.rules.doubles ? 2 : 1) &&
            (!c.rules.doubles || c.players.length % 2 === 0),
          "More entrants needed",
          400,
        );
        const people = await users
          .find({ _id: { $in: c.players } }, { session })
          .toArray();
        c.ratings = Object.fromEntries(
          people.map((p) => [
            p._id,
            p.skills[c.rules.sport]?.value ?? seed(c.rules.sport).value,
          ]),
        );
        const entries = entrants(c.players, c.rules.doubles);
        if (c.rules.doubles)
          for (const key of entries) {
            const [a, b] = lineup([key]);
            c.ratings[key] = (c.ratings[a] + c.ratings[b]) / 2;
          }
        entries.sort((a, b) => c.ratings[b] - c.ratings[a]);
        c.fixtures =
          c.format === "Knockout"
            ? knockout(entries)
            : league(entries, c.meetings);
      }
      await cups.replaceOne({ _id: c._id }, c, { session });
    });
    res.json({ ok: true });
  });
  await community(api, db);
  api.use((_, res) => res.sendStatus(404));
  const errors: ErrorRequestHandler = (e, _, res, _next) => {
    if (e.type === "entity.too.large")
      res.status(413).json({ error: "Upload a screenshot under 5 MB." });
    else if (e instanceof Problem)
      res.status(e.status).json({ error: e.message });
    else if (e instanceof z.ZodError || e instanceof SyntaxError)
      res.status(400).json({ error: "Check your entries and try again." });
    else if (e instanceof MongoServerError && e.code === 11000)
      res.status(409).json({ error: "Already recorded or unavailable" });
    else {
      console.error("Service error", e.name, e.code);
      res.status(500).json({ error: "Unable to complete the request" });
    }
  };
  app.use(errors);
  app.use(express.static("dist"));
  return app;
}
