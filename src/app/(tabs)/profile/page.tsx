"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/Button";
import { useDialog } from "@/components/ui/Dialog";
import { Icon, type IconName } from "@/components/ui/Icon";
import { TabPage } from "@/components/ui/TabPage";
import { colors, FREE_ACCESS } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { effectiveStreak, useProfile, useUpdateProfile, useUsernameStatus, type UsernameStatus } from "@/lib/queries";
import { purchasesAvailable } from "@/lib/purchases";
import { useBuySupporter, useIsSupporter, useSupporterPackage } from "@/lib/supporter";

export default function ProfileScreen() {
  const router = useRouter();
  const dialog = useDialog();
  const { isAnonymous, email } = useAuth();
  const profile = useProfile();
  const updateProfile = useUpdateProfile();
  const isSupporter = useIsSupporter();
  const supporterPackage = useSupporterPackage();
  const buy = useBuySupporter();

  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState("");

  const p = profile.data;
  const nameStatus = useUsernameStatus(draftName, p?.username);
  const canSave = nameStatus === "available" || nameStatus === "unknown";

  const saveName = () => {
    if (!canSave) return;
    updateProfile.mutate(
      { username: draftName.trim() },
      {
        onSuccess: () => setEditing(false),
        onError: (e) => dialog.show({ title: "Couldn't save", message: (e as Error).message }),
      }
    );
  };

  const purchase = (mode: "purchase" | "restore") =>
    buy.mutate(mode, {
      onSuccess: (unlocked) => {
        if (unlocked)
          dialog.show({ title: "Thank you! ⭐", message: "Supporter unlocked — enjoy the extra category and card themes." });
        else if (mode === "restore")
          dialog.show({ title: "Nothing to restore", message: "No Supporter purchase found for this account." });
      },
      onError: (e) => dialog.show({ title: "Purchase failed", message: (e as Error).message }),
    });

  const price = supporterPackage.data?.product.priceString;

  return (
    <TabPage>
      <div className="mb-6 flex flex-col items-center">
        <div className="mb-3 flex h-20 w-20 items-center justify-center rounded-full bg-brand-light">
          <Icon name="person" size={32} color={colors.brandInk} />
        </div>

        {editing ? (
          <form
            className="flex w-full max-w-sm flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              saveName();
            }}
          >
            <input
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={20}
              autoFocus
              placeholder="username"
              aria-label="Username"
              className="rounded-2xl border-2 border-surface-border bg-surface-card px-4 py-3 text-center text-base text-ink outline-none focus:border-brand"
            />
            <UsernameHint status={nameStatus} />
            <div className="flex gap-2">
              <div className="flex-1">
                <Button label="Cancel" variant="secondary" onPress={() => setEditing(false)} />
              </div>
              <div className="flex-1">
                <Button label="Save" type="submit" onPress={saveName} loading={updateProfile.isPending} disabled={!canSave} />
              </div>
            </div>
          </form>
        ) : (
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-ink">{p?.username ?? "…"}</h1>
            <button
              type="button"
              onClick={() => {
                setDraftName(p?.username ?? "");
                setEditing(true);
              }}
              aria-label="Edit username"
              className="rounded-full p-1.5 transition-colors hover:bg-surface-border/60"
            >
              <Icon name="pencil" size={16} color={colors.muted} />
            </button>
          </div>
        )}

        {isSupporter && (
          <div className="mt-2 flex items-center gap-1 rounded-full bg-reward-light px-3 py-1">
            <Icon name="star" size={14} color={colors.rewardInk} />
            <span className="text-xs font-semibold text-reward-ink">Supporter</span>
          </div>
        )}
      </div>

      <div className="mb-6 grid grid-cols-3 gap-3">
        <Stat value={effectiveStreak(p)} label="current streak" />
        <Stat value={p?.longest_streak ?? 0} label="longest streak" />
        <Stat value={p?.total_xp ?? 0} label="total XP" />
      </div>

      {!isSupporter && !FREE_ACCESS && (
        <div className="mb-6 rounded-2xl bg-brand-light p-5">
          <p className="mb-1 font-semibold text-brand-ink">Become a Supporter</p>
          <p className="mb-1 text-sm text-brand-ink/70">One-time purchase, no subscription. Unlocks:</p>
          <ul className="mb-4 text-sm text-brand-ink/70">
            <li>• Quantitative category</li>
            <li>• 3 extra share-card themes</li>
            <li>• ⭐ badge on the leaderboard</li>
          </ul>
          {purchasesAvailable ? (
            <div className="flex flex-col gap-2">
              <Button
                label={price ? `Unlock Supporter · ${price}` : "Unlock Supporter"}
                onPress={() => purchase("purchase")}
                loading={buy.isPending}
                icon={<Icon name="star" size={18} color="#FFFFFF" />}
              />
              <Button label="Restore purchase" variant="secondary" onPress={() => purchase("restore")} />
            </div>
          ) : (
            <p className="text-xs text-brand-ink/60">Purchases aren&apos;t available on the web yet.</p>
          )}
        </div>
      )}

      <Button
        label="Your brain stats & badges"
        variant="secondary"
        onPress={() => router.push("/stats")}
        icon={<Icon name="pulse" size={18} color={colors.ink} />}
      />

      <SectionLabel title="Account" />
      <SettingsRow
        icon={isAnonymous ? "cloud-upload-outline" : "person-circle-outline"}
        title={isAnonymous ? "Save your progress" : (email ?? "Account")}
        subtitle={
          isAnonymous
            ? "You're a guest — link an email so a new device or cleared browser doesn't mean a lost streak"
            : "Signed in · manage or delete your account"
        }
        onPress={() => router.push("/account")}
        highlight={isAnonymous}
      />

      <SectionLabel title="About" />
      <div className="flex flex-col gap-2">
        <SettingsRow icon="shield-checkmark-outline" title="Privacy policy" onPress={() => router.push("/privacy")} />
        <p className="mt-3 text-center text-xs text-ink/40">
          Cognivo {process.env.NEXT_PUBLIC_APP_VERSION ?? ""} · made for brains, not feeds
        </p>
      </div>
    </TabPage>
  );
}

