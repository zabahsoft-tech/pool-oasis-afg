import { useTranslation } from "react-i18next";
import zsoftLogo from "@/assets/zsoft-logo.png.asset.json";

export function DeveloperCredit() {
  const { t } = useTranslation();
  return (
    <a href="https://zsoft.af" target="_blank" rel="noopener noreferrer"
      className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-lg px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
      <span className="flex h-7 w-9 shrink-0 items-center justify-center rounded-md bg-white p-1">
        <img src={zsoftLogo.url} alt="ZSoft" className="h-full w-full object-contain" />
      </span>
      <span>{t("platformFooter.developedBy")} <bdi className="font-semibold text-foreground">zsoft.af</bdi></span>
    </a>
  );
}