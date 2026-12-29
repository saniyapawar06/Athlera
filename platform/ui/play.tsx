import { usePending } from "./pending";
import React, { useState, useEffect } from "react";
import { Text, View, Pressable, Share } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import {
  sports,
  initial,
  side,
  sets,
  lengths,
  variants,
  display,
  replay,
  validate,
  type Sport,
  type Rules,
  type Rally,
} from "../shared/scoring";
import type { Match } from "../shared/model";
import {
  Button,
  Choice,
  Field,
  c,
  css,
  api,
  base,
  web,
  type Run,
} from "./core";
export function defaults(sport: Sport, doubles = sport === "Padel"): Rules {
  return {
    sport,
    doubles,
    best: sport === "Squash" && !doubles ? 5 : 3,
    variant: variants[sport][0],
    first: 0,
    receiver: doubles ? 2 : 1,
    version: 1,
  };
}
export function Format({
  r,
  set,
  solo = false,
}: {
  r: Rules;
  set: (r: Rules) => void;
  solo?: boolean;
}) {
  return (
    <>
      <Text style={css.label}>Sport</Text>
      <Choice
        items={sports}
        value={r.sport}
        on={(s) => set(defaults(s, !solo && s === "Padel"))}
      />
      {!solo && (
        <Choice
          items={["Singles", "Doubles"]}
          value={r.doubles ? "Doubles" : "Singles"}
          on={(v) => set(defaults(r.sport, v === "Doubles"))}
        />
      )}
      {r.sport === "Padel" && !r.doubles && (
        <Text style={css.body}>Recreational singles</Text>
      )}
      <Text style={css.label}>Best of</Text>
      <Choice
        items={lengths(r.sport, r.doubles)}
        value={r.best}
        on={(best) => set({ ...r, best })}
      />
      <Choice
        items={variants[r.sport]}
        value={r.variant}
        on={(variant) => set({ ...r, variant })}
      />
    </>
  );
}
export type Local = Match & {
  events?: Rally[];
  log?: { request: { op: string; rally?: Rally }; revision: number }[];
};
export function Setup({
  user,
  sport,
  open,
  run,
}: {
  user: string;
  sport: Sport;
  open: (m: Local) => void;
  run: Run;
}) {
  const [r, set] = useState(defaults(sport)),
    [ref, isRef] = useState(false),
    [rated, rate] = useState(true),
    [names, edit] = useState(["", "", "", ""]),
    [results, found] = useState<{ name: string; _id: string }[]>([]),
    [sent, request] = useState(""),
    [slot, select] = useState(0);
  const official = !!user && !ref && rated;
  const players = names
    .slice(0, r.doubles ? 4 : 2)
    .map((x, i) =>
      i === 0 && !ref && user ? user : x.trim().replace(/^@/, ""),
    );
  const size = players.length / 2;
  function change(i: number, v: string) {
    edit(names.map((x, j) => (i === j ? v : x)));
    select(i);
    found([]);
  }
  function start() {
    run(async () => {
      if (
        players.some((x) => !x) ||
        new Set(players.map((x) => x.toLowerCase().replace(/^~/, ""))).size !==
          players.length
      )
        throw Error("Choose a different player for each slot.");
      const input = {
        rules: r,
        players,
        origin: ref ? ("Refereeing" as const) : ("Playing" as const),
        rated: official,
      };
      if (user) open(await api("matches", input));
      else {
        const m: Local = {
          ...input,
          _id: "guest",
          owner: "",
          scorer: "",
          revision: 0,
          state: "Live",
          board: initial(r),
          events: [],
          confirmed: [],
          created: new Date().toISOString(),
        };
        await AsyncStorage.setItem("practice", JSON.stringify(m));
        open(m);
      }
    });
  }
  return (
    <View style={css.card}>
      <Format r={r} set={set} />
      <Text style={css.label}>One-off match</Text>
      <Choice
        items={["I’m Playing", "I’m Refereeing"]}
        value={ref ? "I’m Refereeing" : "I’m Playing"}
        on={(v) => {
          isRef(v === "I’m Refereeing");
          edit(["", "", "", ""]);
          found([]);
        }}
      />
      {ref ? (
        <Text style={css.body}>
          You’re scoring for other players. This match is unranked and won’t
          change anyone’s rating. For a rated match, ask one of the players to
          start it from their account and invite you to referee.
        </Text>
      ) : user ? (
        <Choice
          items={["Rated", "Practice"]}
          value={rated ? "Rated" : "Practice"}
          on={(v) => rate(v === "Rated")}
        />
      ) : (
        <Text style={css.body}>Guest practice · saved on this device</Text>
      )}
      {user !== "" && (
        <Text style={css.body}>
          Enter a handle{!official ? " or start a guest name with ~" : ""}.
          Search after typing a name.
        </Text>
      )}
      {players.map((name, i) => (
        <View key={i} style={{ gap: 8 }}>
          {r.doubles && i % 2 === 0 && (
            <Text style={css.label}>Team {i ? "B" : "A"}</Text>
          )}
          {i === 0 && !ref && user ? (
            <Text style={css.h}>Player 1 · @{user}</Text>
          ) : (
            <>
              <Field
                label={"Player " + (i + 1)}
                value={names[i]}
                onChangeText={(v) => change(i, v)}
              />
              {!!user && (
                <Button
                  title={"Search for Player " + (i + 1)}
                  icon="search"
                  on={() =>
                    run(async () => {
                      select(i);
                      const a = await api<typeof results>(
                        "players?q=" + encodeURIComponent(name),
                      );
                      found(a);
                      if (!a.length) throw Error("No matching athletes");
                    })
                  }
                />
              )}
              {i === slot &&
                results.map((p) => (
                  <Button
                    key={p._id}
                    title={p.name + " @" + p._id}
                    on={() => change(i, p._id)}
                  />
                ))}
            </>
          )}
        </View>
      ))}
      <Text style={css.label}>First server</Text>
      <View style={css.row}>
        {players.map((x, i) => (
          <Button
            key={i}
            title={"Serve · " + (x || "Player " + (i + 1))}
            active={r.first === i}
            on={() => set({ ...r, first: i, receiver: i < size ? size : 0 })}
          />
        ))}
      </View>
      <Text style={css.label}>Receiver</Text>
      <View style={css.row}>
        {players.map(
          (x, i) =>
            side(r, i) !== side(r, r.first) && (
              <Button
                key={i}
                title={"Receive · " + (x || "Player " + (i + 1))}
                active={r.receiver === i}
                on={() => set({ ...r, receiver: i })}
              />
            ),
        )}
      </View>
      <Button
        title={ref ? "Continue Unranked" : "Open scorecard"}
        active
        on={start}
      />
      {ref && !!user && (
        <>
          <Text style={css.body}>
            Before play, ask Player 1 to create a separate rated match and
            invite you. For a completed match, a participant must submit their
            own result for independent confirmation.
          </Text>
          <Button
            title="Request Player Setup"
            on={() =>
              run(async () => {
                await api("setup", { target: players[0], sport: r.sport });
                request(players[0]);
              })
            }
          />
          {!!sent && (
            <Text style={css.body}>
              Request sent to @{sent}. Wait for a referee invitation in History.
            </Text>
          )}
        </>
      )}
    </View>
  );
}
export const scoreline = (m: Match) =>
  m.board.rows
    .map(
      (row) =>
        row.slice(0, 2).join("–") +
        (row.length > 2 ? " (" + row.slice(2).join("–") + ")" : ""),
    )
    .join("   ");