const USERNAME_HINTS: Record<UsernameStatus, { text: string; className: string }> = {
  unchanged: { text: "3–20 letters, numbers, _ or .", className: "text-ink/50" },
  invalid: { text: "Use 3–20 letters, numbers, _ or .", className: "text-incorrect-dark" },
  checking: { text: "Checking availability…", className: "text-ink/50" },
  available: { text: "✓ Available", className: "text-correct-dark" },
  taken: { text: "✗ That username is taken", className: "text-incorrect-dark" },
  unknown: { text: "Couldn't check right now — you can still try saving", className: "text-ink/50" },
};

function UsernameHint({ status }: { status: UsernameStatus }) {
  const hint = USERNAME_HINTS[status];
  return (
    <p className={`text-center text-xs font-medium ${hint.className}`} aria-live="polite">
      {hint.text}
    </p>
  );
}

function SectionLabel({ title }: { title: string }) {
  return <h2 className="mt-7 mb-2 text-xs font-semibold tracking-wide text-ink/60 uppercase">{title}</h2>;
}

function SettingsRow({
  icon,
  title,
  subtitle,
  onPress,
  highlight,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  onPress: () => void;
  highlight?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onPress}
      className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition-colors ${
        highlight ? "border-brand bg-brand-light" : "border-surface-border bg-surface-card hover:border-brand/50"
      }`}
    >
      <Icon name={icon} size={22} color={highlight ? colors.brandInk : colors.ink} />
      <div className="min-w-0 flex-1">
        <p className={`truncate font-medium ${highlight ? "text-brand-ink" : "text-ink"}`}>{title}</p>
        {subtitle ? <p className="mt-0.5 text-xs text-ink/60">{subtitle}</p> : null}
      </div>
      <Icon name="chevron-forward" size={18} color={colors.muted} />
    </button>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-surface-border bg-surface-card p-4">
      <span className="text-xl font-bold text-ink">{value}</span>
      <span className="mt-0.5 text-center text-xs text-ink/60">{label}</span>
    </div>
  );
}
