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

const DIRECTIONS = ["up", "up-right", "right", "down-right", "down", "down-left", "left", "up-left"];
const GRID_NAMES = ["top-left", "top", "top-right", "left", "centre", "right", "bottom-left", "bottom", "bottom-right"];

/** Spoken description of a tile for screen readers. */
export function describeCell(cell: VisualCell): string {
  if (cell.kind === "grid") {
    return `${cell.color} dot${cell.dots.length > 1 ? "s" : ""} at ${cell.dots.map((d) => GRID_NAMES[d]).join(" and ")}`;
  }
  const fill = cell.filled ? "" : "outlined ";
  if (cell.shape === "arrow") return `${cell.color} arrow pointing ${DIRECTIONS[Math.round(cell.rotation / 45) % 8]}`;
  const rotated = cell.rotation % 360 ? ` turned ${cell.rotation}°` : "";
  return `${cell.count} ${fill}${cell.color} ${cell.shape}${cell.count > 1 ? "s" : ""}${rotated}`;
}

/** One tile of a visual pattern question, drawn from generator data. */
export function VisualCellView({ cell, size = 56 }: { cell: VisualCell; size?: number }) {
  const tint = PALETTE[cell.color];

  if (cell.kind === "grid") {
    const square = (size - 10) / 3;
    return (
      <View
        accessible
        accessibilityLabel={describeCell(cell)}
        style={{ width: size, height: size, padding: 3, gap: 2 }}
        className="bg-surface-card rounded-xl border-2 border-surface-border flex-row flex-wrap"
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
      accessible
      accessibilityLabel={describeCell(cell)}
      style={{ width: size, height: size }}
      className="bg-surface-card rounded-xl border-2 border-surface-border flex-row flex-wrap items-center justify-center content-center"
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
        <Text className="text-brand-ink text-2xl font-bold">?</Text>
      </View>
    </View>
  );
}
