export function WaterDrop({ className = "", size = 24 }: { className?: string; size?: number }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 32"
      width={size}
      height={(size * 32) / 24}
      className={className}
      fill="currentColor"
    >
      <path d="M12 1 C12 1 2 14 2 21 a10 10 0 0 0 20 0 C22 14 12 1 12 1 Z" />
      <ellipse cx="8.5" cy="20" rx="2.4" ry="3.2" fill="white" opacity="0.35" />
    </svg>
  );
}
