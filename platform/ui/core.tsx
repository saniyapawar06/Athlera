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
  const res = await fetch(base + "/api/v1/" + path, {
    method: data ? "POST" : "GET",
    headers,
    body: JSON.stringify(data),
  });
  const body = await res.json().catch(() => ({ error: "Service unavailable" }));
  if (!res.ok) throw Error(body.error || "Please try again");
  if (!web && body.token) await SecureStore.setItemAsync("session", body.token);
  if (!web && path === "logout") await SecureStore.deleteItemAsync("session");
  return body;
}
export const c = {
  bg: "#090E1A",
  panel: "#111B2E",
  edge: "#293650",
  ink: "#f4f7ff",
  muted: "#adbbd1",
  purple: "#5146dc",
  cyan: "#57e1f5",
};
export const css = StyleSheet.create({
  fill: { flex: 1, backgroundColor: c.bg },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  card: {
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: c.edge,
    backgroundColor: c.panel,
    gap: 13,
  },
  title: { color: c.ink, fontWeight: "800", fontSize: 28, letterSpacing: -0.7 },
  h: { fontSize: 18, fontWeight: "700", color: c.ink },
  body: { color: c.muted, fontSize: 15, lineHeight: 22 },
  label: {
    color: c.cyan,
    fontSize: 12,
    letterSpacing: 1.5,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  number: {
    color: c.ink,
    fontSize: 46,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  input: {
    color: c.ink,
    borderWidth: 1,
    borderColor: "#495979",
    paddingHorizontal: 13,
    paddingVertical: 10,
    minHeight: 48,
    borderRadius: 10,
    fontSize: 16,
    backgroundColor: "#0b1220",
  },
  btn: {
    minHeight: 48,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    backgroundColor: "#202e46",
  },
  btnText: { fontSize: 15, color: c.ink, fontWeight: "600", flexShrink: 1 },
  line: {
    borderBottomWidth: 1,
    borderBottomColor: c.edge,
    paddingVertical: 12,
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
        active && { backgroundColor: c.purple },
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
      <Text style={css.body}>{label}</Text>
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
        <Button
          key={x}
          title={String(x)}
          on={() => on(x)}
          active={value === x}
        />
      ))}
    </View>
  );
}
export function Logo() {
  return (
    <View style={css.row}>
      <View style={{ width: 33, height: 32, transform: [{ skewX: "-18deg" }] }}>
        <View
          style={{
            position: "absolute",
            height: 31,
            width: 9,
            left: 6,
            backgroundColor: c.cyan,
            transform: [{ skewX: "-15deg" }],
          }}
        />
        <View
          style={{
            position: "absolute",
            height: 31,
            width: 10,
            left: 19,
            backgroundColor: "#9189ff",
            transform: [{ skewX: "19deg" }],
          }}
        />
        <View
          style={{
            position: "absolute",
            height: 6,
            width: 12,
            left: 12,
            bottom: 7,
            backgroundColor: c.ink,
          }}
        />
      </View>
      <Text style={[css.h, { letterSpacing: 2, fontWeight: "900" }]}>
        ATHLERA
      </Text>
    </View>
  );
}
export type Run = (fn: () => Promise<void>) => void;
