import { View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import type { ColorName, Shape, VisualCell } from "@/generators/visualPatterns";
import { colors } from "@/constants/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

const PALETTE: Record<ColorName, string> = {
  purple: colors.brand,
  amber: colors.reward,
  green: colors.correctDark,
  red: colors.incorrect,
};

const ICONS: Record<Shape, { solid: IconName; outline: IconName }> = {
  arrow: { solid: "arrow-up", outline: "arrow-up-outline" },
  triangle: { solid: "triangle", outline: "triangle-outline" },
  square: { solid: "square", outline: "square-outline" },
  ellipse: { solid: "ellipse", outline: "ellipse-outline" },
  star: { solid: "star", outline: "star-outline" },
  heart: { solid: "heart", outline: "heart-outline" },
  diamond: { solid: "diamond", outline: "diamond-outline" },
};

/** Icon size relative to the tile, shrinking as more shapes share it. */
function iconScale(count: number): number {
  if (count === 1) return 0.62;
  if (count === 2) return 0.4;
  if (count <= 4) return 0.34;
  return 0.27;
}

/** One tile of a visual pattern question, drawn from generator data. */
export function VisualCellView({ cell, size = 56 }: { cell: VisualCell; size?: number }) {
  const tint = PALETTE[cell.color];

  if (cell.kind === "grid") {
    const square = (size - 10) / 3;
    return (
      <View
        style={{ width: size, height: size, padding: 3, gap: 2 }}
        className="bg-white rounded-xl border-2 border-surface-border flex-row flex-wrap"
      >
        {Array.from({ length: 9 }, (_, i) => (
          <View
            key={i}
            style={{ width: square, height: square }}
            className="rounded-[3px] bg-surface items-center justify-center"
          >
            {cell.dots.includes(i) && (
              <View style={{ width: square * 0.6, height: square * 0.6, borderRadius: square, backgroundColor: tint }} />
            )}
          </View>
        ))}
      </View>
    );
  }

  const iconSize = Math.round(size * iconScale(cell.count));
  const name = cell.filled ? ICONS[cell.shape].solid : ICONS[cell.shape].outline;
  return (
    <View
      style={{ width: size, height: size }}
      className="bg-white rounded-xl border-2 border-surface-border flex-row flex-wrap items-center justify-center content-center"
    >
      {Array.from({ length: cell.count }, (_, i) => (
        <Ionicons
          key={i}
          name={name}
          size={iconSize}
          color={tint}
          style={{ transform: [{ rotate: `${cell.rotation}deg` }], margin: cell.count > 1 ? 1 : 0 }}
        />
      ))}
    </View>
  );
}

/** The sequence shown in the question card, followed by a "?" tile. */
export function VisualSequence({ cells, size = 52 }: { cells: VisualCell[]; size?: number }) {
  return (
    <View className="flex-row flex-wrap items-center justify-center gap-2 mt-4">
      {cells.map((cell, i) => (
        <VisualCellView key={i} cell={cell} size={size} />
      ))}
      <View
        style={{ width: size, height: size }}
        className="rounded-xl border-2 border-dashed border-brand items-center justify-center bg-brand-light"
      >
        <Text className="text-brand-dark text-2xl font-bold">?</Text>
      </View>
    </View>
  );
}
