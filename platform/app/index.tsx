import type { AlertRow, Award } from "../shared/model";
import { Social } from "../ui/social";
import React, { useState, useEffect, useRef } from "react";
import {
  Text,
  View,
  ScrollView,
  Pressable,
  useWindowDimensions,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GuestExplore, practices } from "../ui/guest";
import { Onboarding, Providers } from "../ui/identity";
import { calibrationMatches } from "../shared/onboarding";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet } from "react-native";
import { colors, font, sportAccent, formatRating } from "../ui/theme";
import { AthleteScore, Section, SportCard } from "../ui/dashboard";
import {
  Button,
  Field,
  Choice,
  c,
  css,
  Logo,
  api,
  web,
  type Run,
} from "../ui/core";
import { Setup, Court, Display, scoreline, type Local } from "../ui/play";
import { Cups } from "../ui/competitions";
import { sports, type Sport } from "../shared/scoring";
import { digits } from "../shared/ratings";
import type { Profile, Match } from "../shared/model";
function Access({
  enter,
  run,
}: {
  enter: (guest: boolean) => Promise<void>;
  run: Run;
}) {
  const [signup, toggle] = useState(false),
    [email, mail] = useState(""),
    [password, pass] = useState(""),
    [name, set] = useState(""),
    [handle, tag] = useState("");
  const submit = () =>
    run(async () => {
      await api(signup ? "signup" : "login", {
        email: email.trim(),
        password,
        name,
        _id: handle.trim().replace(/^@/, ""),
      });
      await enter(false);
    });
  return (
    <View
      style={{ gap: 24, width: "100%", maxWidth: 450, alignSelf: "center" }}
    >
      <Logo large />
      <View style={{ gap: 16 }}>
        <Choice
          items={["Sign up", "Log in"]}
          value={signup ? "Sign up" : "Log in"}
          on={(v) => toggle(v === "Sign up")}
        />
        <Field
          label="Email"
          value={email}
          onChangeText={mail}
          keyboardType="email-address"
        />
        <Field
          label="Password"
          placeholder="At least 10 characters"
          value={password}
          onChangeText={pass}
          onSubmitEditing={signup ? undefined : submit}
          secureTextEntry
        />
        {signup && (
          <>
            <Field label="Display name" value={name} onChangeText={set} />
            <Field
              label="Handle"
              placeholder="3–24 letters, digits or underscores"
              value={handle}
              onSubmitEditing={submit}
              onChangeText={tag}
            />
          </>
        )}
        <Button
          active
          title={signup ? "Create account" : "Sign in"}
          on={submit}
        />
      </View>
      <View style={css.row}>
        <View style={{ height: 1, flex: 1, backgroundColor: c.edge }} />
        <Text style={css.label}>OR</Text>
        <View style={{ height: 1, flex: 1, backgroundColor: c.edge }} />
      </View>
      <Providers run={run} complete={() => enter(false)} />
      <Button
        title="Continue as Guest"
        icon="arrow-right"
        on={() => run(() => enter(true))}
      />
      <Text style={css.body}>
        Guests can score matches, revisit practice history and browse public
        events and rankings.
      </Text>
    </View>
  );
}
const tabs = [
  "Home",
  "Competitions",
  "Score Match",
  "Social",
  "Rankings",
] as const;
const labels = ["Sports", "Compete", "Score", "Social", "Rankings"];
const icons = ["trophy", "flame", "tennisball", "people", "podium"] as const;
type Page = (typeof tabs)[number] | "Profile" | "History" | "Match" | "Sport";
export default function App() {
  const { width } = useWindowDimensions(),
    wide = width >= 880;
  const [ready, show] = useState(false),
    [setting, setSetting] = useState(false),
    [setupSport, setSetupSport] = useState<Sport>(),
    [guest, visit] = useState(false),
    [me, profile] = useState<Profile>(),
    [list, history] = useState<Local[]>([]),
    [page, go] = useState<Page>("Home"),
    [sport, choose] = useState<Sport>("Squash"),
    [m, set] = useState<Local>(),
    [error, warn] = useState(""),
    [busy, spin] = useState(false),
    [refreshing, refresh] = useState(false),
    [rankings, rank] = useState<Profile[]>([]),
    [filter, by] = useState<Sport | "Universal">("Universal"),
    [name, edit] = useState("");
  const [inbox, receive] = useState<{ alerts: AlertRow[]; awards: Award[] }>({
    alerts: [],
    awards: [],
  });
  const lock = useRef(false),
    scroll = useRef<ScrollView>(null);
  const token =
    web && typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("watch")
      : null;
  const navigation = useRef(0);
  function clearSession() {
    navigation.current++;
    refresh(false);
    profile(undefined);
    history([]);
    visit(false);
    setSetting(false);
    set(undefined);
    rank([]);
    receive({ alerts: [], awards: [] });
    edit("");
    choose("Squash");
    go("Home");
  }
  const run: Run = async (fn) => {
    if (lock.current) return;
    lock.current = true;
    spin(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn((e as Error).message);
      if ((e as Error).message === "Sign in to continue") clearSession();
    } finally {
      lock.current = false;
      spin(false);
    }
  };
  async function enter(isGuest: boolean, request?: number) {
    const user = isGuest ? undefined : await api<Profile>("me");
    const [drafts, matches, updates] = await Promise.all([
      practices(),
      isGuest ? [] : api<Match[]>("matches"),
      isGuest ? { alerts: [], awards: [] } : api<typeof inbox>("inbox"),
    ]);
    if (request !== undefined && request !== navigation.current) return;
    receive(updates);
    history([...matches, ...drafts]);
    setSetting(!!user && !Object.keys(user.skills).length);
    setSetupSport(undefined);
    if (user && !user.skills[sport])
      choose(sports.find((s) => user.skills[s]) ?? "Squash");
    profile(user);
    edit(user?.name ?? "");
    visit(isGuest);
  }
  useEffect(() => {
    if (token) {
      const refresh = () =>
        api<Local>("watch/" + encodeURIComponent(token))
          .then((data) => {
            set(data);
            show(true);
            warn("");
          })
          .catch(() => {
            set(undefined);
            show(true);
            warn("Spectator link unavailable");
          });
      refresh();
      const id = setInterval(refresh, 1000);
      return () => clearInterval(id);
    }
    enter(false)
      .catch((e) => {
        if (e.message !== "Sign in to continue")
          warn("Offline · guest practice is available");
      })
      .then(() => show(true));
  }, []);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [page, setting, me?._id]);
  const id = me?._id ?? "";
  // Refresh records after a match without replacing an in-progress name edit.
  useEffect(() => {
    if (page !== "Profile" || !id || setting) return;
    let current = true;
    Promise.all([api<Profile>("me"), api<typeof inbox>("inbox")])
      .then(([fresh, updates]) => {
        if (current && fresh._id === id) {
          profile((old) => (old ? { ...fresh, name: old.name } : old));
          receive(updates);
        }
      })
      .catch((e: Error) => {
        if (current) {
          if (e.message === "Sign in to continue") clearSession();
          warn(e.message);
        }
      });
    return () => {
      current = false;
    };
  }, [page, id, setting]);
  function navigate(next: Page) {
    warn("");
    go(next);
    if (next === "Profile") edit(me?.name ?? "");
    const request = ++navigation.current;
    const reload = next === "Home" || next === "History";
    refresh(reload);
    if (reload)
      enter(guest, request)
        .catch((e: Error) => {
          if (navigation.current !== request) return;
          if (e.message === "Sign in to continue") clearSession();
          warn(e.message);
        })
        .finally(() => {
          if (navigation.current === request) refresh(false);
        });
  }
  function open(next: Local) {
    navigation.current++;
    refresh(false);
    set(next);
    go("Match");
  }
  const rankingsFor = (s: Sport | "Universal") =>
    run(async () => {
      rank(
        await api(
          "rankings" +
            (s === "Universal" ? "" : "?sport=" + encodeURIComponent(s)),
        ),
      );
      navigation.current++;
      refresh(false);
      by(s);
      go("Rankings");
    });
  const log = (arr: Match[]) =>
    arr.length ? (
      arr.map((x) => (
        <Pressable
          key={x._id}
          accessibilityRole="button"
          onPress={() => open(x)}
          style={css.line}
        >
          <Text style={css.label}>
            {x.rules.sport} · {x.state}
            {!x.rated && x.state !== "Unranked" ? " · Unranked" : ""}
          </Text>
          <Text style={css.h}>{x.players.join("  /  ")}</Text>
          <Text style={css.body}>
            {new Date(x.created).toLocaleDateString()} {scoreline(x)} ›
          </Text>
        </Pressable>
      ))
    ) : (
      <Text style={css.body}>No matches yet. Start with Score Match.</Text>
    );
  const skill = me?.skills[sport];
  const nav = (
    <View
      style={
        wide
          ? {
              width: 212,
              padding: 20,
              gap: 12,
              borderRightWidth: 1,
              borderColor: c.edge,
              backgroundColor: c.panel,
            }
          : {
              flexDirection: "row",
              borderTopWidth: 1,
              borderColor: c.edge,
              paddingTop: 6,
              paddingBottom: 8,
              backgroundColor: c.panel,
            }
      }
    >
      {wide && (
        <View style={{ marginVertical: 20 }}>
          <Logo />
        </View>
      )}
      {tabs.map((x, i) => {
        const active =
          page === x ||
          (x === "Home" && page === "Sport") ||
          (x === "Score Match" && page === "Match");
        const tint = active || i === 2 ? c.cyan : "#9AA6D9";
        const icon = icons[i];
        return (
          <Pressable
            key={x}
            accessibilityLabel={x}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() =>
              x === "Rankings" && me ? rankingsFor("Universal") : navigate(x)
            }
            style={({ pressed }) => [
              wide
                ? {
                    flexDirection: "row",
                    paddingHorizontal: 10,
                    borderRadius: 8,
                    backgroundColor: active
                      ? colors.surfaceTertiary
                      : "transparent",
                    gap: 12,
                  }
                : { flex: 1, justifyContent: "flex-end", gap: 5 },
              {
                minHeight: 52,
                alignItems: "center",
                opacity: pressed ? 0.65 : 1,
              },
            ]}
          >
            {i === 2 ? (
              <View
                style={{
                  width: wide ? 34 : 44,
                  height: wide ? 34 : 44,
                  borderRadius: 22,
                  backgroundColor: c.purple,
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: wide ? 0 : -16,
                  elevation: 5,
                }}
              >
                <Ionicons name="tennisball" size={22} color="white" />
              </View>
            ) : (
              <Ionicons
                name={
                  active
                    ? icon
                    : ((icon + "-outline") as React.ComponentProps<
                        typeof Ionicons
                      >["name"])
                }
                color={tint}
                size={22}
              />
            )}
            <Text
              style={{
                ...font.textBold,
                color: tint,
                fontSize: wide ? 12 : width < 360 ? 9 : 10,
                letterSpacing: width < 360 ? 0.25 : 1,
                textTransform: "uppercase",
              }}
            >
              {labels[i]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
  if (!ready)
    return (
      <LinearGradient
        colors={["#04081C", "#0A1A4D", "#0A0E27"]}
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
        }}
      >
        <Text
          style={{
            ...font.display,
            fontSize: Math.min(76, width * 0.18),
            letterSpacing: 5,
            color: "white",
            textShadowColor: "#2e6bffaa",
            textShadowRadius: 24,
            textShadowOffset: { width: 0, height: 0 },
          }}
        >
          ATHLERA
        </Text>
        <View style={{ height: 4, width: 92, backgroundColor: "#4c8dff" }} />
        <Text
          style={{
            ...font.textMedium,
            letterSpacing: Math.min(8, width * 0.013),
            color: "#aec1f0",
            fontSize: 13,
          }}
        >
          ERA OF THE ATHLETE
        </Text>
      </LinearGradient>
    );
  const signed = !!me || guest;
  return (
    <SafeAreaView
      style={[css.fill, { flexDirection: wide ? "row" : "column" }]}
    >
      {wide && signed && !setting && nav}
      <View style={css.fill}>
        {signed && !setting && (
          <>
            <LinearGradient
              colors={["#0A1A4D", "#0A0E27", "#070A1C"]}
              locations={[0, 0.5, 1]}
              style={StyleSheet.absoluteFill}
            />
            <LinearGradient
              colors={[colors.brand + "22", "transparent"]}
              start={{ x: 0.9, y: 0 }}
              end={{ x: 0.2, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
          </>
        )}
        {!!error && (
          <Pressable
            onPress={() => warn("")}
            style={{ backgroundColor: "#752d46", padding: 14 }}
          >
            <Text accessibilityRole="alert" style={css.btnText}>
              {error}
            </Text>
          </Pressable>
        )}
        {(busy || refreshing) && (
          <ActivityIndicator
            color={c.cyan}
            style={{ position: "absolute", right: 8, top: 8, zIndex: 4 }}
          />
        )}
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            padding: wide ? 32 : 16,
            gap: 18,
            width: "100%",
            maxWidth: page === "Home" ? 1100 : 780,
            alignSelf: "center",
            flexGrow: 1,
            justifyContent: signed ? "flex-start" : "center",
          }}
        >
          {token ? (
            <>
              <Logo />
              {m && <Display m={m} />}
            </>
          ) : !signed ? (
            <Access enter={enter} run={run} />
          ) : setting && me ? (
            <>
              <Onboarding
                me={me}
                run={run}
                initial={setupSport}
                complete={async (s) => {
                  await enter(false);
                  choose(s);
                  go("Home");
                }}
              />
              {Object.keys(me.skills).length ? (
                <Button title="Cancel" on={() => setSetting(false)} />
              ) : (
                <Button
                  title="Sign out"
                  on={() =>
                    run(async () => {
                      await api("logout", {});
                      clearSession();
                    })
                  }
                />
              )}
            </>
          ) : (
            <>
              <View style={[css.row, { flexWrap: "nowrap" }]}>
                <View style={{ flex: 1 }}>
                  {page === "Home" && (
                    <Text style={[css.label, { fontSize: 10, color: c.cyan }]}>
                      {me ? "WELCOME BACK" : "GUEST MODE"}
                    </Text>
                  )}
                  <Text
                    numberOfLines={1}
                    style={
                      page === "Home"
                        ? { ...font.display, fontSize: 28, color: c.ink }
                        : [
                            css.title,
                            page === "Sport" && { color: sportAccent(sport) },
                          ]
                    }
                  >
                    {page === "Home"
                      ? me?.name || "Athlete"
                      : page === "Sport"
                        ? sport
                        : page}
                  </Text>
                </View>
                {["Match", "Sport", "Profile", "History"].includes(page) && (
                  <Button
                    title="Back"
                    icon="arrow-left"
                    on={() => navigate(page === "Match" ? "History" : "Home")}
                  />
                )}
                {page !== "Profile" && (
                  <Pressable
                    accessibilityLabel="Profile"
                    accessibilityRole="button"
                    onPress={() => navigate("Profile")}
                    style={{ padding: 8 }}
                  >
                    <Ionicons
                      name="person-circle-outline"
                      size={28}
                      color={c.ink}
                    />
                  </Pressable>
                )}
                {page === "Home" && (
                  <Pressable
                    accessibilityLabel="History"
                    accessibilityRole="button"
                    onPress={() => navigate("History")}
                    style={{ padding: 10 }}
                  >
                    <Ionicons name="time-outline" size={24} color={c.ink} />
                  </Pressable>
                )}
              </View>
              {page === "Home" && (
                <View
                  style={{
                    flexDirection: wide ? "row" : "column",
                    gap: wide ? 24 : 16,
                  }}
                >
                  <View style={{ flex: wide ? 1 : undefined, gap: 14 }}>
                    {me ? (
                      <AthleteScore me={me} list={list} awards={inbox.awards} />
                    ) : (
                      <View
                        style={[
                          css.card,
                          { borderLeftWidth: 4, borderLeftColor: c.purple },
                        ]}
                      >
                        <Text style={css.h}>Guest practice</Text>
                        <Text style={css.body}>
                          Score a match on this device, or sign in to start your
                          rating.
                        </Text>
                        <Button
                          title="Score Match"
                          active
                          on={() => navigate("Score Match")}
                        />
                        <Button
                          title="Practice history"
                          on={() => navigate("History")}
                        />
                        <Button
                          title="Browse events"
                          on={() => navigate("Competitions")}
                        />
                      </View>
                    )}
                    {inbox.alerts.some((a) => !a.read) && (
                      <Text style={css.h}>Notifications</Text>
                    )}
                    {inbox.alerts
                      .filter((a) => !a.read)
                      .slice(0, 5)
                      .map((a) => (
                        <Button
                          key={a._id}
                          icon="bell"
                          title={a.title}
                          on={() =>
                            run(async () => {
                              await api("inbox/" + a._id, {});
                              receive({
                                ...inbox,
                                alerts: inbox.alerts.filter(
                                  (x) => x._id !== a._id,
                                ),
                              });
                              if (a.setup) {
                                choose(a.setup);
                                navigate("Score Match");
                              } else open(await api("matches/" + a.match));
                            })
                          }
                        />
                      ))}

                    {wide && (
                      <>
                        <Section title="Recent matches" />
                        {log(list.slice(0, 4))}
                      </>
                    )}
                  </View>
                  <View style={{ flex: wide ? 1.12 : undefined }}>
                    <Section title="My sports" />
                    {sports.map((s) => (
                      <SportCard
                        key={s}
                        sport={s}
                        me={me}
                        on={() => {
                          choose(s);
                          navigate("Sport");
                        }}
                      />
                    ))}
                    {!wide && (
                      <View style={{ gap: 8, marginTop: 12 }}>
                        <Section title="Recent matches" />
                        {log(list.slice(0, 4))}
                      </View>
                    )}
                  </View>
                </View>
              )}
              {page === "Sport" && (
                <>
                  <View
                    style={[
                      css.card,
                      {
                        borderLeftWidth: 4,
                        borderLeftColor: sportAccent(sport),
                      },
                    ]}
                  >
                    <Text style={css.label}>Current rating</Text>
                    {me && !skill && (
                      <Button
                        title="Set starting rating"
                        on={() => {
                          setSetupSport(sport);
                          setSetting(true);
                        }}
                      />
                    )}
                    {skill ? (
                      <>
                        <Text style={css.number}>
                          {formatRating(skill.value, digits(sport))}
                        </Text>
                        <Text style={css.body}>
                          Peak {formatRating(skill.peak, digits(sport))} ·{" "}
                          {skill.wins} wins · {skill.run} win streak
                        </Text>
                      </>
                    ) : (
                      <Text style={css.body}>
                        {me
                          ? "Your first rated match starts your provisional rating."
                          : "Sign in to start your provisional rating."}
                      </Text>
                    )}
                  </View>
                  <Button
                    active
                    title="Score Match"
                    on={() => navigate("Score Match")}
                  />
                  {me && (
                    <Button title="Leaderboard" on={() => rankingsFor(sport)} />
                  )}
                  {log(list.filter((x) => x.rules.sport === sport))}
                </>
              )}
              {page === "Score Match" && (
                <Setup user={id} sport={sport} run={run} open={open} />
              )}
              {page === "Match" && m && (
                <Court
                  key={m._id}
                  match={m}
                  user={m._id.startsWith("guest") ? "" : id}
                  set={(next) =>
                    set((old) =>
                      old &&
                      old._id === next._id &&
                      old.revision <= next.revision
                        ? next
                        : old,
                    )
                  }
                  run={run}
                />
              )}
              {page === "Social" && me && <Social user={id} run={run} />}
              {page === "History" && refreshing && (
                <Text style={css.body}>Updating match history…</Text>
              )}
              {page === "History" && !refreshing && (
                <>
                  <Button title="Refresh" on={() => run(() => enter(guest))} />
                  <Text style={css.h}>Played & invited</Text>
                  {log(
                    list.filter((x) =>
                      x.origin !== "Refereeing" &&
                      x.scorer === id &&
                      x.owner !== id
                        ? false
                        : x.origin !== "Refereeing",
                    ),
                  )}
                  <Text style={css.h}>Matches scored</Text>
                  {log(
                    list.filter(
                      (x) =>
                        x.origin === "Refereeing" ||
                        (x.scorer === id && x.owner !== id),
                    ),
                  )}
                </>
              )}
              {page === "Rankings" && me && (
                <>
                  <Choice
                    items={["Universal", ...sports] as const}
                    value={filter}
                    on={rankingsFor}
                  />
                  {!rankings.length && (
                    <Text style={css.body}>
                      Rankings appear after {calibrationMatches} verified rated
                      matches in a sport.
                    </Text>
                  )}
                  {rankings.map((p, i) => {
                    const val = (x: Profile) =>
                      filter === "Universal" ? x.uas : x.skills[filter]!.value;
                    return (
                      <View
                        key={p._id}
                        style={[
                          css.card,
                          css.row,
                          { borderColor: p._id === id ? c.purple : c.edge },
                        ]}
                      >
                        <Text
                          style={[css.h, { width: 34, textAlign: "center" }]}
                        >
                          {rankings.findIndex((x) => val(x) === val(p)) + 1}
                        </Text>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={{
                              ...font.textBold,
                              color: c.ink,
                              fontSize: 15,
                            }}
                          >
                            {p.name}
                          </Text>
                          <Text style={css.body}>@{p._id}</Text>
                        </View>
                        <Text
                          style={[
                            css.h,
                            {
                              fontSize: 26,
                              color:
                                filter === "Universal"
                                  ? c.ink
                                  : sportAccent(filter),
                            },
                          ]}
                        >
                          {formatRating(
                            val(p),
                            filter === "Universal" ? 0 : digits(filter),
                          )}
                        </Text>
                      </View>
                    );
                  })}
                </>
              )}
              {page === "Competitions" && me && (
                <Cups open={open} run={run} user={id} />
              )}
              {guest &&
                ["Profile", "Social", "Competitions", "Rankings"].includes(
                  page,
                ) && (
                  <GuestExplore
                    key={page}
                    page={page}
                    login={() => {
                      visit(false);
                      history([]);
                      set(undefined);
                      go("Home");
                    }}
                  />
                )}
              {page === "Profile" && me && (
                <>
                  {me && (
                    <>
                      <View style={{ alignItems: "center", gap: 4 }}>
                        <View
                          style={{
                            width: 84,
                            height: 84,
                            borderRadius: 42,
                            borderWidth: 2,
                            borderColor: c.purple,
                            backgroundColor: colors.surfaceTertiary,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Text style={[css.h, { fontSize: 40 }]}>
                            {me.name.slice(0, 1).toUpperCase()}
                          </Text>
                        </View>
                        <Text style={[css.h, { fontSize: 30 }]}>{me.name}</Text>
                        <Text style={css.body}>@{id}</Text>
                      </View>
                      <View
                        style={[
                          css.card,
                          { borderLeftWidth: 4, borderLeftColor: c.purple },
                        ]}
                      >
                        <Text style={css.label}>Universal athlete score</Text>
                        <Text style={css.number}>
                          {me.uas}
                          <Text style={css.body}> / 1000</Text>
                        </Text>
                      </View>
                      <Field
                        label="Display name"
                        value={name}
                        maxLength={48}
                        onChangeText={edit}
                      />
                      <Button
                        title="Save profile"
                        on={() =>
                          run(async () => {
                            if (!name.trim())
                              throw Error("Enter your display name.");
                            await api("me", { name });
                            await enter(false);
                          })
                        }
                      />
                      <Section title="Achievements" />
                      {!inbox.awards.length && (
                        <Text style={css.body}>
                          Your first verified win earns a badge. Only rated
                          matches count.
                        </Text>
                      )}
                      {inbox.awards.map((x) => (
                        <View key={x.title + x.sport} style={css.line}>
                          <Text style={css.label}>{x.title}</Text>
                          <Text style={css.body}>
                            {x.sport} · {new Date(x.date).toLocaleDateString()}
                          </Text>
                        </View>
                      ))}
                      {sports.some((s) => !me.skills[s]) && (
                        <Button
                          title="Add sport"
                          on={() => {
                            setSetupSport(undefined);
                            setSetting(true);
                          }}
                        />
                      )}
                      {me.claims?.map((x) => (
                        <Text key={x.sport} style={css.body}>
                          {x.sport} · {x.provider} {x.rating} · {x.status}
                        </Text>
                      ))}
                      <Section title="Personal records" />
                      {sports.map((s) => {
                        const x = me.skills[s];
                        return (
                          x && (
                            <Text key={s} style={css.body}>
                              {s} · Peak {x.peak} · {x.wins} wins · Best run{" "}
                              {x.best} · {Math.round(me.percentiles[s]! * 100)}%{" "}
                              {x.count < calibrationMatches
                                ? "provisional"
                                : ""}
                            </Text>
                          )
                        );
                      })}
                    </>
                  )}
                  <Button
                    title="Sign out"
                    on={() =>
                      run(async () => {
                        if (me) await api("logout", {});
                        clearSession();
                      })
                    }
                  />
                </>
              )}
            </>
          )}
        </ScrollView>
      </View>
      {!wide && signed && !setting && nav}
    </SafeAreaView>
  );
}