export function Display({
  m,
  point,
}: {
  m: Match;
  point?: (i: number) => void;
}) {
  const r = m.rules,
    b = m.board;
  return (
    <View style={css.card}>
      <Text style={css.label}>
        {r.sport} / {m.state} / {m.rated ? "Rated" : "Unranked"}
      </Text>
      <Text style={css.body}>
        Best of {r.best} · {r.variant} {scoreline(m)}
      </Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {[0, 1].map((i) => (
          <Pressable
            key={i}
            accessibilityRole={point ? "button" : "text"}
            accessibilityLabel={"Point for team " + (i ? "B" : "A")}
            disabled={!point}
            onPress={() => point?.(i)}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 170,
              alignItems: "center",
              justifyContent: "center",
              gap: 9,
              backgroundColor: pressed ? c.purple : i ? "#192f43" : "#272758",
              borderRadius: 14,
              padding: 10,
            })}
          >
            <Text style={css.h}>
              {m.players.filter((_, j) => side(r, j) === i).join(" / ")}
            </Text>
            <Text style={[css.number, { fontSize: 54 }]}>
              {b.winner >= 0
                ? b.rows.filter((row) => row[i] > row[1 - i]).length
                : display(r, b, i)}
            </Text>
            {sets(r) && b.winner < 0 && (
              <Text style={css.body}>Games {b.games[i]}</Text>
            )}
            <Text style={css.label}>
              {b.winner === i ? "Winner" : point ? "+ Rally" : ""}
            </Text>
          </Pressable>
        ))}
      </View>
      {b.winner < 0 && (
        <Text style={css.body}>
          {b.paused
            ? "Paused"
            : m.players[b.server] +
              " serves · " +
              (b.box ? "Left" : "Right") +
              "  →  " +
              m.players[b.receiver]}
          {b.fault ? " · Second serve" : ""}
          {r.sport === "Pickleball" &&
          r.doubles &&
          !r.variant.startsWith("Rally")
            ? " · Server " + b.turn
            : ""}
        </Text>
      )}
    </View>
  );
}
export function Court({
  match,
  user,
  set,
  run,
}: {
  match: Local;
  user: string;
  set: (m: Local) => void;
  run: Run;
}) {
  const [final, write] = useState(""),
    [target, invite] = useState(""),
    [manual, mode] = useState(false),
    [error, warn] = useState("");
  const queue = usePending(match, user, set);
  const m = queue.preview ?? match,
    r = m.rules,
    local = m._id === "guest",
    owner = m.owner === user,
    scorer = m.scorer === user,
    live = m.state === "Live",
    review = m.state === "Review";
  useEffect(() => {
    if (local || queue.preview) return;
    let active = true;
    const timer = setInterval(
      () =>
        api<Local>("matches/" + m._id)
          .then((next) => {
            if (active) {
              warn("");
              set(next);
            }
          })
          .catch(() => warn("Connection lost · retrying")),
      1400,
    );
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [m._id, m.revision, queue.preview]);
  function send(
    op: string,
    extra: { rally?: Rally; rows?: number[][]; target?: string } = {},
  ) {
    if (!local && extra.rally && extra.rally.call !== "Undo") {
      queue.append(extra.rally);
      return;
    }
    if (queue.count) {
      warn("Wait for pending rallies to sync first.");
      return;
    }
    run(async () => {
      if (!local) {
        set(
          await api("matches/" + m._id, {
            op,
            ...extra,
            id: randomUUID(),
            revision: m.revision,
          }),
        );
        return;
      }
      const n = { ...m, revision: m.revision + 1 };
      if (extra.rally) {
        n.events = [...(m.events ?? []), extra.rally];
        n.board = replay(r, n.events);
      }
      if (extra.rows)
        n.board = {
          ...initial(r),
          rows: extra.rows,
          winner: validate(r, extra.rows),
        };
      n.state =
        op === "submit" ? "Unranked" : n.board.winner >= 0 ? "Review" : "Live";
      await AsyncStorage.setItem("practice", JSON.stringify(n));
      set(n);
    });
  }
  const call = (call: Rally["call"], team = 0) =>
    send("score", { rally: { call, team } });
  const active = live && scorer && !m.board.paused && queue.ready;
  const fresh =
    live &&
    !m.board.rows.length &&
    !m.board.points.some(Boolean) &&
    !m.board.games.some(Boolean);
  return (
    <>
      <Display
        m={m}
        point={active && !manual ? (i) => call("Point", i) : undefined}
      />
      {queue.count > 0 && (
        <Text style={css.body}>{queue.count} pending · waiting for sync</Text>
      )}
      {!!queue.message && <Text style={css.body}>{queue.message}</Text>}
      {!!error && <Text style={css.body}>{error}</Text>}
      {m.invite === user && (
        <Button
          title="Accept referee invitation"
          active
          on={() => send("accept")}
        />
      )}
      {scorer && live && fresh && (
        <Choice
          items={["Live Score", "Enter Final Score"]}
          value={manual ? "Enter Final Score" : "Live Score"}
          on={(v) => mode(v === "Enter Final Score")}
        />
      )}
      {manual && scorer && fresh ? (
        <View style={css.card}>
          <Field
            label="Game scores, separated by commas"
            placeholder={sets(r) ? "6-4, 7-6 (8-6)" : "11-8, 11-7, 11-5"}
            value={final}
            onChangeText={write}
          />
          <Button
            active
            title="Review score"
            on={() => {
              if (
                !/^\s*\d+[-–]\d+(\s*\(\d+[-–]\d+\))?(\s*,\s*\d+[-–]\d+(\s*\(\d+[-–]\d+\))?)*\s*$/.test(
                  final,
                )
              ) {
                warn("Use scores like 11-8, 11-6");
                return;
              }
              send("manual", {
                rows: final.split(",").map((x) => x.match(/\d+/g)!.map(Number)),
              });
            }}
          />
        </View>
      ) : (
        scorer &&
        live && (
          <View style={css.row}>
            <Button
              title={m.board.paused ? "Resume" : "Pause"}
              on={() => call(m.board.paused ? "Resume" : "Pause")}
            />
            {active && (
              <>
                <Button title="Let" on={() => call("Let")} />
                <Button title="Service fault" on={() => call("Fault")} />
                {r.sport === "Squash" &&
                  !r.doubles &&
                  [0, 1].map((i) => (
                    <View key={i} style={{ gap: 8 }}>
                      <Button
                        title={"Stroke to " + m.players[i]}
                        on={() => call("Stroke", i)}
                      />
                      <Button
                        title={"No let against " + m.players[i]}
                        on={() => call("No let", i)}
                      />
                    </View>
                  ))}
              </>
            )}
          </View>
        )
      )}
      {scorer && (live || review) && m.revision > 0 && (
        <Button title="Undo" icon="corner-up-left" on={() => call("Undo")} />
      )}
      {m.impact && (
        <View style={css.card}>
          <Text style={css.label}>
            {m.state === "Verified" ? "Rating change" : "Projected change"}
          </Text>
          <Text style={css.h}>{m.impact.explanation}</Text>
          {m.impact.changes.map((x, i) => (
            <Text key={i} style={css.body}>
              {m.players[i]} {x.before} → {x.after} ({x.change > 0 ? "+" : ""}
              {x.change})
            </Text>
          ))}
          <Text style={css.body}>
            Winner probability {Math.round(m.impact.probability * 100)}% ·
            Margin {Math.round(m.impact.margin * 100)}%
          </Text>
        </View>
      )}
      {review && owner && (
        <Button
          title={m.rated ? "Submit result" : "Save unranked result"}
          active
          on={() => send("submit")}
        />
      )}
      {m.state === "Pending" && m.players.includes(user) && (
        <>
          <Text style={css.body}>
            Waiting for{" "}
            {m.players.filter((x) => !m.confirmed.includes(x)).join(", ")}
          </Text>
          {!m.confirmed.includes(user) && (
            <Button active title="Confirm result" on={() => send("confirm")} />
          )}
          <Button title="Dispute" on={() => send("dispute")} />
        </>
      )}
      {owner && live && !local && !m.competition && (
        <View style={css.card}>
          {m.rated && (
            <>
              {m.invite || !scorer ? (
                <Button
                  title="Revoke referee access"
                  on={() => send("revoke")}
                />
              ) : (
                <>
                  <Field
                    label="Referee handle"
                    value={target}
                    onChangeText={invite}
                  />
                  <Button
                    title="Invite referee"
                    on={() => send("invite", { target })}
                  />
                </>
              )}
            </>
          )}
          {m.watch && (
            <Text selectable style={css.body}>
              {(web ? window.location.origin : base) + "/?watch=" + m.watch}
            </Text>
          )}
          <Button
            title={m.watch ? "Disable spectator link" : "Create spectator link"}
            on={() => send(m.watch ? "unshare" : "share")}
          />
          <Button title="Abandon match" on={() => send("abandon")} />
        </View>
      )}
      {owner && !live && !local && m.watch && (
        <Button title="Disable spectator link" on={() => send("unshare")} />
      )}
      {m.log?.slice(0, 8).map(({ revision, request: a }) => (
        <Text style={css.body} key={revision}>
          {revision} ·{" "}
          {a.rally
            ? a.rally.call +
              " " +
              (["Point", "Stroke", "No let"].includes(a.rally.call)
                ? m.players
                    .filter((_, i) => side(r, i) === a.rally!.team)
                    .join(" / ")
                : "")
            : a.op}
        </Text>
      ))}
    </>
  );
}
