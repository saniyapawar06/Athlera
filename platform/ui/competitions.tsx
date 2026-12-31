import React, { useState, useEffect } from "react";
import { Text, View, Pressable } from "react-native";
import { Button, Field, Choice, api, css, type Run } from "./core";
import { Section } from "./dashboard";
import { sportAccent, font, colors } from "./theme";
import KnockoutBracket from "./KnockoutBracket";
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
    [draw, toggleDraw] = useState(true),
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
        <Button title="Refresh" on={() => run(reload)} />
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
            <View key={tab} style={{ gap: 8 }}>
              <Section title={tab} />
              {!rows.length && (
                <View
                  style={[
                    css.card,
                    {
                      borderStyle: "dashed",
                      alignItems: "center",
                      padding: 26,
                    },
                  ]}
                >
                  <Text style={css.body}>
                    {i
                      ? "No open events match this search."
                      : "Create a competition or accept an invitation to get started."}
                  </Text>
                </View>
              )}
              {rows.map((x) => (
                <Pressable
                  key={x._id}
                  accessibilityRole="button"
                  accessibilityLabel={x.title}
                  onPress={() => select(x._id)}
                  style={({ pressed }) => [
                    css.card,
                    {
                      borderLeftWidth: 4,
                      borderLeftColor: sportAccent(x.rules.sport),
                      gap: 6,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[css.label, { color: sportAccent(x.rules.sport) }]}
                  >
                    {x.rules.sport} · {x.format}
                  </Text>
                  <Text style={css.h}>{x.title}</Text>
                  <Text style={css.body}>
                    {x.city ? x.city + " · " + x.venue : "Private"} ·{" "}
                    {x.rated ? "Rated" : "Unranked"}
                  </Text>
                  <View style={css.row}>
                    {[
                      x.owner === user
                        ? "Organiser"
                        : x.invited.includes(user) && !x.players.includes(user)
                          ? "Invited"
                          : x.players.includes(user)
                            ? "Player"
                            : "Free entry",
                      x.rules.doubles ? "Doubles" : "Singles",
                    ].map((label) => (
                      <Text
                        key={label}
                        style={[
                          css.label,
                          {
                            fontSize: 10,
                            borderWidth: 1,
                            borderRadius: 4,
                            borderColor: colors.borderStrong,
                            padding: 5,
                          },
                        ]}
                      >
                        {label}
                      </Text>
                    ))}
                  </View>
                </Pressable>
              ))}
            </View>
          );
        })}
      </>
    );
  const owner = c.owner === user,
    joined = c.players.includes(user);
  const startFixture = (index: number) =>
    run(async () =>
      open(
        await api("matches", {
          competition: id,
          fixture: index,
          rules: c.rules,
          origin: "Playing",
          rated: c.rated,
          players: lineup(c.fixtures[index].players),
        }),
      ),
    );
  const knockout = c.fixtures.flatMap((f, index) =>
    f.stage !== "Knockout"
      ? []
      : [
          {
            id: String(index),
            index,
            round: f.round,
            scheduled_at: f.at,
            status:
              f.players.length === 1
                ? "bye"
                : f.winner
                  ? "complete"
                  : f.match
                    ? "live"
                    : "pending",
            winner_side: f.winner ? f.players.indexOf(f.winner) : null,
            sides: f.players.map((entry, side) => ({
              side,
              user_ids: [entry],
            })),
          },
        ],
  );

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
      {c.registrationClosed && (
        <Text style={css.body}>
          Registration has closed. {c.enrolled} players entered.
        </Text>
      )}
      {!c.registrationClosed && !c.fixtures.length && !c.champion && (
        <View style={css.card}>
          <Text style={css.body}>
            {c.rules.doubles
              ? "Doubles · pairs assigned in registration order. "
              : ""}
            {c.players.join(", ") ||
              (c.enrolled ? c.enrolled + " registered" : "Registration")}{" "}
            · Capacity {c.capacity}
          </Text>
          {!joined && (c.enrolled ?? c.players.length) >= c.capacity ? (
            <Text style={css.body}>All places are taken.</Text>
          ) : (
            <Button
              title={joined ? "Withdraw" : "Join"}
              on={() => mutate(joined ? "leave" : "join")}
            />
          )}
          {owner && (
            <>
              <Field
                label="Invite athlete by handle"
                value={target}
                onChangeText={invite}
              />
              {c.invited
                .filter((n) => !c.players.includes(n))
                .map((n) => (
                  <Text key={n} style={css.body}>
                    Invited @{n}
                  </Text>
                ))}
              <Button
                title="Invite"
                on={() =>
                  mutate("invite", { target: target.trim().replace(/^@/, "") })
                }
              />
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
            <View
              key={x.name}
              style={[
                css.row,
                {
                  borderTopWidth: 1,
                  borderColor: colors.border,
                  paddingTop: 10,
                },
              ]}
            >
              <Text style={css.h}>{i + 1}</Text>
              <Text
                style={{ ...font.textBold, color: colors.onSurface, flex: 1 }}
              >
                {x.name}
              </Text>
              <Text style={css.body}>
                {x.wins}W · {x.losses}L
              </Text>
              <Text style={[css.h, { color: sportAccent(c.rules.sport) }]}>
                {x.points} pts
              </Text>
            </View>
          ))}
        </View>
      )}
      {!!knockout.length && (
        <>
          <Choice
            items={["Draw", "Fixtures"]}
            value={draw ? "Draw" : "Fixtures"}
            on={(v) => toggleDraw(v === "Draw")}
          />
          {draw && (
            <KnockoutBracket
              fixtures={knockout}
              accent={sportAccent(c.rules.sport)}
              memberName={(name) => name.split("+").join(" / ")}
              canScore={(f) =>
                owner || lineup(c.fixtures[f.index].players).includes(user)
              }
              onPressFixture={(f) => startFixture(f.index)}
              championIds={c.champion ? [c.champion] : null}
            />
          )}
        </>
      )}
      {owner && !!c.fixtures.length && (!draw || !knockout.length) && (
        <Field
          label="Schedule in UTC · clear for unscheduled"
          placeholder="2027-05-10T16:00:00Z"
          value={date}
          onChangeText={when}
        />
      )}
      {(!draw || !knockout.length) &&
        c.fixtures.map((f, index) => (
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
                    on={() => startFixture(index)}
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
