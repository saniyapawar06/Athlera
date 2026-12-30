import express, { type Express, type Response } from "express";
import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, importPKCS8, SignJWT } from "jose";
import type { Db } from "mongodb";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";

const google = "https://accounts.google.com";
const apple = "https://appleid.apple.com";
const provider = {
  google: {
    issuer: google,
    authorize: google + "/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    keys: createRemoteJWKSet(
      new URL("https://www.googleapis.com/oauth2/v3/certs"),
    ),
  },
  apple: {
    issuer: apple,
    authorize: apple + "/auth/authorize",
    token: apple + "/auth/token",
    keys: createRemoteJWKSet(new URL(apple + "/auth/keys")),
  },
};
type Provider = keyof typeof provider;
const random = () => randomBytes(32).toString("hex");
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const codeSchema = z.string().regex(/^[0-9a-f]{64}$/);
function config(id: Provider) {
  const env = process.env;
  const origin = env.AUTH_ORIGIN || "http://127.0.0.1:3100";
  const https = origin.startsWith("https://");
  if (!https && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return;
  const client = id === "google" ? env.GOOGLE_CLIENT_ID : env.APPLE_SERVICE_ID;
  if (!client || (id === "google" && !env.GOOGLE_CLIENT_SECRET)) return;
  if (
    id === "apple" &&
    (!https ||
      !env.APPLE_PRIVATE_KEY ||
      !env.APPLE_KEY_ID ||
      !env.APPLE_TEAM_ID)
  )
    return;
  return {
    client,
    origin,
    https,
    callback: origin + "/api/v1/oauth/" + id + "/callback",
  };
}
async function clientSecret(id: Provider, client: string) {
  if (id === "google") return process.env.GOOGLE_CLIENT_SECRET!;
  const key = await importPKCS8(
    process.env.APPLE_PRIVATE_KEY!.replace(/\\n/g, "\n"),
    "ES256",
  );
  return new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: process.env.APPLE_KEY_ID })
    .setIssuedAt()
    .setIssuer(process.env.APPLE_TEAM_ID!)
    .setSubject(client)
    .setAudience(apple)
    .setExpirationTime("5m")
    .sign(key);
}
const callbackScheme = "athlera-stage://auth";
export async function installOAuth(
  app: Express,
  db: Db,
  issue: (user: string) => Promise<{ token: string; expires: Date }>,
  setSession: (res: Response, token: string, expires: Date) => void,
) {
  const path = "/api/v1/oauth";
  const users = db.collection<{
    _id: string;
    email: string;
    name: string;
    identity: string;
    skills: object;
  }>("accounts");
  const flows = db.collection<{
    _id: string;
    provider: Provider;
    nonce: string;
    browser: string;
    challenge?: string;
    expires: Date;
  }>("oauthFlows");
  const tickets = db.collection<{
    _id: string;
    user: string;
    challenge: string;
    expires: Date;
  }>("oauthTickets");
  for (const c of [flows, tickets])
    await c.createIndex({ expires: 1 }, { expireAfterSeconds: 0 });
  app.use(path, rateLimit({ limit: 90, windowMs: 60000 }), (req, res, next) => {
    res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
    next();
  });
  app.get(path + "/options", (_, res) =>
    res.json({
      google: !!config("google"),
      apple: !!config("apple"),
      origin: process.env.AUTH_ORIGIN || "http://127.0.0.1:3100",
    }),
  );
  app.post(
    path + "/exchange",
    express.json({ limit: "2kb" }),
    async (req, res) => {
      const { ticket, verifier } = z
        .object({ ticket: codeSchema, verifier: z.uuid() })
        .parse(req.body);
      const entry = await tickets.findOneAndDelete({
        _id: sha(ticket),
        challenge: sha(verifier),
        expires: { $gt: new Date() },
      });
      if (!entry)
        return res
          .status(401)
          .json({ error: "Sign-in expired. Please retry." });
      const { token } = await issue(entry.user);
      res.json({ token });
    },
  );
  for (const id of ["apple", "google"] as const) {
    const p = provider[id];
    const cookie = "athlera_flow_" + id;
    app.get(path + "/" + id + "/start", async (req, res) => {
      const cfg = config(id);
      if (!cfg || new URL(cfg.origin).host !== req.get("host"))
        return res
          .status(503)
          .json({ error: "Sign-in provider is not configured on this host." });
      const state = random(),
        browser = random(),
        nonce = random();
      const challenge =
        req.query.challenge === undefined
          ? undefined
          : codeSchema.parse(req.query.challenge);
      await flows.insertOne({
        _id: sha(state),
        provider: id,
        nonce,
        browser: sha(browser),
        challenge,
        expires: new Date(Date.now() + 600000),
      });
      res.cookie(cookie, browser, {
        path,
        httpOnly: true,
        secure: cfg.https,
        sameSite: id === "apple" ? "none" : "lax",
        maxAge: 600000,
      });
      const params = new URLSearchParams({
        client_id: cfg.client,
        redirect_uri: cfg.callback,
        response_type: "code",
        scope: id === "apple" ? "email" : "openid email profile",
        state,
        nonce,
      });
      if (id === "apple") params.set("response_mode", "form_post");
      res.redirect(p.authorize + "?" + params);
    });
    app[id === "apple" ? "post" : "get"](
      path + "/" + id + "/callback",
      express.urlencoded({ extended: false, limit: "16kb" }),
      async (req, res) => {
        const cfg = config(id);
        const input = id === "apple" ? req.body : req.query;
        const browser = req
          .get("cookie")
          ?.split(";")
          .map((s) => s.trim())
          .find((x) => x.startsWith(cookie + "="))
          ?.slice(cookie.length + 1);
        if (!cfg || !browser || !codeSchema.safeParse(input?.state).success)
          return res.redirect(303, "/?auth=expired");
        const flow = await flows.findOneAndDelete({
          _id: sha(input.state),
          provider: id,
          browser: sha(browser),
          expires: { $gt: new Date() },
        });
        if (!flow) return res.redirect(303, "/?auth=expired");
        res.clearCookie(cookie, { path });
        const fail = (reason: string) =>
          res.redirect(
            303,
            (flow.challenge ? callbackScheme : "/") + "?auth=" + reason,
          );
        if (typeof input.code !== "string" || !input.code)
          return fail("cancelled");
        try {
          const response = await fetch(p.token, {
            method: "POST",
            redirect: "error",
            signal: AbortSignal.timeout(10000),
            body: new URLSearchParams({
              client_id: cfg.client,
              client_secret: await clientSecret(id, cfg.client),
              redirect_uri: cfg.callback,
              code: input.code,
              grant_type: "authorization_code",
            }),
          });
          if (!response.ok) return fail("failed");
          const { id_token } = await response.json();
          const { payload } = await jwtVerify(id_token, p.keys, {
            issuer: p.issuer,
            audience: cfg.client,
            algorithms: ["RS256"],
            requiredClaims: ["sub", "iat", "exp", "nonce"],
          });
          if (
            payload.nonce !== flow.nonce ||
            !payload.sub ||
            (payload.azp && payload.azp !== cfg.client)
          )
            return fail("failed");
          const identity = id + ":" + payload.sub;
          let account = await users.findOne({ identity });
          if (!account) {
            if (
              ![true, "true"].includes(
                payload.email_verified as boolean | string,
              )
            )
              return fail("unverified");
            const email = z.email().max(254).toLowerCase().parse(payload.email);
            if (await users.findOne({ email })) return fail("existing");
            const handle = "athlete_" + random().slice(0, 10);
            account = {
              _id: handle,
              name:
                typeof payload.name === "string"
                  ? payload.name.slice(0, 48)
                  : handle,
              email,
              identity,
              skills: {},
            };
            await users.insertOne(account);
          }
          if (flow.challenge) {
            const ticket = random();
            await tickets.insertOne({
              _id: sha(ticket),
              user: account._id,
              challenge: flow.challenge,
              expires: new Date(Date.now() + 60000),
            });
            return res.redirect(303, callbackScheme + "?ticket=" + ticket);
          }
          const session = await issue(account._id);
          setSession(res, session.token, session.expires);
          res.redirect(303, "/");
        } catch {
          return fail("failed");
        }
      },
    );
  }
}
