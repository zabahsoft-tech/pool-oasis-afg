import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { appDateTime } from "@/lib/dates/calendar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
export function ContactInbox() {
  const { t, i18n } = useTranslation(); const qc = useQueryClient(); const [page, setPage] = useState(0);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["website-contact-inbox", page], refetchInterval: 30000, queryFn: async () => {
    const { data, error, count } = await supabase.from("contact_submissions").select("id,name,email,phone,message,created_at,read_at", { count: "exact" }).order("created_at", { ascending: false }).range(page * 20, page * 20 + 19);
    if (error) throw error; return { rows: data ?? [], count: count ?? 0 };
  }});
  const read = useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.from("contact_submissions").update({ read_at: new Date().toISOString() }).eq("id", id); if (error) throw error; }, onSuccess: () => qc.invalidateQueries({ queryKey: ["website-contact-inbox"] }) });
  return <div className="space-y-4"><h2 className="text-xl font-semibold">{t("websiteContact.inbox")}</h2><p className="text-sm text-muted-foreground">{t("websiteContact.inboxDescription")}</p>
    {(error || read.error) && <div role="alert"><p className="text-destructive">{t("websiteContact.failed")}</p><Button variant="outline" onClick={() => refetch()}>{t("staffPage.retry")}</Button></div>}
    {isLoading ? <p>{t("common.loading")}</p> : !data?.rows.length ? <p className="rounded-xl border p-6 text-muted-foreground">{t("websiteContact.empty")}</p> : data.rows.map((m) => <article key={m.id} className="rounded-2xl border bg-card p-5 space-y-3">
      <div className="flex flex-wrap justify-between gap-3"><div className="font-semibold"><bdi>{m.name}</bdi> {!m.read_at && <Badge variant="secondary">{t("websiteContact.unread")}</Badge>}</div><span className="text-xs text-muted-foreground"><bdi>{appDateTime(m.created_at, i18n.language)}</bdi></span></div>
      <div className="flex flex-wrap gap-4 text-sm text-primary"><a href={`mailto:${m.email}`}><bdi dir="ltr">{m.email}</bdi></a>{m.phone && <a href={`tel:${m.phone}`}><bdi dir="ltr">{m.phone}</bdi></a>}</div>
      <p dir="auto" className="whitespace-pre-wrap break-words text-sm">{m.message}</p>
      {!m.read_at && <Button size="sm" variant="outline" disabled={read.isPending} onClick={() => read.mutate(m.id)}>{t("websiteContact.markRead")}</Button>}
    </article>)}
    <div className="flex justify-between gap-3"><Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>{t("websiteContact.previous")}</Button><Button variant="outline" disabled={(page + 1) * 20 >= (data?.count ?? 0)} onClick={() => setPage(page + 1)}>{t("websiteContact.next")}</Button></div>
  </div>;
}