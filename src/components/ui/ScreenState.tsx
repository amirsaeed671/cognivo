import { View, Text, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { Button } from "./Button";
import { useColors } from "@/constants/theme";

/** Full-screen spinner. */
export function LoadingScreen({ label }: { label?: string }) {
  const colors = useColors();
  return (
    <SafeAreaView className="flex-1 bg-surface items-center justify-center">
      <ActivityIndicator size="large" color={colors.brand} />
      {label ? <Text className="text-ink/60 text-sm mt-3">{label}</Text> : null}
    </SafeAreaView>
  );
}

/** Full-screen message with an optional action, for errors and empty states. */
export function MessageScreen({
  icon = "alert-circle",
  title,
  body,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}: {
  icon?: ComponentProps<typeof Ionicons>["name"];
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  const colors = useColors();
  return (
    <SafeAreaView className="flex-1 bg-surface">
      <View className="flex-1 items-center justify-center px-8">
        <View className="w-16 h-16 rounded-full bg-brand-light items-center justify-center mb-4">
          <Ionicons name={icon} size={30} color={colors.brandInk} />
        </View>
        <Text className="text-ink text-xl font-bold text-center mb-2">{title}</Text>
        {body ? <Text className="text-ink/60 text-sm text-center leading-5 mb-6">{body}</Text> : null}
        <View className="w-full gap-3">
          {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} /> : null}
          {secondaryLabel && onSecondary ? (
            <Button label={secondaryLabel} onPress={onSecondary} variant="secondary" />
          ) : null}
        </View>
      </View>
    </SafeAreaView>
  );
}
