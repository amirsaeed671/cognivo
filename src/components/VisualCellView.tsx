import type { ColorName, Shape, VisualCell } from "@/generators/visualPatterns";
import { colors } from "@/constants/theme";
import { Icon, type IconName } from "./ui/Icon";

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
    return (
      <div
        role="img"
        aria-label={describeCell(cell)}
        style={{ width: size, height: size, padding: 3, gap: 2 }}
        className="grid shrink-0 grid-cols-3 grid-rows-3 rounded-xl border-2 border-surface-border bg-surface-card"
      >
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="flex items-center justify-center rounded-[3px] bg-surface">
            {cell.dots.includes(i) && (
              <div className="rounded-full" style={{ width: "60%", height: "60%", backgroundColor: tint }} />
            )}
          </div>
        ))}
      </div>
    );
  }

  const iconSize = Math.round(size * iconScale(cell.count));
  const name = cell.filled ? ICONS[cell.shape].solid : ICONS[cell.shape].outline;
  return (
    <div
      role="img"
      aria-label={describeCell(cell)}
      style={{ width: size, height: size }}
      className="flex shrink-0 flex-wrap content-center items-center justify-center rounded-xl border-2 border-surface-border bg-surface-card"
    >
      {Array.from({ length: cell.count }, (_, i) => (
        <Icon
          key={i}
          name={name}
          size={iconSize}
          color={tint}
          style={{ transform: `rotate(${cell.rotation}deg)`, margin: cell.count > 1 ? 1 : 0 }}
        />
      ))}
    </div>
  );
}

/** The sequence shown in the question card, followed by a "?" tile. */
export function VisualSequence({ cells, size = 52 }: { cells: VisualCell[]; size?: number }) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
      {cells.map((cell, i) => (
        <VisualCellView key={i} cell={cell} size={size} />
      ))}
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center rounded-xl border-2 border-dashed border-brand bg-brand-light"
        aria-label="Missing tile"
      >
        <span className="text-2xl font-bold text-brand-ink">?</span>
      </div>
    </div>
  );
}
