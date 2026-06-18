type Bubble = { left: string; size: number; delay: string; duration: string; drift: string; opacity: number };

const DEFAULT_BUBBLES: Bubble[] = [
  { left: "8%",  size: 14, delay: "0s",   duration: "9s",  drift: "8px",  opacity: 0.35 },
  { left: "18%", size: 8,  delay: "1.4s", duration: "7s",  drift: "-6px", opacity: 0.45 },
  { left: "30%", size: 22, delay: "0.6s", duration: "11s", drift: "12px", opacity: 0.25 },
  { left: "44%", size: 6,  delay: "2.2s", duration: "6s",  drift: "-4px", opacity: 0.5  },
  { left: "58%", size: 18, delay: "1.0s", duration: "10s", drift: "10px", opacity: 0.3  },
  { left: "70%", size: 10, delay: "3.0s", duration: "8s",  drift: "-9px", opacity: 0.4  },
  { left: "82%", size: 26, delay: "0.3s", duration: "12s", drift: "14px", opacity: 0.22 },
  { left: "92%", size: 7,  delay: "2.6s", duration: "7.5s", drift: "-5px", opacity: 0.45 },
];

export function BubbleField({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {DEFAULT_BUBBLES.map((b, i) => (
        <span
          key={i}
          className="absolute bottom-0 rounded-full bg-primary/40 ring-1 ring-primary/20 animate-float-bubble"
          style={{
            left: b.left,
            width: b.size,
            height: b.size,
            opacity: b.opacity,
            animationDelay: b.delay,
            animationDuration: b.duration,
            // @ts-expect-error CSS var
            "--drift": b.drift,
          }}
        />
      ))}
    </div>
  );
}
