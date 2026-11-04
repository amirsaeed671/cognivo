/** Circular activity indicator (stand-in for React Native's ActivityIndicator). */
export function Spinner({ size = 22, color = "currentColor", className = "" }: { size?: number; color?: string; className?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block rounded-full border-[3px] border-current border-t-transparent ${className}`}
      style={{ width: size, height: size, color, animation: "spin 0.8s linear infinite" }}
    />
  );
}
