import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { LandingContent } from "@/lib/landing/types";
import { pickText } from "@/lib/landing/text";
import { Check } from "lucide-react";

type Plan = {
  id: string;
  name: string;
  price_monthly: number | null;
  price_yearly: number | null;
  features: string[] | null;
  currency: string | null;
};

export function Pricing({ data, lang }: { data: LandingContent["pricing"]; lang: string }) {
  const [plans, setPlans] = useState<Plan[]>([]);

  useEffect(() => {
    supabase.from("plans").select("id, name, price_monthly, price_yearly, features, currency")
      .eq("is_active", true)
      .then(({ data }) => setPlans((data as any) || []));
  }, []);

  if (!data.enabled) return null;

  const visible = data.visiblePlanIds.length
    ? data.visiblePlanIds.map((id) => plans.find((p) => p.id === id)).filter(Boolean) as Plan[]
    : plans;

  return (
    <section id="pricing" className="max-w-6xl mx-auto px-6 py-16">
      <div className="text-center max-w-2xl mx-auto">
        <h2 className="text-3xl md:text-4xl font-bold">{pickText(data.title, lang)}</h2>
        <p className="mt-3 text-muted-foreground">{pickText(data.subtitle, lang)}</p>
      </div>
      {visible.length === 0 ? (
        <div className="mt-8 text-center text-sm text-muted-foreground">No plans available yet.</div>
      ) : (
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          {visible.map((p) => {
            const highlighted = data.highlightedPlanId === p.id;
            return (
              <div
                key={p.id}
                className={`rounded-2xl border p-6 ${highlighted ? "border-primary shadow-xl ring-2 ring-primary/20 bg-card" : "bg-card shadow-sm"}`}
              >
                <div className="font-semibold text-lg">{p.name}</div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-4xl font-bold">{p.price_monthly ?? 0}</span>
                  <span className="text-muted-foreground text-sm">{p.currency || "AFN"} /mo</span>
                </div>
                <ul className="mt-6 space-y-2 text-sm">
                  {(p.features || []).map((f, i) => (
                    <li key={i} className="flex gap-2"><Check className="h-4 w-4 text-primary shrink-0 mt-0.5" /><span>{f}</span></li>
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
