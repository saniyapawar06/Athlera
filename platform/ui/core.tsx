import { colors, font, radius } from "./theme";
import React from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  Platform,
  StyleSheet,
  type TextInputProps,
} from "react-native";
import * as SecureStore from "expo-secure-store";
import { Feather } from "@expo/vector-icons";
export const web = Platform.OS === "web";
export const base = process.env.EXPO_PUBLIC_BACKEND_URL ?? "";
export async function api<T>(path: string, data?: unknown): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (!web) {
    headers["x-athlera-native"] = "1";
    const token = await SecureStore.getItemAsync("session");
    if (token) headers.Authorization = "Bearer " + token;
  }
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    path === "onboarding" ? 30000 : 10000,
  );
  const offline = () => {
    throw Error(
      "Cannot reach Athlera. Check the server connection or continue as a guest.",
    );
  };
  const res = await fetch(base + "/api/v1/" + path, {
    signal: controller.signal,
    method: data ? "POST" : "GET",
    headers,
    body: JSON.stringify(data),
  })
    .catch(offline)
    .finally(() => clearTimeout(timeout));
  const body = await res.json().catch(offline);
  if (!res.ok) throw Error(body.error || "Please try again");
  if (!web && body.token) await SecureStore.setItemAsync("session", body.token);
  if (!web && path === "logout") await SecureStore.deleteItemAsync("session");
  return body;
}
export const c = {
  bg: colors.surface,
  panel: colors.surfaceSecondary,
  edge: colors.border,
  ink: colors.onSurface,
  muted: colors.onSurfaceSecondary,
  purple: colors.brand,
  cyan: colors.brandSecondary,
};
export const css = StyleSheet.create({
  fill: { flex: 1, backgroundColor: c.bg },
  row: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  card: {
    padding: 16,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: c.edge,
    backgroundColor: c.panel,
    gap: 14,
  },
  title: {
    ...font.display,
    color: c.ink,
    fontSize: 32,
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  h: { ...font.display, fontSize: 22, letterSpacing: 1, color: c.ink },
  body: { ...font.text, color: c.muted, fontSize: 14, lineHeight: 20 },
  label: {
    ...font.textBold,
    color: c.muted,
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  number: {
    ...font.display,
    color: c.ink,
    fontSize: 52,
    fontVariant: ["tabular-nums"],
  },
  input: {
    ...font.text,
    color: c.ink,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 50,
    borderRadius: radius.md,
    fontSize: 16,
    backgroundColor: c.panel,
  },
  btn: {
    minHeight: 48,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    backgroundColor: c.panel,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    maxWidth: "100%",
  },
  btnText: {
    ...font.textBold,
    fontSize: 12,
    letterSpacing: 1.3,
    textTransform: "uppercase",
    color: c.ink,
    flexShrink: 1,
    textAlign: "center",
  },
  line: {
    borderWidth: 1,
    borderRadius: radius.md,
    backgroundColor: c.panel,
    borderColor: c.edge,
    padding: 16,
    gap: 6,
  },
});
export function Button({
  title,
  on,
  active,
  icon,
  disabled,
}: {
  title: string;
  on: () => void;
  active?: boolean;
  disabled?: boolean;
  icon?: React.ComponentProps<typeof Feather>["name"];
}) {
  return (
    <Pressable
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={on}
      style={({ pressed }) => [
        css.btn,
        active && { backgroundColor: c.purple, borderColor: c.purple },
        (pressed || disabled) && { opacity: 0.55 },
      ]}
    >
      {icon && <Feather name={icon} size={18} color={c.ink} />}
      <Text style={css.btnText}>{title}</Text>
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={css.label}>{label}</Text>
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={label}
        placeholderTextColor="#94a5bd"
        style={css.input}
        {...props}
      />
    </View>
  );
}
export function Choice<T extends string | number>({
  items,
  value,
  on,
}: {
  items: readonly T[];
  value: T;
  on: (v: T) => void;
}) {
  return (
    <View style={css.row}>
      {items.map((x) => (
        <Pressable
          key={x}
          accessibilityRole="button"
          accessibilityLabel={String(x)}
          accessibilityState={{ selected: x === value }}
          onPress={() => on(x)}
          style={({ pressed }) => [
            css.btn,
            {
              flexGrow: 1,
              borderColor: x === value ? c.purple : c.edge,
              backgroundColor: x === value ? colors.surfaceTertiary : c.panel,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <Text
            style={[
              css.btnText,
              { color: x === value ? c.ink : c.muted, fontSize: 11 },
            ]}
          >
            {x}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
export function Logo({ large = false }: { large?: boolean }) {
  return (
    <View>
      <Text
        style={{
          ...font.display,
          letterSpacing: large ? 4 : 3,
          fontSize: large ? 56 : 30,
          color: c.ink,
        }}
      >
        ATHLERA
      </Text>
      <View
        style={{
          width: 40,
          height: 3,
          backgroundColor: c.purple,
          marginTop: 4,
        }}
      />
      {large && (
        <Text
          style={{
            ...font.textMedium,
            fontSize: 11,
            letterSpacing: 4,
            color: c.muted,
            marginTop: 8,
          }}
        >
          ERA OF THE ATHLETE
        </Text>
      )}
    </View>
  );
}
export type Run = (fn: () => Promise<void>) => void;
