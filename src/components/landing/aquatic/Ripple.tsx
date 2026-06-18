export function Ripple({ className = "", size = 120 }: { className?: string; size?: number }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute ${className}`}
      style={{ width: size, height: size }}
    >
      <span className="absolute inset-0 rounded-full border border-primary/40 animate-ripple" style={{ animationDelay: "0s" }} />
      <span className="absolute inset-0 rounded-full border border-primary/30 animate-ripple" style={{ animationDelay: "1.2s" }} />
      <span className="absolute inset-0 rounded-full border border-primary/20 animate-ripple" style={{ animationDelay: "2.4s" }} />
    </span>
  );
}
