import { useEffect, useState, type ComponentProps } from "react";
import { View, Text, ScrollView, TextInput, Switch, Alert, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import Constants from "expo-constants";

import { Button } from "@/components/ui/Button";
import { useColors, FREE_ACCESS } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import {
  effectiveStreak,
  useProfile,
  useRefreshOnFocus,
  useUpdateProfile,
  useUsernameStatus,
  type UsernameStatus,
} from "@/lib/queries";
import { purchasesAvailable } from "@/lib/purchases";
import { useBuySupporter, useIsSupporter, useSupporterPackage } from "@/lib/supporter";
import {
  REMINDER_PRESETS,
  disableReminders,
  enableReminders,
  formatReminderTime,
  getReminderTime,
  remindersEnabled,
  remindersSupported,
  scheduleStreakReminders,
  setReminderTime,
  type ReminderTime,
} from "@/lib/notifications";
import { useDailyChallenge } from "@/lib/queries";
import { track } from "@/lib/analytics";

export default function ProfileScreen() {
  const colors = useColors();
  const router = useRouter();
  const { isAnonymous, email } = useAuth();
  const daily = useDailyChallenge();
  const profile = useProfile();
  useRefreshOnFocus(profile.refetch);
  const updateProfile = useUpdateProfile();
  const isSupporter = useIsSupporter();
  const supporterPackage = useSupporterPackage();
  const buy = useBuySupporter();

  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [reminders, setReminders] = useState(false);
  const [reminderTime, setReminderTimeState] = useState<ReminderTime | null>(null);

  useEffect(() => {
    remindersEnabled().then(setReminders).catch(() => {});
    getReminderTime().then(setReminderTimeState).catch(() => {});
  }, []);

  const p = profile.data;
  const nameStatus = useUsernameStatus(draftName, p?.username);
  const canSave = nameStatus === "available" || nameStatus === "unknown";

  const saveName = () => {
    updateProfile.mutate(
      { username: draftName.trim() },
      {
        onSuccess: () => setEditing(false),
        onError: (e) => Alert.alert("Couldn't save", (e as Error).message),
      }
    );
  };

  const reschedule = () =>
    scheduleStreakReminders({
      completedToday: Boolean(daily.data?.result),
      streak: effectiveStreak(p),
      freezes: p?.streak_freezes ?? 0,
    }).catch(() => {});

  const toggleReminders = async (on: boolean) => {
    if (on) {
      const granted = await enableReminders();
      setReminders(granted);
      if (granted) await reschedule();
      else Alert.alert("Notifications are off", "Enable them for Cognivo in your device settings.");
    } else {
      await disableReminders();
      setReminders(false);
    }
    track("reminders_toggled", { on });
  };

  const chooseReminderTime = async (time: ReminderTime) => {
    setReminderTimeState(time);
    await setReminderTime(time);
    await reschedule();
    track("reminder_time_set", { hour: time.hour, minute: time.minute });
  };

  const purchase = (mode: "purchase" | "restore") =>
    buy.mutate(mode, {
      onSuccess: (unlocked) => {
        if (unlocked) Alert.alert("Thank you! ⭐", "Supporter unlocked — enjoy the extra category and card themes.");
        else if (mode === "restore") Alert.alert("Nothing to restore", "No Supporter purchase found for this store account.");
      },
      onError: (e) => Alert.alert("Purchase failed", (e as Error).message),
    });

  const price = supporterPackage.data?.product.priceString;

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={["top"]}>
      <ScrollView contentContainerClassName="px-5 pt-6 pb-10" keyboardShouldPersistTaps="handled">
        <View className="items-center mb-6">
          <View className="w-20 h-20 rounded-full bg-brand-light items-center justify-center mb-3">
            <Ionicons name="person" size={32} color={colors.brandInk} />
          </View>

          {editing ? (
            <View className="w-full gap-2">
              <TextInput
                value={draftName}
                onChangeText={setDraftName}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={20}
                autoFocus
                placeholder="username"
                className="bg-surface-card border-2 border-surface-border rounded-2xl px-4 py-3 text-ink text-base text-center"
              />
              <UsernameHint status={nameStatus} />
              <View className="flex-row gap-2">
                <View className="flex-1">
                  <Button label="Cancel" variant="secondary" onPress={() => setEditing(false)} />
                </View>
                <View className="flex-1">
                  <Button
                    label="Save"
                    onPress={saveName}
                    loading={updateProfile.isPending}
                    disabled={!canSave}
                  />
                </View>
              </View>
            </View>
          ) : (
            <View className="flex-row items-center gap-2">
              <Text className="text-ink text-xl font-bold">{p?.username ?? "…"}</Text>
              <Ionicons
                name="pencil"
                size={16}
                color={colors.muted}
                onPress={() => {
                  setDraftName(p?.username ?? "");
                  setEditing(true);
                }}
                accessibilityLabel="Edit username"
              />
            </View>
          )}

          {isSupporter && (
            <View className="flex-row items-center gap-1 bg-reward-light rounded-full px-3 py-1 mt-2">
              <Ionicons name="star" size={14} color={colors.rewardInk} />
              <Text className="text-reward-ink text-xs font-semibold">Supporter</Text>
            </View>
          )}
        </View>

        <View className="flex-row gap-3 mb-6">
          <Stat value={effectiveStreak(p)} label="current streak" />
          <Stat value={p?.longest_streak ?? 0} label="longest streak" />
          <Stat value={p?.total_xp ?? 0} label="total XP" />
        </View>

        {!isSupporter && !FREE_ACCESS && (
          <View className="bg-brand-light rounded-2xl p-5 mb-6">
            <Text className="text-brand-ink font-semibold mb-1">Become a Supporter</Text>
            <Text className="text-brand-ink/70 text-sm mb-1">One-time purchase, no subscription. Unlocks:</Text>
            <Text className="text-brand-ink/70 text-sm mb-4">
              • Quantitative category{"\n"}• 3 extra share-card themes{"\n"}• ⭐ badge on the leaderboard
            </Text>
            {purchasesAvailable ? (
              <View className="gap-2">
                <Button
                  label={price ? `Unlock Supporter · ${price}` : "Unlock Supporter"}
                  onPress={() => purchase("purchase")}
                  loading={buy.isPending}
                  icon={<Ionicons name="star" size={18} color="#FFFFFF" />}
                />
                <Button label="Restore purchase" variant="secondary" onPress={() => purchase("restore")} />
              </View>
            ) : (
              <Text className="text-brand-ink/60 text-xs">
                Purchases aren&apos;t available in this build yet.
              </Text>
            )}
          </View>
        )}

        <Button
          label="Your brain stats & badges"
          variant="secondary"
          onPress={() => router.push("/stats")}
          icon={<Ionicons name="pulse" size={18} color={colors.ink} />}
        />

        {remindersSupported && (
          <>
            <SectionLabel title="Reminders" />
            <View className="bg-surface-card rounded-2xl border border-surface-border p-4">
              <View className="flex-row items-center">
                <Ionicons name="notifications-outline" size={20} color={colors.ink} />
                <View className="flex-1 ml-3">
                  <Text className="text-ink font-medium">Daily reminder</Text>
                  <Text className="text-ink/60 text-xs">
                    Shows your streak — skipped on days you&apos;ve already played
                  </Text>
                </View>
                <Switch
                  value={reminders}
                  onValueChange={toggleReminders}
                  trackColor={{ true: colors.brand, false: colors.border }}
                  accessibilityLabel="Daily reminder"
                />
              </View>
              {reminders && (
                <View className="flex-row flex-wrap gap-2 mt-4">
                  {REMINDER_PRESETS.map((t) => {
                    const selected = reminderTime?.hour === t.hour && reminderTime?.minute === t.minute;
                    return (
                      <Pressable
                        key={`${t.hour}:${t.minute}`}
                        onPress={() => chooseReminderTime(t)}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        className={`rounded-full px-3 py-2 border-2 ${
                          selected ? "bg-brand border-brand-dark" : "bg-surface border-surface-border"
                        }`}
                      >
                        <Text className={`text-sm font-semibold ${selected ? "text-white" : "text-ink"}`}>
                          {formatReminderTime(t)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          </>
        )}

        <SectionLabel title="Account" />
        <SettingsRow
          icon={isAnonymous ? "cloud-upload-outline" : "person-circle-outline"}
          title={isAnonymous ? "Save your progress" : (email ?? "Account")}
          subtitle={
            isAnonymous
              ? "You're a guest — link an email so a new phone doesn't mean a lost streak"
              : "Signed in · manage or delete your account"
          }
          onPress={() => router.push("/account")}
          highlight={isAnonymous}
        />

        <SectionLabel title="About" />
        <View className="gap-2">
          <SettingsRow icon="shield-checkmark-outline" title="Privacy policy" onPress={() => router.push("/privacy")} />
          <Text className="text-ink/40 text-xs text-center mt-3">
            Cognivo {Constants.expoConfig?.version ?? ""} · made for brains, not feeds
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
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
  return <Text className={`text-xs text-center font-medium ${hint.className}`}>{hint.text}</Text>;
}

function SectionLabel({ title }: { title: string }) {
  return <Text className="text-ink/60 text-xs font-semibold uppercase tracking-wide mt-7 mb-2">{title}</Text>;
}

function SettingsRow({
  icon,
  title,
  subtitle,
  onPress,
  highlight,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  title: string;
  subtitle?: string;
  onPress: () => void;
  highlight?: boolean;
}) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className={`flex-row items-center gap-3 rounded-2xl p-4 border ${
        highlight ? "bg-brand-light border-brand" : "bg-surface-card border-surface-border"
      }`}
    >
      <Ionicons name={icon} size={22} color={highlight ? colors.brandInk : colors.ink} />
      <View className="flex-1">
        <Text className={`font-medium ${highlight ? "text-brand-ink" : "text-ink"}`}>{title}</Text>
        {subtitle ? <Text className="text-ink/60 text-xs mt-0.5">{subtitle}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View className="flex-1 bg-surface-card rounded-2xl p-4 items-center border border-surface-border">
      <Text className="text-ink text-xl font-bold">{value}</Text>
      <Text className="text-ink/60 text-xs mt-0.5 text-center">{label}</Text>
    </View>
  );
}
