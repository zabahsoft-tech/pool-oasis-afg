import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Sparkles, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useDocsStore } from "@/lib/docs/store";
import { DOC_PRESETS, type DocPreset } from "@/lib/docs/presets";
import { sampleContextFor } from "@/lib/docs/variables";
import { renderTemplate } from "@/lib/docs/render";
import { useAuth } from "@/lib/auth/AuthContext";

/**
 * Modern, ready-to-use template gallery. Clicking a card creates a new
 * tenant/global template with the preset's HTML, CSS and paper size, then
 * loads it into the editor for further tweaks.
 */
export default function TemplateGallery() {
  const { t, i18n } = useTranslation();
  const { tenant } = useAuth();
  const store = useDocsStore();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [kindFilter, setKindFilter] = useState<string>("all");

  const list = useMemo(() => {
    return DOC_PRESETS.filter((p) =>
      kindFilter === "all" ? true : p.kind === kindFilter,
    ).filter((p) =>
      !q.trim()
        ? true
        : (p.name + " " + p.tagline).toLowerCase().includes(q.toLowerCase()),
    );
  }, [q, kindFilter]);

  const kinds = Array.from(new Set(DOC_PRESETS.map((p) => p.kind)));

  const apply = async (p: DocPreset) => {
    try {
      const id = await store.applyPreset({
        kind: p.kind,
        name: p.name,
        html: p.html,
        css: p.css,
        paper: p.paper,
      });
      if (id) {
        toast.success(t("documents.gallery.applied"));
        setOpen(false);
      }
    } catch (e: any) {
      toast.error(e?.message ?? t("documents.gallery.failed"));
    }
  };

  const thumbHtml = (p: DocPreset) => {
    const data = {
      ...sampleContextFor(p.kind),
      tenant: {
        name: tenant?.name ?? "Your Brand",
        logo_url: tenant?.logo_url ?? "https://placehold.co/120x40?text=Logo",
        brand_color: tenant?.brand_color ?? p.accent,
        city: tenant?.city ?? "Kabul",
        address: tenant?.address ?? "Shahr-e-Naw",
        support_phone: tenant?.phone ?? "+93 70 000 0000",
        support_email: tenant?.email ?? "hello@brand.af",
      },
    };
    const body = renderTemplate(p.html, data);
    const dir = i18n.dir() === "rtl" ? "rtl" : "ltr";
    return `<!doctype html><html dir="${dir}"><head>
      <meta charset="utf-8"/>
      <link rel="preconnect" href="https://fonts.googleapis.com"/>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Cormorant+Garamond:wght@400;500;600&family=Source+Serif+Pro:wght@400;600;700&display=swap" rel="stylesheet"/>
      <style>html,body{margin:0;background:#f8fafc;font-family:Inter,system-ui,sans-serif}${p.css}</style>
    </head><body>${body}</body></html>`;
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="default" className="gap-1.5">
          <Sparkles className="h-4 w-4" /> {t("documents.gallery.button")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-6xl max-h-[88vh] overflow-hidden flex flex-col p-0">
        <DialogHeader className="px-6 pt-6 pb-3 border-b">
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            {t("documents.gallery.title")}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">{t("documents.gallery.subtitle")}</p>
        </DialogHeader>

        <div className="px-6 py-3 border-b flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-4 w-4 absolute top-2.5 start-2.5 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("documents.gallery.searchPlaceholder")}
              className="h-9 ps-8"
            />
          </div>
          <div className="flex gap-1 flex-wrap">
            <Button
              size="sm"
              variant={kindFilter === "all" ? "default" : "outline"}
              onClick={() => setKindFilter("all")}
            >
              {t("documents.gallery.all")}
            </Button>
            {kinds.map((k) => (
              <Button
                key={k}
                size="sm"
                variant={kindFilter === k ? "default" : "outline"}
                onClick={() => setKindFilter(k)}
              >
                {t(`documents.kinds.${k}`)}
              </Button>
            ))}
          </div>
        </div>

        <div className="overflow-auto px-6 py-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {list.map((p) => (
            <div
              key={p.id}
              className="group rounded-xl border bg-card overflow-hidden hover:shadow-lg hover:border-primary/40 transition-all flex flex-col"
            >
              <div className="relative bg-muted/30 overflow-hidden" style={{ height: 200 }}>
                <iframe
                  title={p.name}
                  srcDoc={thumbHtml(p)}
                  className="border-0 pointer-events-none origin-top-left"
                  style={{
                    width: "200%",
                    height: "200%",
                    transform: "scale(0.5)",
                  }}
                />
                <div
                  className="absolute top-2 end-2 h-5 w-5 rounded-full border border-white shadow"
                  style={{ background: p.accent }}
                  aria-hidden
                />
              </div>
              <div className="p-3 flex-1 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-sm leading-tight">{p.name}</div>
                  <Badge variant="secondary" className="text-[10px] shrink-0">
                    {t(`documents.papers.${p.paper}`)}
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground line-clamp-2">{p.tagline}</div>
                <div className="flex items-center justify-between mt-auto pt-1">
                  <Badge variant="outline" className="text-[10px]">
                    {t(`documents.kinds.${p.kind}`)}
                  </Badge>
                  <Button size="sm" onClick={() => apply(p)}>
                    {t("documents.gallery.use")}
                  </Button>
                </div>
              </div>
            </div>
          ))}
          {list.length === 0 && (
            <div className="col-span-full text-center py-12 text-sm text-muted-foreground">
              {t("documents.gallery.empty")}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
