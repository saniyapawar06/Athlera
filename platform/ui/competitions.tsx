import React, { useState, useEffect } from "react";
import { Text, View } from "react-native";
import { Button, Field, Choice, api, css, type Run } from "./core";
import { defaults, Format } from "./play";
import { entrants, lineup, standings } from "../shared/draw";
import type { Competition, Match } from "../shared/model";
export function Cups({
  user,
  run,
  open,
}: {
  user: string;
  run: Run;
  open: (m: Match) => void;
}) {
  const [list, put] = useState<Competition[]>([]),
    [id, select] = useState(""),
    [title, name] = useState(""),
    [rules, set] = useState(defaults("Squash")),
    [format, choose] = useState<Competition["format"]>("League"),
    [meetings, times] = useState(1),
    [playoffs, top] = useState(0),
    [rated, rate] = useState(true),
    [city, where] = useState(""),
    [venue, place] = useState(""),
    [capacity, limit] = useState("16"),
    [target, invite] = useState(""),
    [date, when] = useState(""),
    [filter, find] = useState("");
  const reload = async () => put(await api("competitions"));
  useEffect(() => {
    run(reload);
  }, []);
  const c = list.find((x) => x._id === id);
  const mutate = (op: string, extra = {}) =>
    run(async () => {
      await api("competitions/" + id, { op, ...extra });
      await reload();
    });
  if (id === "create")
    return (
      <View style={css.card}>
        <Button title="Back to competitions" on={() => select("")} />
        <Field label="Competition name" value={title} onChangeText={name} />
        <Format r={rules} set={set} />
        <Choice
          items={["League", "Tournament", "Knockout"] as const}
          value={format}
          on={(v) => {
            choose(v);
            top(v === "Tournament" ? 4 : 0);
          }}
        />
        {format !== "Knockout" && (
          <>
            <Text style={css.body}>Meetings per opponent</Text>
            <Choice items={[1, 2, 3, 4]} value={meetings} on={times} />
            <Text style={css.body}>Playoff places · 0 for standings only</Text>
            <Choice
              items={format === "Tournament" ? [2, 4, 8, 16] : [0, 2, 4, 8, 16]}
              value={playoffs}
              on={top}
            />
          </>
        )}
        <Choice
          items={["Rated", "Unranked"]}
          value={rated ? "Rated" : "Unranked"}
          on={(v) => rate(v === "Rated")}
        />
        <Field label="Capacity" value={capacity} onChangeText={limit} />
        <Field
          label="Public event city · leave empty for private"
          value={city}
          onChangeText={where}
        />
        {!!city && <Field label="Venue" value={venue} onChangeText={place} />}
        <Button
          title={city ? "Publish free event" : "Create private competition"}
          active
          on={() =>
            run(async () => {
              const x = await api<Competition>("competitions", {
                title,
                rules,
                format,
                meetings,
                playoffs,
                rated,
                city,
                venue,
                capacity: Number(capacity),
              });
              await reload();
              select(x._id);
            })
          }
        />
      </View>
    );
  if (!c)
    return (
      <>
        <Button title="Create competition" active on={() => select("create")} />
        <Field
          label="Find a competition or free event"
          value={filter}
          onChangeText={find}
          placeholder="City, sport or name"
        />
        {["My competitions", "Events"].map((tab, i) => {
          const rows = list.filter(
            (x) =>
              (i
                ? x.city
                : x.players.includes(user) ||
                  x.owner === user ||
                  x.invited.includes(user)) &&
              [x.city, x.title, x.rules.sport]
                .join(" ")
                .toLowerCase()
                .includes(filter.toLowerCase()),
          );
          return (
            <View key={tab} style={css.card}>
              <Text style={css.h}>{tab}</Text>
              {!rows.length && (
                <Text style={css.body}>No competitions to show yet.</Text>
              )}
              {rows.map((x) => (
                <Button
                  key={x._id}
                  title={
                    x.title +
                    " · " +
                    x.rules.sport +
                    " · " +
                    (x.city || "Private")
                  }
                  on={() => select(x._id)}
                />
              ))}
            </View>
          );
        })}
      </>
    );
  const owner = c.owner === user,
    joined = c.players.includes(user);
  return (
    <>
      <View style={css.row}>
        <Button title="Back to competitions" on={() => select("")} />
        <Button title="Refresh" on={() => run(reload)} />
      </View>
      <Text style={css.h}>
        {c.title} · {c.rules.sport}
      </Text>
      <Text style={css.body}>
        {c.format} · {c.rated ? "Rated" : "Unranked"} ·{" "}
        {c.city ? c.venue + ", " + c.city : "Private"} · @{c.owner}
      </Text>
      {!!c.champion && <Text style={css.title}>Champion · {c.champion}</Text>}
      {!c.fixtures.length && !c.champion && (
        <View style={css.card}>
          <Text style={css.body}>
            {c.rules.doubles
              ? "Doubles · pairs assigned in registration order. "
              : ""}
            {c.players.join(", ") || "Registration"} · Capacity {c.capacity}
          </Text>
          <Button
            title={joined ? "Withdraw" : "Join"}
            on={() => mutate(joined ? "leave" : "join")}
          />
          {owner && (
            <>
              <Field
                label="Invite athlete by handle"
                value={target}
                onChangeText={invite}
              />
              <Button title="Invite" on={() => mutate("invite", { target })} />
              <Button
                title="Close registration and draw"
                active
                on={() => mutate("draw")}
              />
            </>
          )}
        </View>
      )}
      {!!c.fixtures.length && c.format !== "Knockout" && (
        <View style={css.card}>
          <Text style={css.label}>Standings · Win 3 / Loss 0</Text>
          {standings(
            entrants(c.players, c.rules.doubles),
            c.fixtures,
            c.ratings,
          ).map((x, i) => (
            <Text key={x.name} style={css.body}>
              {i + 1} {x.name} {x.wins}W {x.losses}L {x.points} pts
            </Text>
          ))}
        </View>
      )}
      {owner && !!c.fixtures.length && (
        <Field
          label="Schedule in UTC · clear for unscheduled"
          placeholder="2027-05-10T16:00:00Z"
          value={date}
          onChangeText={when}
        />
      )}
      {c.fixtures.map((f, index) => (
        <View key={index} style={css.card}>
          <Text style={css.label}>
            {f.stage} / Round {f.round}
          </Text>
          <Text style={css.h}>{f.players.join("  vs  ")}</Text>
          <Text style={css.body}>
            {f.players.length === 1
              ? "Bye"
              : f.winner
                ? "Winner · " + f.winner
                : f.at
                  ? new Date(f.at).toLocaleString()
                  : "Unscheduled"}
          </Text>
          {!f.winner &&
            !f.match &&
            (owner || lineup(f.players).includes(user)) && (
              <>
                <Button
                  title="Score fixture"
                  active
                  on={() =>
                    run(async () =>
                      open(
                        await api("matches", {
                          competition: id,
                          fixture: index,
                          rules: c.rules,
                          origin: "Playing",
                          rated: c.rated,
                          players: lineup(f.players),
                        }),
                      ),
                    )
                  }
                />
                {owner && (
                  <Button
                    title="Apply schedule"
                    on={() =>
                      mutate("schedule", { index, at: date || undefined })
                    }
                  />
                )}
              </>
            )}
          {f.match && (
            <Text style={css.body}>
              {f.winner
                ? "Complete"
                : "In progress · authorised scorers can resume from History"}
            </Text>
          )}
        </View>
      ))}
    </>
  );
}
