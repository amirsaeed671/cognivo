import { useEffect, useState } from "react";
import { View, Text, ScrollView, TextInput, Switch, Alert, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { Button } from "@/components/ui/Button";
import { colors, FREE_ACCESS } from "@/constants/theme";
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
import { disableReminders, enableReminders, remindersEnabled, remindersSupported } from "@/lib/notifications";

export default function ProfileScreen() {
  const { signOut } = useAuth();
  const profile = useProfile();
  useRefreshOnFocus(profile.refetch);
  const updateProfile = useUpdateProfile();
  const isSupporter = useIsSupporter();
  const supporterPackage = useSupporterPackage();
  const buy = useBuySupporter();

  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [reminders, setReminders] = useState(false);

  useEffect(() => {
    remindersEnabled().then(setReminders).catch(() => {});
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

  const toggleReminders = async (on: boolean) => {
    if (on) {
      const granted = await enableReminders();
      setReminders(granted);
      if (!granted) Alert.alert("Notifications are off", "Enable them for Cognivo in your device settings.");
    } else {
      await disableReminders();
      setReminders(false);
    }
  };

  const purchase = (mode: "purchase" | "restore") =>
    buy.mutate(mode, {
      onSuccess: (unlocked) => {
        if (unlocked) Alert.alert("Thank you! ⭐", "Supporter unlocked — enjoy the extra category and card themes.");
        else if (mode === "restore") Alert.alert("Nothing to restore", "No Supporter purchase found for this store account.");
      },
      onError: (e) => Alert.alert("Purchase failed", (e as Error).message),
    });

  const confirmSignOut = () => {
    const doSignOut = () => signOut();
    const message =
      "You're playing as a guest. Signing out starts a fresh account — your streak and XP can't be recovered.";
    if (Platform.OS === "web") {
      if (globalThis.confirm?.(message)) doSignOut();
      return;
    }
    Alert.alert("Start over?", message, [
      { text: "Cancel", style: "cancel" },
      { text: "Start over", style: "destructive", onPress: doSignOut },
    ]);
  };

  const price = supporterPackage.data?.product.priceString;

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={["top"]}>
      <ScrollView contentContainerClassName="px-5 pt-6 pb-10" keyboardShouldPersistTaps="handled">
        <View className="items-center mb-6">
          <View className="w-20 h-20 rounded-full bg-brand-light items-center justify-center mb-3">
            <Ionicons name="person" size={32} color={colors.brandDark} />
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
                className="bg-white border-2 border-surface-border rounded-2xl px-4 py-3 text-ink text-base text-center"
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
              <Ionicons name="star" size={14} color={colors.rewardDark} />
              <Text className="text-reward-dark text-xs font-semibold">Supporter</Text>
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
            <Text className="text-brand-dark font-semibold mb-1">Become a Supporter</Text>
            <Text className="text-brand-dark/70 text-sm mb-1">One-time purchase, no subscription. Unlocks:</Text>
            <Text className="text-brand-dark/70 text-sm mb-4">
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
              <Text className="text-brand-dark/60 text-xs">
                Purchases aren&apos;t available in this build yet.
              </Text>
            )}
          </View>
        )}

        {remindersSupported && (
          <View className="flex-row items-center bg-white rounded-2xl p-4 border border-surface-border mb-6">
            <Ionicons name="notifications-outline" size={20} color={colors.ink} />
            <View className="flex-1 ml-3">
              <Text className="text-ink font-medium">Streak reminders</Text>
              <Text className="text-ink/60 text-xs">An evening nudge if you haven&apos;t played yet</Text>
            </View>
            <Switch
              value={reminders}
              onValueChange={toggleReminders}
              trackColor={{ true: colors.brand, false: colors.border }}
            />
          </View>
        )}

        <Button label="Start over as new player" variant="secondary" onPress={confirmSignOut} />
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

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View className="flex-1 bg-white rounded-2xl p-4 items-center border border-surface-border">
      <Text className="text-ink text-xl font-bold">{value}</Text>
      <Text className="text-ink/60 text-xs mt-0.5 text-center">{label}</Text>
    </View>
  );
}
