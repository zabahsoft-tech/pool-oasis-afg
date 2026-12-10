import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, Settings2, Waves, LineChart, Users, Wallet, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "./Reveal";

export function DashboardMock() {
  const { t } = useTranslation();
  const bars = [38, 52, 44, 70, 62, 88, 76];
  return (
    <div className="relative animate-mk-float">
      <div aria-hidden className="absolute -inset-8 rounded-[2.5rem] bg-gradient-to-br from-primary/30 via-chart-2/20 to-transparent blur-3xl" />
      <div className="relative rounded-3xl border bg-card/90 backdrop-blur shadow-[var(--shadow-elevated)] p-5">
        <div className="flex items-center justify-between">
          <div className="flex gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-destructive/70" /><span className="h-2.5 w-2.5 rounded-full bg-chart-3" /><span className="h-2.5 w-2.5 rounded-full bg-chart-2" /></div>
          <span className="text-xs text-muted-foreground">{t("marketing.mock.today")}</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Stat icon={Wallet} label={t("marketing.mock.revenue")} value="48,250" />
          <Stat icon={Users} label={t("marketing.mock.visitors")} value="126" />
        </div>
        <div className="mt-4 flex h-32 items-end gap-2 rounded-2xl bg-muted/60 p-3">
          {bars.map((h, i) => (
            <div key={i} className="flex-1 rounded-t-md bg-gradient-to-t from-primary to-chart-2 animate-mk-bar" style={{ height: `${h}%`, animationDelay: `${300 + i * 90}ms` }} />
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="flex items-center gap-2 rounded-xl border px-3 py-2"><span className="relative flex h-2.5 w-2.5"><span className="absolute inset-0 rounded-full bg-chart-2 animate-ping" /><span className="relative h-2.5 w-2.5 rounded-full bg-chart-2" /></span>{t("marketing.mock.shift")}</div>
          <div className="flex items-center gap-2 rounded-xl border px-3 py-2"><KeyRound className="h-4 w-4 text-primary" />{t("marketing.mock.lockers")} <bdi className="ms-auto font-semibold">34/40</bdi></div>
        </div>
      </div>
    </div>
  );
}
function Stat({ icon: Icon, label, value }: { icon: typeof Wallet; label: string; value: string }) {
  return (
    <div className="rounded-2xl border p-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground"><Icon className="h-3.5 w-3.5 text-primary" />{label}</div>
      <bdi className="mt-1 block font-display text-2xl font-bold">{value}</bdi>
    </div>
  );
}

export function StatsBand() {
  const { t } = useTranslation();
  const items = [["120+", "pools"], ["1M+", "visits"], ["3", "languages"], ["99.9%", "uptime"]] as const;
  return (
    <section className="max-w-6xl mx-auto px-6 py-10">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 rounded-3xl border bg-card/60 backdrop-blur p-6">
        {items.map(([v, k], i) => (
          <Reveal key={k} delay={i * 90} className="text-center">
            <bdi className="block font-display text-3xl md:text-4xl font-bold mk-gradient-text">{v}</bdi>
            <div className="mt-1 text-sm text-muted-foreground">{t(`marketing.stats.${k}`)}</div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function HowItWorks() {
  const { t } = useTranslation();
  const steps = [[Settings2, "s1"], [Waves, "s2"], [LineChart, "s3"]] as const;
  return (
    <section className="max-w-6xl mx-auto px-6 py-20">
      <Reveal className="text-center max-w-2xl mx-auto">
        <div className="text-xs font-semibold uppercase tracking-wider text-primary">{t("marketing.how.eyebrow")}</div>
        <h2 className="mt-3 font-display text-3xl md:text-4xl font-bold">{t("marketing.how.title")}</h2>
      </Reveal>
      <div className="relative mt-14 grid gap-6 md:grid-cols-3">
        <div aria-hidden className="hidden md:block absolute top-8 inset-x-[16%] h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />
        {steps.map(([Icon, k], i) => (
          <Reveal key={k} delay={i * 140} className="relative text-center">
            <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl text-primary-foreground shadow-[var(--shadow-glow)]" style={{ background: "var(--gradient-primary)" }}>
              <Icon className="h-7 w-7" />
              <bdi className="absolute -top-2 -end-2 h-6 w-6 rounded-full bg-background text-foreground text-xs font-bold border flex items-center justify-center">{i + 1}</bdi>
            </div>
            <h3 className="mt-5 font-display text-xl font-semibold">{t(`marketing.how.${k}t`)}</h3>
            <p className="mt-2 text-muted-foreground">{t(`marketing.how.${k}d`)}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function CtaBand() {
  const { t } = useTranslation();
  return (
    <section className="max-w-6xl mx-auto px-6 py-16">
      <Reveal>
        <div className="relative overflow-hidden rounded-[2rem] p-10 md:p-16 text-center text-primary-foreground shadow-[var(--shadow-elevated)]" style={{ background: "var(--gradient-primary)" }}>
          <div aria-hidden className="absolute -top-20 -start-20 h-64 w-64 rounded-full bg-primary-foreground/10 blur-2xl animate-mk-blob" />
          <div aria-hidden className="absolute -bottom-24 -end-10 h-72 w-72 rounded-full bg-primary-foreground/10 blur-2xl animate-mk-blob [animation-delay:-8s]" />
          <h2 className="relative font-display text-3xl md:text-5xl font-bold">{t("marketing.cta.title")}</h2>
          <p className="relative mt-4 text-lg opacity-90">{t("marketing.cta.subtitle")}</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Button size="lg" variant="secondary" asChild className="rounded-full group">
              <Link to="/signup-pool">{t("marketing.cta.primary")}<ArrowRight className="ms-1 h-4 w-4 transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" /></Link>
            </Button>
            <Button size="lg" variant="outline" asChild className="rounded-full bg-transparent border-primary-foreground/40 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
              <Link to="/contact">{t("marketing.cta.secondary")}</Link>
            </Button>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
