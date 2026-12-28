import { useTranslation } from "react-i18next";
import { QRCodeSVG } from "qrcode.react";
import { ArrowUpRight, MonitorDown, Newspaper, PlayCircle, ScanLine, Send } from "lucide-react";
import type { LandingContent } from "@/lib/landing/types";
import { pickText } from "@/lib/landing/text";
import { telegramChannelUrl, telegramHandle } from "@/lib/websiteContact";

/** Telegram channel invitation with a scannable QR code. Hidden until a valid channel link is published. */
export function TelegramChannel({ data, lang, compact = false }: { data: LandingContent["telegram"] | undefined; lang: string; compact?: boolean }) {
  const { t } = useTranslation();
  const url = telegramChannelUrl(data?.url);
  if (!data?.enabled || !url) return null;
  const handle = telegramHandle(url);
  const points = [
    { icon: MonitorDown, title: t("telegramChannel.desktopTitle"), text: t("telegramChannel.desktopText") },
    { icon: PlayCircle, title: t("telegramChannel.videosTitle"), text: t("telegramChannel.videosText") },
    { icon: Newspaper, title: t("telegramChannel.newsTitle"), text: t("telegramChannel.newsText") },
  ];
  return (
    <section aria-labelledby="telegram-channel-title" className={`mx-auto px-6 ${compact ? "max-w-5xl pb-10" : "max-w-6xl py-16"}`}>
      <div className="relative overflow-hidden rounded-[2rem] text-primary-foreground shadow-[var(--shadow-elevated)]" style={{ background: "var(--gradient-primary)" }}>
        <div aria-hidden className="absolute -top-24 -end-16 h-72 w-72 rounded-full bg-primary-foreground/10 blur-2xl" />
        <div aria-hidden className="absolute -bottom-28 -start-20 h-80 w-80 rounded-full bg-primary-foreground/10 blur-3xl" />
        <div className={`relative grid items-center gap-10 p-7 sm:p-10 ${compact ? "lg:grid-cols-[1fr_auto]" : "lg:grid-cols-[1.25fr_auto] lg:p-14"}`}>
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-primary-foreground/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider ring-1 ring-primary-foreground/25">
              <Send aria-hidden className="h-3.5 w-3.5" />{t("telegramChannel.badge")}
            </div>
            <h2 id="telegram-channel-title" className={`mt-4 font-display font-bold tracking-tight ${compact ? "text-2xl sm:text-3xl" : "text-3xl md:text-4xl"}`}>{pickText(data.title, lang)}</h2>
            {pickText(data.subtitle, lang) && <p className="mt-3 max-w-xl leading-relaxed opacity-90">{pickText(data.subtitle, lang)}</p>}
            <ul className={`mt-7 grid gap-3 ${compact ? "sm:grid-cols-3" : "sm:grid-cols-3"}`}>
              {points.map((p) => (
                <li key={p.title} className="rounded-2xl bg-primary-foreground/10 p-4 ring-1 ring-primary-foreground/15 backdrop-blur-sm">
                  <p.icon aria-hidden className="h-5 w-5" />
                  <div className="mt-2.5 text-sm font-semibold">{p.title}</div>
                  <p className="mt-1 text-xs leading-relaxed opacity-85">{p.text}</p>
                </li>
              ))}
            </ul>
            <a href={url} target="_blank" rel="noopener noreferrer"
              className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary-foreground px-6 py-2.5 text-sm font-semibold text-primary transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-primary">
              <Send aria-hidden className="h-4 w-4" />{t("telegramChannel.open")}<ArrowUpRight aria-hidden className="h-4 w-4 rtl:-scale-x-100" />
            </a>
          </div>
          <div className="mx-auto flex w-full max-w-[17rem] flex-col items-center">
            <a href={url} target="_blank" rel="noopener noreferrer" aria-label={t("telegramChannel.open")}
              className="block rounded-3xl p-4 shadow-xl ring-1 ring-primary-foreground/30 transition-transform hover:scale-[1.02]" style={{ background: "#ffffff" }}>
              <QRCodeSVG value={url} size={208} level="M" marginSize={1} fgColor="#0f172a" bgColor="#ffffff" title={t("telegramChannel.qrAlt")} className="h-auto w-full max-w-[13rem]" />
            </a>
            <div className="mt-4 flex items-center gap-2 text-sm font-medium"><ScanLine aria-hidden className="h-4 w-4" />{t("telegramChannel.scan")}</div>
            {handle && <bdi dir="ltr" className="mt-1 text-sm opacity-85">{handle}</bdi>}
          </div>
        </div>
      </div>
    </section>
  );
}
