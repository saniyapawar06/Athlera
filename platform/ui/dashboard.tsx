import { calibrationMatches } from "../shared/onboarding";
import React from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  colors,
  font,
  spacing,
  radius,
  sportAccent,
  formatRating,
} from "./theme";
import { digits } from "../shared/ratings";
import { sports, type Sport, side } from "../shared/scoring";
import type { Profile, Match, Award } from "../shared/model";

export function Section({ title }: { title: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title.toUpperCase()}</Text>
      <View style={styles.sectionLine} />
    </View>
  );
}
export function AthleteScore({
  me,
  list,
  awards,
}: {
  me: Profile;
  list: Match[];
  awards: Award[];
}) {
  const skills = Object.values(me.skills);
  const established = sports.filter(
    (s) => (me.skills[s]?.count ?? 0) >= calibrationMatches,
  );
  const count = skills.reduce((n, x) => n + x.count, 0);
  const top = established.length
    ? Math.round(
        100 * Math.max(...established.map((s) => me.percentiles[s]!)),
      ) + "%"
    : "—";
  const form = list
    .filter((m) => m.state === "Verified" && m.players.includes(me._id))
    .slice(0, 5)
    .map((m) =>
      side(m.rules, m.players.indexOf(me._id)) === m.board.winner ? "W" : "L",
    );
  const next = sports
    .filter((s) => me.skills[s] && me.skills[s]!.count < calibrationMatches)
    .sort((a, b) => me.skills[b]!.count - me.skills[a]!.count)[0];
  const stats = [
    {
      icon: "flame",
      label: "STREAK",
      value: Math.max(0, ...skills.map((x) => x.run)),
      color: "#FF6B4A",
    },
    {
      icon: "trophy",
      label: "WINS",
      value: skills.reduce((n, x) => n + x.wins, 0),
      color: colors.brandSecondary,
    },
    {
      icon: "ribbon",
      label: "LONGEST",
      value: Math.max(0, ...skills.map((x) => x.best)),
      color: colors.sportSquash,
    },
  ] as const;
  return (
    <View>
      <View style={styles.uasCard}>
        <Text style={styles.uasLabel}>UNIVERSAL ATHLETE SCORE</Text>
        <View style={styles.uasRow}>
          <Text style={styles.uasNumber}>{me.uas}</Text>
          <Text style={styles.uasOutOf}>/ 1000</Text>
        </View>
        <View style={styles.uasMeta}>
          {[
            ["SPORTS", skills.length],
            ["MATCHES", count],
            ["TOP PCTL", top],
          ].map(([label, value], i) => (
            <React.Fragment key={label}>
              {i > 0 && <View style={styles.uasStatDivider} />}
              <View style={styles.uasStat}>
                <Text style={styles.uasStatValue}>{value}</Text>
                <Text style={styles.uasStatLabel}>{label}</Text>
              </View>
            </React.Fragment>
          ))}
        </View>
      </View>
      <View style={styles.gamRow}>
        {stats.map((x) => (
          <View key={x.label} style={styles.gamStat}>
            <View style={styles.gamStatHead}>
              <Ionicons name={x.icon} size={15} color={x.color} />
              <Text style={styles.gamStatValue}>{x.value}</Text>
            </View>
            <Text style={styles.gamStatLabel}>{x.label}</Text>
          </View>
        ))}
      </View>
      {!!form.length && (
        <View style={styles.formRow}>
          <Text style={styles.formLabel}>RECENT FORM</Text>
          <View style={styles.formPills}>
            {form.map((x, i) => (
              <View
                key={i}
                style={[
                  styles.formPill,
                  {
                    backgroundColor: x === "W" ? colors.success : colors.error,
                  },
                ]}
              >
                <Text style={styles.formPillText}>{x}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
      {!!awards.length && (
        <View style={styles.badgeStrip}>
          {awards.slice(0, 3).map((x) => (
            <View key={x.sport + x.title} style={styles.badgeChip}>
              <Ionicons name="ribbon" size={14} color={colors.brandSecondary} />
              <Text style={styles.badgeChipText}>{x.title.toUpperCase()}</Text>
            </View>
          ))}
        </View>
      )}
      {next && (
        <View style={styles.milestoneCard}>
          <View style={styles.milestoneHead}>
            <View style={styles.milestoneHeadLeft}>
              <Ionicons name="flag" color={sportAccent(next)} size={14} />
              <Text style={[styles.milestoneTitle, { flexShrink: 1 }]}>
                {next.toUpperCase()} RATING
              </Text>
            </View>
            <Text style={styles.milestoneSport}>
              {me.skills[next]!.count} / {calibrationMatches} VERIFIED
            </Text>
          </View>
          <View
            style={{
              height: 5,
              backgroundColor: colors.border,
              borderRadius: 5,
            }}
          >
            <View
              style={{
                width: ((100 * me.skills[next]!.count) / calibrationMatches +
                  "%") as `${number}%`,
                height: 5,
                borderRadius: 5,
                backgroundColor: sportAccent(next),
              }}
            />
          </View>
        </View>
      )}
    </View>
  );
}
export function SportCard({
  sport,
  me,
  on,
}: {
  sport: Sport;
  me?: Profile;
  on: () => void;
}) {
  const skill = me?.skills[sport],
    accent = sportAccent(sport);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={"Open " + sport}
      onPress={on}
      style={({ pressed }) => [
        styles.sportCard,
        { borderLeftColor: accent, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <View style={{ flex: 1 }}>
        <Text style={[styles.sportCardName, { color: accent }]}>
          {sport.toUpperCase()}
        </Text>
        <View style={styles.sportCardBadgeRow}>
          {skill && skill.count < calibrationMatches ? (
            <View style={styles.provisionalBadge}>
              <Text style={styles.provisionalBadgeText}>PROVISIONAL</Text>
            </View>
          ) : (
            <View style={styles.startBadge}>
              <Text style={styles.startBadgeText}>
                {skill ? "ESTABLISHED" : "NOT STARTED"}
              </Text>
            </View>
          )}
        </View>
        <Text style={styles.sportCardMeta}>
          {skill
            ? "Peak " +
              formatRating(skill.peak, digits(sport)) +
              " · " +
              skill.count +
              (skill.count === 1 ? " match" : " matches")
            : me
              ? "Play a match to start your rating"
              : "Play an unranked match"}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end", justifyContent: "center" }}>
        {skill ? (
          <>
            <Text style={styles.sportCardRating}>
              {formatRating(skill.value, digits(sport))}
            </Text>
            <Text style={styles.sportCardPctl}>
              {skill.count < calibrationMatches
                ? skill.count + " / " + calibrationMatches
                : Math.round(me!.percentiles[sport]! * 100) + "% PCTL"}
            </Text>
          </>
        ) : (
          <Text style={styles.startCta}>
            {me ? "START RATING" : "PRACTICE"} →
          </Text>
        )}
      </View>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  uasCard: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
    borderLeftWidth: 4,
    borderLeftColor: colors.brand,
    gap: spacing.sm,
  },
  uasLabel: {
    ...font.textBold,
    letterSpacing: 3,
    fontSize: 10,
    color: colors.onSurfaceSecondary,
  },
  uasRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  uasNumber: {
    ...font.display,
    fontFamily: "BarlowCondensed",
    fontSize: 72,
    color: colors.onSurface,
    lineHeight: 72,
  },
  uasOutOf: { ...font.text, color: "#99A5D5", fontSize: 16 },
  uasMeta: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  uasStat: { flex: 1 },
  uasStatValue: {
    ...font.display,
    fontFamily: "BarlowCondensed",
    fontSize: 24,
    color: colors.onSurface,
  },
  uasStatLabel: {
    ...font.textBold,
    letterSpacing: 1,
    fontSize: 9,
    color: "#99A5D5",
  },
  uasStatDivider: { width: 1, height: 32, backgroundColor: colors.border },
  gamRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  gamStat: {
    flex: 1,
    alignItems: "center",
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
    gap: 4,
  },
  gamStatHead: { flexDirection: "row", alignItems: "center", gap: 4 },
  gamStatValue: {
    ...font.display,
    fontFamily: "BarlowCondensed",
    fontSize: 22,
    color: colors.onSurface,
  },
  gamStatLabel: {
    ...font.textBold,
    letterSpacing: 1,
    fontSize: 8,
    color: "#99A5D5",
  },
  formRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  formLabel: {
    ...font.textBold,
    letterSpacing: 1,
    fontSize: 9,
    color: colors.onSurfaceSecondary,
  },
  formPills: { flexDirection: "row", gap: 4 },
  formPill: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  formPillText: { ...font.textBold, fontSize: 11, color: "#0B0D12" },
  badgeStrip: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: spacing.sm,
  },
  badgeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    backgroundColor: colors.surfaceTertiary,
  },
  badgeChipText: {
    ...font.textBold,
    letterSpacing: 1,
    fontSize: 9,
    color: colors.brandSecondary,
  },
  milestoneCard: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
    gap: spacing.sm,
  },
  milestoneHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  milestoneHeadLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  milestoneTitle: {
    ...font.textBold,
    letterSpacing: 1,
    fontSize: 11,
    color: colors.onSurface,
  },
  milestoneSport: {
    ...font.textBold,
    letterSpacing: 1,
    fontSize: 9,
    color: "#99A5D5",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    ...font.textBold,
    letterSpacing: 3,
    fontSize: 11,
    color: colors.onSurfaceSecondary,
  },
  sectionLine: { flex: 1, height: 1, backgroundColor: colors.border },
  sportCard: {
    marginBottom: spacing.sm,
    flexDirection: "row",
    padding: spacing.md,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
  },
  sportCardName: {
    ...font.display,
    fontFamily: "BarlowCondensed",
    fontSize: 20,
    letterSpacing: 2,
  },
  sportCardBadgeRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 6,
    flexWrap: "wrap",
  },
  provisionalBadge: {
    borderWidth: 1,
    borderColor: colors.warning,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  provisionalBadgeText: {
    ...font.textBold,
    letterSpacing: 1.5,
    fontSize: 9,
    color: colors.warning,
  },
  startBadge: {
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  startBadgeText: {
    ...font.textBold,
    letterSpacing: 1.5,
    fontSize: 9,
    color: "#99A5D5",
  },
  startCta: {
    ...font.textBold,
    fontSize: 9,
    letterSpacing: 1,
    color: colors.brandSecondary,
    marginTop: 2,
  },
  sportCardMeta: { ...font.text, fontSize: 11, color: "#99A5D5", marginTop: 6 },
  sportCardRating: {
    ...font.display,
    fontFamily: "BarlowCondensed",
    fontSize: 32,
    color: colors.onSurface,
  },
  sportCardPctl: {
    ...font.textBold,
    letterSpacing: 1,
    fontSize: 10,
    color: "#99A5D5",
  },
});
