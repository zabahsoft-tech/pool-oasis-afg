import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { LandingContent } from "@/lib/landing/types";
import { pickText } from "@/lib/landing/text";
import { Check } from "lucide-react";
import { PoolTilePattern } from "./aquatic/PoolTilePattern";
import { WaterDrop } from "./aquatic/WaterDrop";
import { isPaidCatalogPlan } from "@/lib/planCatalog";

type Plan = {
  id: string;
  name: string;
  monthly_fee: number | null;
  features: any;
  code: string;
};

export function Pricing({ data, lang }: { data: LandingContent["pricing"]; lang: string }) {
  const [plans, setPlans] = useState<Plan[]>([]);

  useEffect(() => {
    supabase.from("plans").select("id, name, monthly_fee, features, code")
      .is("archived_at", null)
      .order("monthly_fee")
      .then(({ data }) => setPlans(((data as Plan[]) || []).filter(isPaidCatalogPlan)));
  }, []);

  if (!data.enabled) return null;

  const visible = data.visiblePlanIds.length
    ? data.visiblePlanIds.map((id) => plans.find((p) => p.id === id)).filter(Boolean) as Plan[]
    : plans;

  return (
    <section id="pricing" className="relative max-w-6xl mx-auto px-6 py-16">
      <PoolTilePattern colorClassName="text-primary" opacity={0.04} />
      <div className="relative text-center max-w-2xl mx-auto">
        <h2 className="text-3xl md:text-4xl font-bold">{pickText(data.title, lang)}</h2>
        <p className="mt-3 text-muted-foreground">{pickText(data.subtitle, lang)}</p>
      </div>
      {visible.length === 0 ? (
        <div className="relative mt-8 text-center text-sm text-muted-foreground">No plans available yet.</div>
      ) : (
        <div className="relative mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          {visible.map((p) => {
            const highlighted = data.highlightedPlanId === p.id;
            return (
              <div
                key={p.id}
                className={`relative overflow-hidden rounded-2xl border p-6 transition-all ${
                  highlighted
                    ? "border-primary shadow-2xl ring-2 ring-primary/30 bg-gradient-to-b from-primary/5 to-card scale-[1.02]"
                    : "bg-card shadow-sm hover:shadow-md"
                }`}
              >
                {highlighted && (
                  <WaterDrop className="absolute -top-2 -right-2 text-primary/30 rotate-12" size={56} />
                )}
                <div className="font-semibold text-lg">{p.name}</div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-4xl font-bold">{p.monthly_fee ?? 0}</span>
                  <span className="text-muted-foreground text-sm">AFN /mo</span>
                </div>
                <ul className="mt-6 space-y-2 text-sm">
                  {(Array.isArray(p.features) ? p.features : []).map((f: any, i: number) => (
                    <li key={i} className="flex gap-2"><Check className="h-4 w-4 text-primary shrink-0 mt-0.5" /><span>{String(f)}</span></li>
                  ))}
                </ul>
                <Button asChild className="mt-6 w-full" variant={highlighted ? "default" : "outline"}>
                  <Link to="/signup-pool">Get started</Link>
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
