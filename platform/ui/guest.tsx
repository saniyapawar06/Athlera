import React, { useEffect, useState } from "react";
import { View, Text } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { sports, type Sport } from "../shared/scoring";
import type { Local } from "./play";
import { api, Button, Choice, css } from "./core";
const memory = new Map<string, Local>();
export async function savePractice(match: Local) {
  memory.set(match._id, match);
  try {
    await AsyncStorage.setItem(
      match._id === "guest" ? "practice" : match._id,
      JSON.stringify(match),
    );
  } catch {
    /* Private browsing may allow memory only. */
  }
}
export async function practices() {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter(
      (k) => k === "practice" || k.startsWith("guest:"),
    );
    for (const [, value] of await AsyncStorage.multiGet(keys)) {
      try {
        const m = value && JSON.parse(value);
        if (
          m?.rules &&
          m?.board &&
          Array.isArray(m.players) &&
          !memory.has(m._id)
        )
          memory.set(m._id, m);
      } catch {
        /* An unreadable draft must not block sign-in. */
      }
    }
  } catch {
    /* Memory-only session */
  }
  return [...memory.values()].sort((a, b) =>
    b.created.localeCompare(a.created),
  );
}
type Event = {
  title: string;
  venue: string;
  city: string;
  format: string;
  rules: { sport: Sport };
};
export function GuestExplore({
  page,
  login,
}: {
  page: string;
  login: () => void;
}) {
  const [events, list] = useState<Event[]>([]),
    [board, rank] = useState<{ handle: string; value: number }[]>([]),
    [sport, choose] = useState<string>("Universal"),
    [status, show] = useState(""),
    [retry, refresh] = useState(0);
  useEffect(() => {
    let current = true;
    if (page !== "Competitions" && page !== "Rankings") return;
    show("Loading…");
    const request =
      page === "Rankings"
        ? api<typeof board>(
            "public/rankings" +
              (sport === "Universal"
                ? ""
                : "?sport=" + encodeURIComponent(sport)),
          ).then((x) => {
            if (current) rank(x);
          })
        : api<Event[]>("public/events").then((x) => {
            if (current) list(x);
          });
    request
      .then(() => {
        if (current) show("");
      })
      .catch(() => {
        if (current)
          show("Unable to connect. Guest practice still works offline.");
      });
    return () => {
      current = false;
    };
  }, [page, sport, retry]);
  return (
    <>
      {page === "Rankings" && (
        <Choice items={["Universal", ...sports]} value={sport} on={choose} />
      )}
      {!!status && <Text style={css.body}>{status}</Text>}
      {status.startsWith("Unable") && (
        <Button title="Retry" on={() => refresh(retry + 1)} />
      )}
      {page === "Competitions" && !status && (
        <>
          <Text style={css.h}>Public events</Text>
          {!events.length && (
            <Text style={css.body}>No public events yet.</Text>
          )}
          {events.map((x, i) => (
            <View key={i} style={css.card}>
              <Text style={css.label}>
                {x.rules.sport} · {x.format}
              </Text>
              <Text style={css.h}>{x.title}</Text>
              <Text style={css.body}>
                {x.venue}, {x.city}
              </Text>
            </View>
          ))}
        </>
      )}
      {page === "Rankings" && !status && (
        <>
          {!board.length && (
            <Text style={css.body}>
              No established ratings yet. Players appear after three verified
              rated matches.
            </Text>
          )}
          {board.map((x) => (
            <Text style={css.h} key={x.handle}>
              {board.findIndex((p) => p.value === x.value) + 1} @{x.handle}{" "}
              {x.value}
            </Text>
          ))}
        </>
      )}
      <View style={css.card}>
        <Text style={css.h}>
          {page === "Social"
            ? "Play with other athletes"
            : page === "Competitions"
              ? "Join or organise an event"
              : "Build your athlete profile"}
        </Text>
        <Text style={css.body}>
          {page === "Social"
            ? "Community posts and private messages are available to approved adult accounts during testing."
            : "Sign in to compete, verify results and track your rating. Your practice history stays on this device."}
        </Text>
        <Button active title="Log in to unlock" on={login} />
      </View>
    </>
  );
}
