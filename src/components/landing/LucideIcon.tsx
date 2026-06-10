import * as Icons from "lucide-react";
import { Waves } from "lucide-react";

export function LucideIcon({ name, className }: { name: string; className?: string }) {
  const Cmp = (Icons as any)[name] as React.ComponentType<{ className?: string }> | undefined;
  if (!Cmp) return <Waves className={className} />;
  return <Cmp className={className} />;
}
