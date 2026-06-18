type Props = {
  flip?: boolean;
  className?: string;
  /** tailwind color class for the fill, e.g. "text-background" */
  colorClassName?: string;
};

/**
 * Layered SVG wave divider. Uses currentColor so the fill follows
 * the text color set via `colorClassName` (a Tailwind text-* token).
 */
export function WaveDivider({ flip = false, className = "", colorClassName = "text-background" }: Props) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none w-full overflow-hidden leading-[0] ${colorClassName} ${className}`}
      style={{ transform: flip ? "rotate(180deg)" : undefined }}
    >
      <svg
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        className="w-full h-[60px] md:h-[90px] block"
      >
        <path
          d="M0,64 C240,112 480,16 720,48 C960,80 1200,112 1440,64 L1440,120 L0,120 Z"
          fill="currentColor"
          opacity="0.35"
        />
        <path
          d="M0,80 C240,40 480,112 720,80 C960,48 1200,16 1440,80 L1440,120 L0,120 Z"
          fill="currentColor"
          opacity="0.6"
        />
        <path
          d="M0,96 C240,72 480,120 720,96 C960,72 1200,120 1440,96 L1440,120 L0,120 Z"
          fill="currentColor"
        />
      </svg>
    </div>
  );
}
