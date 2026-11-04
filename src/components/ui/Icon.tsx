import type { CSSProperties } from "react";
import type { IconType } from "react-icons";
import {
  IoAlertCircle,
  IoArrowBack,
  IoArrowUp,
  IoArrowUpOutline,
  IoCalculator,
  IoChatbubbles,
  IoCheckmark,
  IoCheckmarkCircle,
  IoCheckmarkDoneCircle,
  IoChevronForward,
  IoClose,
  IoCloudOffline,
  IoCloudUploadOutline,
  IoConstruct,
  IoDiamond,
  IoDiamondOutline,
  IoEllipse,
  IoEllipseOutline,
  IoExtensionPuzzle,
  IoFlagOutline,
  IoFlame,
  IoFlash,
  IoGameController,
  IoGrid,
  IoGridOutline,
  IoHeart,
  IoHeartOutline,
  IoHome,
  IoHourglass,
  IoLibrary,
  IoLink,
  IoLockClosed,
  IoMedal,
  IoPencil,
  IoPeople,
  IoPerson,
  IoPersonCircleOutline,
  IoPlay,
  IoPulse,
  IoRefresh,
  IoRefreshCircle,
  IoShapes,
  IoShareOutline,
  IoShareSocial,
  IoShieldCheckmarkOutline,
  IoSparkles,
  IoSpeedometer,
  IoSquare,
  IoSquareOutline,
  IoStar,
  IoStarOutline,
  IoStatsChart,
  IoTimerOutline,
  IoTrendingDown,
  IoTrendingUp,
  IoTriangle,
  IoTriangleOutline,
  IoTrophy,
  IoTrophyOutline,
} from "react-icons/io5";

/**
 * Ionicons by name (same names the app used on mobile), drawn as inline SVG
 * via react-icons. Only the icons listed here end up in the bundle.
 */
const ICONS = {
  "alert-circle": IoAlertCircle,
  "arrow-back": IoArrowBack,
  "arrow-up": IoArrowUp,
  "arrow-up-outline": IoArrowUpOutline,
  "calculator": IoCalculator,
  "chatbubbles": IoChatbubbles,
  "checkmark": IoCheckmark,
  "checkmark-circle": IoCheckmarkCircle,
  "checkmark-done-circle": IoCheckmarkDoneCircle,
  "chevron-forward": IoChevronForward,
  "close": IoClose,
  "cloud-offline": IoCloudOffline,
  "cloud-upload-outline": IoCloudUploadOutline,
  "construct": IoConstruct,
  "diamond": IoDiamond,
  "diamond-outline": IoDiamondOutline,
  "ellipse": IoEllipse,
  "ellipse-outline": IoEllipseOutline,
  "extension-puzzle": IoExtensionPuzzle,
  "flag-outline": IoFlagOutline,
  "flame": IoFlame,
  "flash": IoFlash,
  "game-controller": IoGameController,
  "grid": IoGrid,
  "grid-outline": IoGridOutline,
  "heart": IoHeart,
  "heart-outline": IoHeartOutline,
  "home": IoHome,
  "hourglass": IoHourglass,
  "library": IoLibrary,
  "link": IoLink,
  "lock-closed": IoLockClosed,
  "medal": IoMedal,
  "pencil": IoPencil,
  "people": IoPeople,
  "person": IoPerson,
  "person-circle-outline": IoPersonCircleOutline,
  "play": IoPlay,
  "pulse": IoPulse,
  "refresh": IoRefresh,
  "refresh-circle": IoRefreshCircle,
  "shapes": IoShapes,
  "share-outline": IoShareOutline,
  "share-social": IoShareSocial,
  "shield-checkmark-outline": IoShieldCheckmarkOutline,
  "sparkles": IoSparkles,
  "speedometer": IoSpeedometer,
  "square": IoSquare,
  "square-outline": IoSquareOutline,
  "star": IoStar,
  "star-outline": IoStarOutline,
  "stats-chart": IoStatsChart,
  "timer-outline": IoTimerOutline,
  "trending-down": IoTrendingDown,
  "trending-up": IoTrendingUp,
  "triangle": IoTriangle,
  "triangle-outline": IoTriangleOutline,
  "trophy": IoTrophy,
  "trophy-outline": IoTrophyOutline,
} satisfies Record<string, IconType>;

export type IconName = keyof typeof ICONS;

type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
  className?: string;
  style?: CSSProperties;
  /** Accessible name; omit for decorative icons (hidden from screen readers). */
  label?: string;
};

export function Icon({ name, size = 24, color, className, style, label }: IconProps) {
  const Component = ICONS[name];
  return (
    <Component
      size={size}
      color={color}
      className={className}
      style={{ flexShrink: 0, ...style }}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    />
  );
}
