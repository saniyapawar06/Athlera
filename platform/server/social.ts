import type { Router } from "express";
import type { Db } from "mongodb";
import { randomUUID } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { sports } from "../shared/scoring";
import type { Post, RequestRow, Note } from "../shared/community";
export async function community(api: Router, db: Db) {
  const access = db.collection<{ _id: string; approved: boolean }>(
    "adultAccess",
  );
  const posts = db.collection<Post>("posts"),
    requests = db.collection<RequestRow>("requests");
  const messages = db.collection<Note>("messages"),
    comments = db.collection<Note>("comments");
  const edges = db.collection<{
    _id: string;
    from: string;
    to: string;
    kind: string;
  }>("connections");
  await Promise.all([
    posts.createIndex({ expires: -1 }),
    messages.createIndex({ thread: 1, at: -1 }),
    comments.createIndex({ thread: 1, at: -1 }),
    requests.createIndex({ post: 1, from: 1 }, { unique: true }),
    edges.createIndex({ to: 1, kind: 1 }),
  ]);
  const approved = async (user: string) =>
    !!(await access.findOne({ _id: user, approved: true }));
  api.use(
    "/social",
    rateLimit({ limit: 120, windowMs: 60000 }),
    async (_, res, next) => {
      const u = res.locals.user;
      if (!(await approved(u)))
        return res
          .status(403)
          .json({
            error:
              "Social is limited to approved adult accounts during testing.",
          });
      const blocks = await edges
        .find({ kind: "block", $or: [{ from: u }, { to: u }] })
        .toArray();
      res.locals.hidden = blocks.map((x) => (x.from === u ? x.to : x.from));
      res.locals.blocked = blocks.filter((x) => x.from === u).map((x) => x.to);
      next();
    },
  );
  api.get("/social", async (_, res) => {
    const u: string = res.locals.user,
      h: string[] = res.locals.hidden;
    const feed = await posts
      .find({ author: { $nin: h }, expires: { $gt: Date.now() } })
      .sort({ expires: 1 })
      .limit(50)
      .toArray();
    for (const item of feed)
      item.likes = item.likes.filter((n) => !h.includes(n));
    const inbox = await requests
      .find({
        $or: [{ to: u }, { from: u }],
        from: { $nin: h },
        to: { $nin: h },
      })
      .sort({ _id: -1 })
      .limit(100)
      .toArray();
    res.json({
      posts: feed,
      requests: inbox,
      comments: await comments
        .find({ thread: { $in: feed.map((x) => x._id) }, author: { $nin: h } })
        .sort({ at: -1 })
        .limit(100)
        .toArray(),
      blocked: res.locals.blocked,
      following: await edges.distinct("to", {
        from: u,
        kind: "follow",
        to: { $nin: h },
      }),
    });
  });
  const text = z.string().trim().min(1).max(500);
  api.post("/social", async (req, res) => {
    const { op, id, body, target } = z
      .object({
        op: z.enum([
          "post",
          "close",
          "like",
          "unlike",
          "comment",
          "ask",
          "accept",
          "decline",
          "cancel",
          "follow",
          "unfollow",
          "block",
          "unblock",
          "report",
        ]),
        id: z.uuid().optional(),
        body: text.optional(),
        target: z
          .string()
          .regex(/^[a-z0-9_]{3,24}$/)
          .optional(),
      })
      .parse(req.body);
    const u: string = res.locals.user,
      h: string[] = res.locals.hidden;
    const deny = () =>
      res.status(403).json({ error: "This action is unavailable." });
    if (op === "post") {
      const { sport, city, expires } = z
        .object({
          sport: z.enum(sports),
          city: z.string().trim().min(2).max(60),
          expires: z
            .int()
            .gt(Date.now())
            .lte(Date.now() + 30 * 86400000),
        })
        .parse(req.body);
      await posts.insertOne({
        _id: randomUUID(),
        author: u,
        sport,
        city,
        expires,
        text: text.parse(body),
        likes: [],
      });
    } else if (
      ["follow", "unfollow", "block", "unblock", "report"].includes(op)
    ) {
      if (!target || target === u || !(await approved(target))) return deny();
      const kind = op.replace(/^un/, ""),
        key = [kind, u, target].join(":");
      if (op === "report")
        await db
          .collection("reports")
          .insertOne({
            from: u,
            target,
            reason: text.parse(body),
            at: new Date(),
          });
      else if (op.startsWith("un")) await edges.deleteOne({ _id: key });
      else {
        if (kind === "follow" && h.includes(target)) return deny();
        await edges.updateOne(
          { _id: key },
          { $set: { from: u, to: target, kind } },
          { upsert: true },
        );
        if (kind === "block") {
          await edges.deleteMany({
            kind: "follow",
            $or: [
              { from: u, to: target },
              { from: target, to: u },
            ],
          });
          await requests.updateMany(
            {
              $or: [
                { from: u, to: target },
                { from: target, to: u },
              ],
            },
            { $set: { status: "Cancelled" } },
          );
        }
      }
    } else if (!id) return deny();
    else if (["accept", "decline", "cancel"].includes(op)) {
      const status =
        op === "accept"
          ? "Accepted"
          : op === "decline"
            ? "Declined"
            : "Cancelled";
      const x = await requests.updateOne(
        {
          _id: id,
          status: "Waiting",
          ...(op === "cancel"
            ? { from: u, to: { $nin: h } }
            : { to: u, from: { $nin: h } }),
        },
        { $set: { status } },
      );
      if (!x.modifiedCount) return deny();
    } else {
      const post = await posts.findOne({
        _id: id,
        author: { $nin: h },
        expires: { $gt: Date.now() },
      });
      if (!post) return deny();
      if (op === "ask") {
        if (post.author === u) return deny();
        await requests.insertOne({
          _id: randomUUID(),
          from: u,
          to: post.author,
          post: id,
          status: "Waiting",
        });
      } else if (op === "close") {
        if (post.author !== u) return deny();
        await posts.updateOne({ _id: id }, { $set: { expires: Date.now() } });
      } else if (op === "comment")
        await comments.insertOne({
          author: u,
          body: text.parse(body),
          at: Date.now(),
          thread: id,
        });
      else
        await posts.updateOne(
          { _id: id },
          op === "like" ? { $addToSet: { likes: u } } : { $pull: { likes: u } },
        );
    }
    res.json({ ok: true });
  });
  api
    .route("/social/thread/:id")
    .all(async (req, res, next) => {
      const u = res.locals.user,
        h: string[] = res.locals.hidden;
      const item = await requests.findOne({
        _id: req.params.id,
        status: "Accepted",
        $or: [{ from: u }, { to: u }],
        from: { $nin: h },
        to: { $nin: h },
      });
      if (!item || !(await approved(item.from)) || !(await approved(item.to)))
        return res.status(403).json({ error: "Conversation unavailable" });
      next();
    })
    .get(async (req, res) =>
      res.json(
        (
          await messages
            .find({ thread: req.params.id })
            .sort({ at: -1 })
            .limit(100)
            .toArray()
        ).reverse(),
      ),
    )
    .post(async (req, res) => {
      await messages.insertOne({
        thread: req.params.id,
        author: res.locals.user,
        body: text.parse(req.body.body),
        at: Date.now(),
      });
      res.json({ ok: true });
    });
}
