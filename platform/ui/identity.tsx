import React, { useState, useEffect } from "react";
import { Image, Text, View, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Picker from "expo-image-picker";
import * as WebBrowser from "expo-web-browser";
import * as Crypto from "expo-crypto";
import {
  api,
  base,
  web,
  Button,
  css,
  c,
  Choice,
  Field,
  type Run,
} from "./core";
import { calibrationMatches, levels, providers } from "../shared/onboarding";
import { sports, type Sport } from "../shared/scoring";
import type { Profile } from "../shared/model";
import { sportAccent } from "./theme";
const errors: Record<string, string> = {
  expired: "Sign-in expired. Try again in the same browser.",
  cancelled: "Sign-in cancelled. You can try again.",
  existing:
    "This email already has an account. Use your original sign-in method.",
  unverified: "The provider did not verify this email address.",
  failed: "The provider could not sign you in. Try again or use email.",
};
export function Providers({
  run,
  complete,
}: {
  run: Run;
  complete: () => Promise<void>;
}) {
  const [notice, show] = useState("");
  useEffect(() => {
    if (!web) return;
    const url = new URL(window.location.href),
      reason = url.searchParams.get("auth");
    if (reason) {
      show(errors[reason] || errors.failed);
      url.searchParams.delete("auth");
      window.history.replaceState(null, "", url);
    }
  }, []);
  const start = (id: "apple" | "google") =>
    run(async () => {
      show("");
      const options = await api<{
        apple: boolean;
        google: boolean;
        origin: string;
      }>("oauth/options");
      if (!options[id]) {
        show(
          id === "apple"
            ? "Apple sign-in needs an Apple Services ID and a registered HTTPS return address. You can use email or guest mode here."
            : "Google sign-in needs a Google OAuth client configured for this preview. You can use email or guest mode here.",
        );
        return;
      }
      const url = options.origin + "/api/v1/oauth/" + id + "/start";
      if (web) {
        if (window.location.origin !== options.origin) {
          show("Open " + options.origin + " to use this sign-in method.");
          return;
        }
        window.location.assign(url);
        return;
      }
      if (base !== options.origin)
        throw Error("The app and sign-in server must use the same address.");
      const verifier = Crypto.randomUUID();
      const challenge = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        verifier,
      );
      const result = await WebBrowser.openAuthSessionAsync(
        url + "?challenge=" + challenge,
        "athlera-stage://auth",
      );
      if (result.type !== "success") {
        show(errors.cancelled);
        return;
      }
      const params = new URL(result.url).searchParams,
        ticket = params.get("ticket");
      if (!ticket) {
        show(errors[params.get("auth") || "failed"] || errors.failed);
        return;
      }
      await api("oauth/exchange", { ticket, verifier });
      await complete();
    });
  return (
    <View style={{ gap: 10 }}>
      {(["google", "apple"] as const).map((id) => (
        <Pressable
          key={id}
          accessibilityLabel={
            id === "google" ? "Continue with Google" : "Continue with Apple"
          }
          accessibilityRole="button"
          onPress={() => start(id)}
          style={css.btn}
        >
          <Ionicons
            name={id === "google" ? "logo-google" : "logo-apple"}
            size={19}
            color={c.ink}
          />
          <Text style={css.btnText}>
            Continue with {id === "google" ? "Google" : "Apple"}
          </Text>
        </Pressable>
      ))}
      {!!notice && (
        <Text accessibilityRole="alert" style={css.body}>
          {notice}
        </Text>
      )}
    </View>
  );
}
export function Onboarding({
  me,
  run,
  complete,
  initial,
}: {
  me: Profile;
  run: Run;
  complete: (sport: Sport) => Promise<void>;
  initial?: Sport;
}) {
  const available = sports.filter((s) => !me.skills[s]);
  const [sport, choose] = useState<Sport | undefined>(initial),
    [expanded, expand] = useState(!initial),
    [external, mode] = useState(false),
    [level, pick] = useState<(typeof levels)[number]>("Intermediate"),
    [provider, source] = useState(""),
    [rating, score] = useState(""),
    [image, attach] = useState("");
  const upload = () =>
    run(async () => {
      const response = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        base64: true,
        quality: 0.9,
        allowsMultipleSelection: false,
      });
      if (response.canceled) return;
      const encoded = response.assets[0].base64;
      if (!encoded || encoded.length > 6990508)
        throw Error("Choose a screenshot under 5 MB.");
      attach(encoded);
    });
  const submit = () =>
    run(async () => {
      if (!sport) throw Error("Choose your sport first.");
      if (
        external &&
        (!provider.trim() || !/^\d+(\.\d+)?$/.test(rating.trim()) || !image)
      )
        throw Error(
          "Enter the provider and numerical rating, then attach your screenshot.",
        );
      await api(
        "onboarding",
        external
          ? {
              method: "external",
              sport,
              provider,
              rating: Number(rating),
              screenshot: image,
            }
          : { method: "level", sport, level },
      );
      await complete(sport);
    });
  return (
    <View style={{ gap: 16 }}>
      <Text style={css.label}>Athlete profile · @{me._id}</Text>
      <Text style={css.title}>Choose your sport</Text>
      <Text style={css.body}>
        Start with one sport. You can add more from your profile.
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Choose your sport"
        accessibilityState={{ expanded }}
        style={[css.btn, { justifyContent: "space-between" }]}
        onPress={() => expand(!expanded)}
      >
        <Text style={css.btnText}>{sport || "Select a sport"}</Text>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={18}
          color={c.ink}
        />
      </Pressable>
      {expanded && (
        <View style={{ gap: 6 }}>
          {available.map((s) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={s}
              key={s}
              onPress={() => {
                choose(s);
                expand(false);
                source("");
                score("");
                attach("");
              }}
              style={[
                css.btn,
                {
                  borderLeftColor: sportAccent(s),
                  borderLeftWidth: 4,
                  justifyContent: "flex-start",
                },
              ]}
            >
              <Text style={css.btnText}>{s}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {sport && !expanded && (
        <>
          <Text style={css.h}>Set your starting rating</Text>
          <Choice
            items={["Provisional rating", "I have a rating"]}
            value={external ? "I have a rating" : "Provisional rating"}
            on={(x) => mode(x === "I have a rating")}
          />
          {external ? (
            <View style={css.card}>
              <Text style={css.label}>Rating provider</Text>
              <Choice items={providers[sport]} value={provider} on={source} />
              <Field
                label="Provider name"
                value={provider}
                onChangeText={source}
              />
              <Field
                label="Current rating"
                value={rating}
                keyboardType="decimal-pad"
                onChangeText={score}
              />
              <Text style={css.body}>
                Attach a PNG, JPEG or WebP screenshot under 5 MB. Crop out
                private details. Your submission stays pending until reviewed
                and cannot change your rating directly.
              </Text>
              {image !== "" && (
                <Image
                  accessibilityLabel="Screenshot preview"
                  source={{ uri: "data:image/jpeg;base64," + image }}
                  resizeMode="contain"
                  style={{ height: 170, width: "100%" }}
                />
              )}
              <Button
                title={image ? "Replace screenshot" : "Attach screenshot"}
                icon="upload"
                on={upload}
              />
              {!!image && (
                <Button title="Remove screenshot" on={() => attach("")} />
              )}
            </View>
          ) : (
            <>
              <Text style={css.body}>
                Choose your current playing level to get a provisional {sport}{" "}
                rating.
              </Text>
              <Choice items={levels} value={level} on={pick} />
            </>
          )}
          <Text style={css.body}>
            Your {sport} rating becomes established after {calibrationMatches}{" "}
            verified rated matches in this sport. Practice and unconfirmed
            results don’t count.
          </Text>
          <Button
            title={
              external ? "Submit rating for review" : "Start provisional rating"
            }
            active
            on={submit}
          />
        </>
      )}
    </View>
  );
}
