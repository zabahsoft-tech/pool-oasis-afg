/**
 * Decorative pool-tile mosaic background using SVG <pattern>.
 * Inherits color via currentColor — set via `colorClassName` (text-*).
 */
export function PoolTilePattern({
  className = "",
  colorClassName = "text-primary",
  opacity = 0.06,
}: {
  className?: string;
  colorClassName?: string;
  opacity?: number;
}) {
  const id = "pool-tile-" + Math.random().toString(36).slice(2, 8);
  return (
    <svg
      aria-hidden
      className={`pointer-events-none absolute inset-0 w-full h-full ${colorClassName} ${className}`}
      style={{ opacity }}
    >
      <defs>
        <pattern id={id} width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect x="2" y="2" width="36" height="36" rx="6" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="20" cy="20" r="1.5" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
