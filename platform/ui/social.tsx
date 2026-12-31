import { colors, sportAccent } from "./theme";
import { Section } from "./dashboard";
import React, { useState, useEffect } from "react";
import { View, Text } from "react-native";
import { api, Button, Field, Choice, css, type Run } from "./core";
import type { Community, Note } from "../shared/community";
import { sports, type Sport } from "../shared/scoring";
export function Social({ user, run }: { user: string; run: Run }) {
  const [data, put] = useState<Community>(),
    [sport, set] = useState<Sport>("Squash"),
    [city, area] = useState(""),
    [body, write] = useState(""),
    [thread, chat] = useState(""),
    [notes, read] = useState<Note[]>([]),
    [compose, toggle] = useState(false),
    [comment, reply] = useState(""),
    [filter, find] = useState(""),
    [reason, report] = useState("");
  const [restricted, restrict] = useState(false);
  const reload = async () => {
    try {
      put(await api("social"));
      restrict(false);
    } catch (error) {
      if (error instanceof Error && error.message.includes("approved adult")) {
        put(undefined);
        restrict(true);
        return;
      }
      throw error;
    }
  };
  useEffect(() => {
    run(reload);
  }, []);
  useEffect(() => {
    if (!thread) return;
    let open = true;
    const update = () =>
      api<Note[]>("social/thread/" + thread)
        .then((x) => {
          if (open) read(x);
        })
        .catch(() => {
          if (open) {
            read([]);
            chat("");
          }
        });
    update();
    const t = setInterval(update, 2000);
    return () => {
      open = false;
      clearInterval(t);
    };
  }, [thread]);
  function act(op: string, extra = {}) {
    run(async () => {
      await api("social", { op, ...extra });
      write("");
      reply("");
      toggle(false);
      report("");
      await reload();
    });
  }
  if (restricted)
    return (
      <View style={css.card}>
        <Text style={css.h}>Community access</Text>
        <Text style={css.body}>
          During testing, only approved adult accounts can post games or message
          players. You can still score matches, enter competitions and view
          rankings.
        </Text>
        <Button title="Check access again" on={() => run(reload)} />
      </View>
    );
  if (!data) return <Button title="Reload community" on={() => run(reload)} />;
  if (thread)
    return (
      <View style={css.card}>
        <Button
          title="Back to requests"
          on={() => {
            chat("");
            read([]);
            write("");
          }}
        />
        {notes.map((n, i) => (
          <View
            key={i}
            style={[
              css.line,
              {
                maxWidth: "88%",
                alignSelf: n.author === user ? "flex-end" : "flex-start",
                backgroundColor:
                  n.author === user ? colors.surfaceTertiary : colors.surface,
              },
            ]}
          >
            <Text style={css.label}>
              {n.author} · {new Date(n.at).toLocaleTimeString()}
            </Text>
            <Text style={css.body}>{n.body}</Text>
          </View>
        ))}
        <Field label="Private message" value={body} onChangeText={write} />
        <Button
          title="Send"
          active
          on={() =>
            run(async () => {
              await api("social/thread/" + thread, { body });
              write("");
              read(await api("social/thread/" + thread));
            })
          }
        />
      </View>
    );
  return (
    <>
      <View style={css.row}>
        <Button
          title="Looking to Play"
          active
          on={() => {
            toggle(!compose);
            write("");
            reply("");
          }}
        />
        <Button title="Refresh" on={() => run(reload)} />
      </View>
      {compose && (
        <View style={css.card}>
          <Choice items={sports} value={sport} on={set} />
          <Field label="City" value={city} onChangeText={area} />
          <Field
            label="Time, format and skill preference"
            value={body}
            onChangeText={write}
          />
          <Button
            title="Post for 24 hours"
            on={() =>
              act("post", { city, sport, body, expires: Date.now() + 86400000 })
            }
          />
        </View>
      )}
      <Section title="Play requests" />
      {!data.requests.length && (
        <Text style={css.body}>
          Respond to an open invitation to arrange a game.
        </Text>
      )}
      {data.requests.map((x) => {
        const incoming = x.to === user,
          target = incoming ? x.from : x.to;
        return (
          <View key={x._id} style={css.card}>
            <Text style={css.h}>
              @{target} · {x.status}
            </Text>
            {x.status === "Waiting" &&
              (incoming ? (
                <View style={css.row}>
                  <Button
                    title="Accept"
                    on={() => act("accept", { id: x._id })}
                  />
                  <Button
                    title="Decline"
                    on={() => act("decline", { id: x._id })}
                  />
                </View>
              ) : (
                <Button
                  title="Cancel"
                  on={() => act("cancel", { id: x._id })}
                />
              ))}
            {x.status === "Accepted" && (
              <Button
                title="Message"
                on={() => {
                  write("");
                  chat(x._id);
                }}
              />
            )}
            <Button title="Block" on={() => act("block", { target })} />
          </View>
        );
      })}
      <Section title="Open games" />
      <Field label="Filter by city" value={filter} onChangeText={find} />
      {data.posts
        .filter((p) => p.city.toLowerCase().includes(filter.toLowerCase()))
        .map((p) => {
          const id = p._id,
            target = p.author,
            liked = p.likes.includes(user),
            follow = data.following.includes(target);
          return (
            <View
              key={id}
              style={[
                css.card,
                { borderLeftColor: sportAccent(p.sport), borderLeftWidth: 4 },
              ]}
            >
              <Text style={css.label}>
                {p.sport} · {p.city}
              </Text>
              <Text style={css.h}>@{target}</Text>
              <Text style={css.body}>{p.text}</Text>
              <View style={css.row}>
                {user === target ? (
                  <Button title="Close" on={() => act("close", { id })} />
                ) : (
                  <>
                    {!data.requests.some((x) => x.post === id) && (
                      <Button
                        active
                        title="I’m interested"
                        on={() => act("ask", { id })}
                      />
                    )}
                    <Button
                      title={follow ? "Unfollow" : "Follow"}
                      on={() => act(follow ? "unfollow" : "follow", { target })}
                    />
                    <Button title="Block" on={() => act("block", { target })} />
                    <Button title="Report" on={() => report(target)} />
                  </>
                )}
                <Button
                  title={(liked ? "Unlike" : "Like") + " · " + p.likes.length}
                  on={() => act(liked ? "unlike" : "like", { id })}
                />
                <Button
                  title="Comment"
                  on={() => {
                    toggle(false);
                    reply(id);
                    write("");
                  }}
                />
              </View>
              {data.comments
                .filter((n) => n.thread === id)
                .map((n, i) => (
                  <Text key={i} style={css.body}>
                    {n.author} · {n.body}
                  </Text>
                ))}
              {comment === id && (
                <>
                  <Field label="Comment" value={body} onChangeText={write} />
                  <Button
                    title="Publish comment"
                    on={() => act("comment", { body, id })}
                  />
                </>
              )}
              {reason === target && (
                <>
                  <Field
                    label="Report reason"
                    value={body}
                    onChangeText={write}
                  />
                  <Button
                    title="Send report"
                    on={() => act("report", { target, body })}
                  />
                </>
              )}
            </View>
          );
        })}
      {data.blocked.map((target) => (
        <Button
          key={target}
          title={"Unblock " + target}
          on={() => act("unblock", { target })}
        />
      ))}
    </>
  );
}
