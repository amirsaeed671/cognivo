import { useRef, useState } from "react";
import { Modal, View, Text, Pressable, PixelRatio, Platform, Share, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";

import { ShareCard, shareCardText, type ShareCardData } from "./ShareCard";
import { Button } from "./ui/Button";
import { CARD_THEMES, useColors, type CardThemeKey } from "@/constants/theme";
import { useUpdateProfile } from "@/lib/queries";
import { useHasFullAccess } from "@/lib/supporter";
import { track } from "@/lib/analytics";

type ShareSheetProps = {
  visible: boolean;
  onClose: () => void;
  data: ShareCardData;
  theme: CardThemeKey;
  isSupporter: boolean;
};

/**
 * Preview of the share card with a theme picker (non-classic themes are a
 * supporter perk), then capture → native share sheet. Falls back to sharing
 * the Wordle-style text where file sharing isn't available (web).
 */
export function ShareSheet({ visible, onClose, data, theme: initialTheme, isSupporter }: ShareSheetProps) {
  const colors = useColors();
  const cardRef = useRef<View>(null);
  const [theme, setTheme] = useState<CardThemeKey>(initialTheme);
  const [busy, setBusy] = useState(false);
  const updateProfile = useUpdateProfile();
  const themesUnlocked = useHasFullAccess() || isSupporter;

  const pickTheme = (key: CardThemeKey) => {
    if (key !== "classic" && !themesUnlocked) {
      Alert.alert("Supporter theme", "Unlock all card themes with Supporter on your Profile tab.");
      return;
    }
    setTheme(key);
    updateProfile.mutate({ card_theme: key });
  };

  const share = async () => {
    setBusy(true);
    try {
      const canShareFiles = Platform.OS !== "web" && (await Sharing.isAvailableAsync());
      if (canShareFiles && cardRef.current) {
        const pixelRatio = PixelRatio.get();
        const uri = await captureRef(cardRef, {
          format: "png",
          quality: 1,
          result: "tmpfile",
          width: 1080 / pixelRatio,
          height: 1920 / pixelRatio,
        });
        await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Share your result", UTI: "public.png" });
        track("share", { kind: "image", title: data.title });
      } else {
        await Share.share({ message: shareCardText(data) });
        track("share", { kind: "text", title: data.title });
      }
    } catch (e) {
      // Fall back to text so the share loop never dead-ends.
      await Share.share({ message: shareCardText(data) }).catch(() => {});
      console.warn("Image share failed", e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView className="flex-1 bg-surface" edges={["top", "bottom"]}>
        <View className="flex-row items-center justify-between px-5 pt-3 pb-2">
          <Text className="text-ink text-lg font-bold">Share your result</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close">
            <Ionicons name="close" size={26} color={colors.ink} />
          </Pressable>
        </View>

        <View className="flex-1 items-center justify-center">
          <ShareCard ref={cardRef} data={data} theme={theme} />
        </View>

        <View className="flex-row justify-center gap-3 mb-4">
          {(Object.keys(CARD_THEMES) as CardThemeKey[]).map((key) => {
            const locked = key !== "classic" && !themesUnlocked;
            return (
              <Pressable
                key={key}
                onPress={() => pickTheme(key)}
                accessibilityLabel={`${CARD_THEMES[key].label} theme${locked ? " (supporter)" : ""}`}
                className={`w-11 h-11 rounded-full items-center justify-center border-4 ${
                  theme === key ? "border-ink" : "border-surface-border"
                }`}
                style={{ backgroundColor: CARD_THEMES[key].bg }}
              >
                {locked && <Ionicons name="lock-closed" size={14} color="#FFFFFF" />}
              </Pressable>
            );
          })}
        </View>

        <View className="px-5 pb-4">
          <Button
            label="Share"
            onPress={share}
            loading={busy}
            icon={<Ionicons name="share-social" size={18} color="#FFFFFF" />}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}
