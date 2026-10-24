import { useState } from "react";
import { View, Text, ScrollView, TextInput, Alert, Platform } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/Button";
import { useColors } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { track } from "@/lib/analytics";

/**
 * Guests (anonymous Supabase users) can:
 *  - link an email to their current account — keeps streak/XP, survives reinstalls
 *  - sign in to an existing account on a new device
 * Both use a 6-digit email code. Signed-in users can sign out or delete
 * their account (App Store guideline 5.1.1(v)).
 *
 * Requires the Supabase email templates "Change Email Address" and
 * "Magic Link" to include {{ .Token }} (see README → Accounts).
 */

type Mode = "link" | "signin";
type Step = "email" | "code";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function confirm(title: string, message: string, action: string, onConfirm: () => void) {
  if (Platform.OS === "web") {
    if (globalThis.confirm?.(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: action, style: "destructive", onPress: onConfirm },
  ]);
}

export default function AccountScreen() {
  const colors = useColors();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAnonymous, email: currentEmail, signOut } = useAuth();

  const [mode, setMode] = useState<Mode>("link");
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      const address = email.trim().toLowerCase();
      if (!EMAIL.test(address)) throw new Error("That doesn't look like an email address.");
      const { error: err } =
        mode === "link"
          ? await supabase.auth.updateUser({ email: address })
          : await supabase.auth.signInWithOtp({ email: address, options: { shouldCreateUser: false } });
      if (err) throw err;
      setEmail(address);
      setStep("code");
    });

  const verifyCode = () =>
    run(async () => {
      const token = code.trim();
      if (!/^\d{6}$/.test(token)) throw new Error("Enter the 6-digit code from the email.");
      const { error: err } = await supabase.auth.verifyOtp({
        email,
        token,
        type: mode === "link" ? "email_change" : "email",
      });
      if (err) throw err;
      if (mode === "signin") {
        // Different user now — drop everything cached for the guest.
        queryClient.clear();
        track("account_signed_in");
      } else {
        await supabase.auth.refreshSession();
        track("account_linked");
      }
      Alert.alert(mode === "link" ? "Progress saved ✓" : "Welcome back!", mode === "link"
        ? "Your streak and XP are now tied to your email. Sign in with it on any device."
        : "You're signed in to your account.");
      router.back();
    });

  const deleteAccount = () =>
    confirm(
      "Delete your account?",
      "This permanently deletes your profile, streak, XP, stats and leaderboard results. It can't be undone.",
      "Delete",
      () =>
        run(async () => {
          const { error: err } = await supabase.rpc("delete_my_account");
          if (err) throw err;
          track("account_deleted");
          queryClient.clear();
          await signOut(); // starts a fresh guest account
          router.replace("/");
        })
    );

  const doSignOut = () =>
    confirm(
      "Sign out?",
      isAnonymous
        ? "You're a guest — signing out starts a fresh account and this streak can't be recovered."
        : "You can sign back in with your email any time.",
      "Sign out",
      () =>
        run(async () => {
          queryClient.clear();
          await signOut();
          router.replace("/");
        })
    );

  return (
    <ScrollView className="flex-1 bg-surface" contentContainerClassName="px-5 pt-4 pb-12" keyboardShouldPersistTaps="handled">
      {isAnonymous ? (
        <View className="bg-surface-card rounded-2xl border border-surface-border p-5">
          <View className="flex-row gap-2 mb-4">
            {(["link", "signin"] as const).map((m) => (
              <View key={m} className="flex-1">
              <Button
                label={m === "link" ? "Save progress" : "Sign in"}
                variant={mode === m ? "primary" : "secondary"}
                onPress={() => {
                  setMode(m);
                  setStep("email");
                  setError(null);
                }}
              />
              </View>
            ))}
          </View>

          <Text className="text-ink text-lg font-bold mb-1">
            {mode === "link" ? "Keep your streak safe" : "Sign in on this device"}
          </Text>
          <Text className="text-ink/60 text-sm leading-5 mb-4">
            {mode === "link"
              ? "Link an email to this guest account. Everything you've earned stays — and you can sign in on a new phone."
              : "We'll email you a 6-digit code. Note: this guest's progress on this device will be replaced by your account's."}
          </Text>

          {step === "email" ? (
            <>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                accessibilityLabel="Email address"
                className="bg-surface border-2 border-surface-border rounded-2xl px-4 py-3 text-ink text-base mb-3"
              />
              <Button label="Email me a code" onPress={sendCode} loading={busy} />
            </>
          ) : (
            <>
              <Text className="text-ink/70 text-sm mb-2">Code sent to {email}</Text>
              <TextInput
                value={code}
                onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                accessibilityLabel="6-digit code"
                className="bg-surface border-2 border-surface-border rounded-2xl px-4 py-3 text-ink text-2xl tracking-[8px] text-center mb-3"
              />
              <Button label="Verify" onPress={verifyCode} loading={busy} />
              <View className="mt-2">
                <Button label="Use a different email" variant="secondary" onPress={() => setStep("email")} />
              </View>
            </>
          )}
          {error && <Text className="text-incorrect-dark text-sm mt-3">{error}</Text>}
        </View>
      ) : (
        <View className="bg-surface-card rounded-2xl border border-surface-border p-5 flex-row items-center gap-3">
          <Ionicons name="checkmark-circle" size={28} color={colors.correctDark} />
          <View className="flex-1">
            <Text className="text-ink font-semibold">Progress saved</Text>
            <Text className="text-ink/60 text-sm">{currentEmail}</Text>
          </View>
        </View>
      )}

      <View className="mt-8 gap-3">
        <Button label="Sign out" variant="secondary" onPress={doSignOut} />
        <Button label="Delete account" variant="incorrect" onPress={deleteAccount} />
        {error && isAnonymous === false && <Text className="text-incorrect-dark text-sm">{error}</Text>}
        <Text className="text-ink/50 text-xs text-center leading-4">
          Deleting removes your profile, stats and leaderboard history from our servers.
        </Text>
      </View>
    </ScrollView>
  );
}
