"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/Button";
import { useDialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { PageHeader } from "@/components/ui/PageHeader";
import { colors } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { useGoBack } from "@/lib/navigation";
import { supabase } from "@/lib/supabase";
import { track } from "@/lib/analytics";

/**
 * Guests (anonymous Supabase users) can:
 *  - link an email to their current account — keeps streak/XP, survives a
 *    cleared browser or a new device
 *  - sign in to an existing account on a new device
 * Both use a 6-digit email code. Signed-in users can sign out or delete
 * their account.
 *
 * Requires the Supabase email templates "Change Email Address" and
 * "Magic Link" to include {{ .Token }} (see README → Accounts).
 */

type Mode = "link" | "signin";
type Step = "email" | "code";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inputClass =
  "mb-3 w-full rounded-2xl border-2 border-surface-border bg-surface px-4 py-3 text-base text-ink outline-none placeholder:text-ink/40 focus:border-brand";

export default function AccountScreen() {
  const router = useRouter();
  const goBack = useGoBack("/profile");
  const dialog = useDialog();
  const queryClient = useQueryClient();
  const { isAnonymous, email: currentEmail, signOut } = useAuth();

  const [mode, setMode] = useState<Mode>("link");
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = (title: string, message: string, action: string, onConfirm: () => void) =>
    dialog.show({
      title,
      message,
      actions: [
        { text: "Cancel", style: "cancel" },
        { text: action, style: "destructive", onPress: onConfirm },
      ],
    });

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
      dialog.show({
        title: mode === "link" ? "Progress saved ✓" : "Welcome back!",
        message:
          mode === "link"
            ? "Your streak and XP are now tied to your email. Sign in with it on any device."
            : "You're signed in to your account.",
      });
      goBack();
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
    <div className="min-h-dvh bg-surface">
      <PageHeader title="Account" fallback="/profile" />
      <main className="mx-auto w-full max-w-lg px-5 pt-4 pb-12">
        {isAnonymous ? (
          <div className="rounded-2xl border border-surface-border bg-surface-card p-5">
            <div className="mb-4 flex gap-2">
              {(["link", "signin"] as const).map((m) => (
                <div key={m} className="flex-1">
                  <Button
                    label={m === "link" ? "Save progress" : "Sign in"}
                    variant={mode === m ? "primary" : "secondary"}
                    onPress={() => {
                      setMode(m);
                      setStep("email");
                      setError(null);
                    }}
                  />
                </div>
              ))}
            </div>

            <h1 className="mb-1 text-lg font-bold text-ink">
              {mode === "link" ? "Keep your streak safe" : "Sign in on this device"}
            </h1>
            <p className="mb-4 text-sm leading-5 text-ink/60">
              {mode === "link"
                ? "Link an email to this guest account. Everything you've earned stays — and you can sign in on any device."
                : "We'll email you a 6-digit code. Note: this guest's progress in this browser will be replaced by your account's."}
            </p>

            {step === "email" ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendCode();
                }}
              >
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoCapitalize="none"
                  autoComplete="email"
                  inputMode="email"
                  aria-label="Email address"
                  className={inputClass}
                />
                <Button label="Email me a code" type="submit" onPress={sendCode} loading={busy} />
              </form>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  verifyCode();
                }}
              >
                <p className="mb-2 text-sm text-ink/70">Code sent to {email}</p>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="123456"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  aria-label="6-digit code"
                  className={`${inputClass} text-center text-2xl tracking-[8px]`}
                />
                <Button label="Verify" type="submit" onPress={verifyCode} loading={busy} />
                <div className="mt-2">
                  <Button label="Use a different email" variant="secondary" onPress={() => setStep("email")} />
                </div>
              </form>
            )}
            {error && (
              <p className="mt-3 text-sm text-incorrect-dark" role="alert">
                {error}
              </p>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-2xl border border-surface-border bg-surface-card p-5">
            <Icon name="checkmark-circle" size={28} color={colors.correctDark} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">Progress saved</p>
              <p className="truncate text-sm text-ink/60">{currentEmail}</p>
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-col gap-3">
          <Button label="Sign out" variant="secondary" onPress={doSignOut} />
          <Button label="Delete account" variant="incorrect" onPress={deleteAccount} />
          {error && isAnonymous === false && (
            <p className="text-sm text-incorrect-dark" role="alert">
              {error}
            </p>
          )}
          <p className="text-center text-xs leading-4 text-ink/50">
            Deleting removes your profile, stats and leaderboard history from our servers.
          </p>
        </div>
      </main>
    </div>
  );
}
