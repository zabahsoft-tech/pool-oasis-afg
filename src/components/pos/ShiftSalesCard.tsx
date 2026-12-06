import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Boxes, Eye, Loader2, Package as PackageIcon, Pencil, Receipt, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { ListSkeleton } from "@/components/skeletons/Skeletons";
import { canSubmitCorrection, correctionBlockReason, correctionPayload, correctionTotals, type CorrectionLine } from "@/lib/pos/saleCorrection";

export type SaleSummary = {
  id: string;
  total: number;
  payment_method: "cash" | "card" | "other";
  status: "completed" | "voided";
  created_at: string;
  customers?: { full_name: string | null } | null;
  cashbox_sessions?: { status: string } | null;
  sale_items?: { kind: string; memberships?: { entries_used: number } | null }[];
  visit_charges?: { id: string }[];
  locker_rentals?: { id: string }[];
};

type Mode = "view" | "edit" | "void";
export type SaleAction = { sale: SaleSummary; mode: Mode; key: number };
type DraftLine = CorrectionLine & {
  name: string;
  line_total: number;
  entries_used?: number;
};

const ERROR_CODES = [
  "correction_reason_required", "sale_not_found", "permission_denied", "sale_already_voided",
  "closed_shift_correction", "sale_has_settled_dependencies", "unsupported_sale_correction",
  "membership_already_used", "replacement_empty", "invalid_sale_item", "invalid_discount",
  "package_not_available", "insufficient_stock", "package_already_active", "authentication_required",
];

export function ShiftSalesCard({
  sales,
  onChanged,
  title,
  canManage = true,
  action,
  hideList = false,
}: {
  sales: SaleSummary[];
  onChanged: (replacementSaleId: string | null) => void;
  title?: string;
  canManage?: boolean;
  action?: SaleAction | null;
  hideList?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [selected, setSelected] = useState<SaleSummary | null>(null);
  const [mode, setMode] = useState<Mode>("view");
  const [reason, setReason] = useState("");
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "other">("cash");
  const [lines, setLines] = useState<DraftLine[]>([]);
  useEffect(() => {
    if (!action) return;
    setSelected(action.sale);
    setMode(action.mode);
    setReason("");
  }, [action]);

  const { data: sale, isLoading, isError, refetch } = useQuery({
    queryKey: ["pos-sale-detail", selected?.id],
    enabled: !!selected,
    queryFn: async () => {
      if (!selected) throw new Error("sale_not_found");
      const { data, error } = await supabase
        .from("sales")
        .select("id, customer_id, subtotal, discount, total, payment_method, status, notes, created_at, customers(full_name, member_code), cashbox_sessions(status), visit_charges(id), locker_rentals(id), sale_items(id, kind, qty, unit_price, line_total, product_id, package_id, membership_id, products(name), packages(name), memberships(entries_used, status))")
        .eq("id", selected.id)
        .single();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (!sale || mode !== "edit") return;
    setReason("");
    setDiscount(sale.discount);
    setPaymentMethod(sale.payment_method as "cash" | "card" | "other");
    setLines((sale.sale_items ?? []).map((item: any) => ({
      id: item.id,
      kind: item.kind,
      product_id: item.product_id,
      package_id: item.package_id,
      qty: item.qty,
      unit_price: item.unit_price,
      line_total: item.line_total,
      name: item.products?.name ?? item.packages?.name ?? "—",
      entries_used: item.memberships?.entries_used ?? 0,
      removed: false,
    })));
  }, [sale, mode]);

  const remaining = useMemo(() => lines.filter((line) => !line.removed), [lines]);
  const totals = correctionTotals(lines, discount);
  const valid = canSubmitCorrection(lines, reason, discount);
  const hasUsedMembership = (sale?.sale_items ?? []).some((item: any) => (item.memberships?.entries_used ?? 0) > 0);

  const open = (saleRow: SaleSummary, nextMode: Mode) => {
    setSelected(saleRow);
    setMode(nextMode);
    setReason("");
  };

  const correct = useMutation({
    retry: false,
    mutationFn: async () => {
      if (!canManage) throw new Error("permission_denied");
      if (!selected || !sale || correctionBlockReason(sale as SaleSummary)) throw new Error("unsupported_sale_correction");
      const editing = mode === "edit";
      const { data, error } = await (supabase.rpc as any)("correct_pos_sale", {
        _sale_id: selected.id,
        _reason: reason.trim(),
        _items: editing ? correctionPayload(lines) : null,
        _payment_method: editing ? paymentMethod : null,
        _discount: editing ? discount : 0,
      });
      if (error) throw error;
      return data as { replacementSaleId: string | null; alreadyVoided: boolean };
    },
    onSuccess: (result) => {
      const replacementId = result?.replacementSaleId ?? null;
      toast.success(mode === "edit" ? t("pos.correction.replaced") : t("pos.voided"));
      setSelected(null);
      qc.invalidateQueries({ queryKey: ["pos-sale-detail"] });
      for (const key of ["payments", "customer-full", "customer-deletion-preview", "memberships", "products", "pos-products", "customer-active-packages", "active-membership", "dashboard", "reports", "accounting", "cashbox"]) qc.invalidateQueries({ queryKey: [key] });
      onChanged(replacementId);
    },
    onError: (error: any) => {
      const code = ERROR_CODES.find((value) => error.message?.includes(value));
      toast.error(code ? t(`pos.correction.errors.${code}`, { defaultValue: error.message }) : error.message);
    },
  });

  const canCorrect = (row: SaleSummary) => canManage && !correctionBlockReason(row);
  const selectedBlockReason = sale ? correctionBlockReason(sale as SaleSummary) : null;

  return (
    <>
      {!hideList && <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-base"><Receipt className="h-4 w-4 text-primary" />{title ?? t("pos.shiftSales")}</CardTitle>
          <Badge variant="secondary">{sales.filter((row) => row.status === "completed").length}</Badge>
        </CardHeader>
        <CardContent>
          {sales.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="divide-y">
              {sales.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <Button type="button" variant="ghost" className="h-auto min-w-0 flex-1 justify-start whitespace-normal text-start" onClick={() => open(row, "view")}><div>
                    <div className="truncate font-medium">{row.customers?.full_name ?? t("memberships.walkIn")}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                      <bdi dir="ltr">{new Date(row.created_at).toLocaleTimeString(i18n.language)}</bdi>
                      <span>· {t(`pos.${row.payment_method === "cash" ? "cash" : row.payment_method === "card" ? "card" : "otherPay"}`)}</span>
                      <span>· {(row.sale_items ?? []).length} {t("pos.correction.items")}</span>
                    </div>
                    {row.status === "completed" && correctionBlockReason(row) && <p className="mt-1 text-xs text-muted-foreground">{t(`pos.correction.errors.${correctionBlockReason(row)}`)}</p>}
                  </div></Button>
                  <div className="flex items-center gap-1.5">
                    <bdi dir="ltr" className={row.status === "voided" ? "text-muted-foreground line-through" : "font-semibold"}>{row.total.toLocaleString()} ؋</bdi>
                    {row.status === "voided" && <Badge variant="secondary">{t("pos.voided")}</Badge>}
                    <Button size="icon" variant="ghost" aria-label={t("pos.correction.details")} onClick={() => open(row, "view")}><Eye className="h-4 w-4" /></Button>
                    {canCorrect(row) && (
                      <>
                        <Button size="icon" variant="ghost" aria-label={t("pos.correction.edit")} onClick={() => open(row, "edit")}><Pencil className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" className="text-destructive" aria-label={t("pos.void")} onClick={() => open(row, "void")}><Trash2 className="h-4 w-4" /></Button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>}

      <Dialog open={!!selected} onOpenChange={(openState) => { if (!openState && !correct.isPending) setSelected(null); }}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto text-start">
          <DialogHeader>
            <DialogTitle>{mode === "edit" ? t("pos.correction.editTitle") : mode === "void" ? t("pos.correction.voidTitle") : t("pos.correction.details")}</DialogTitle>
            <DialogDescription>
              {mode === "edit" ? t("pos.correction.editDescription") : mode === "void" ? t("pos.correction.voidDescription") : t("pos.correction.detailsDescription")}
            </DialogDescription>
          </DialogHeader>

          {isLoading ? <ListSkeleton rows={4} /> : isError || !sale ? (
            <Alert variant="destructive"><AlertTitle>{t("charts.loadError")}</AlertTitle><AlertDescription><Button variant="outline" size="sm" onClick={() => refetch()}>{t("charts.retry")}</Button></AlertDescription></Alert>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/40 p-3 text-sm sm:grid-cols-4">
                <div><div className="text-xs text-muted-foreground">{t("pos.customer")}</div><div className="font-medium">{sale.customers?.full_name ?? t("memberships.walkIn")}</div></div>
                <div><div className="text-xs text-muted-foreground">{t("common.status")}</div><Badge variant={sale.status === "voided" ? "secondary" : "default"}>{sale.status === "voided" ? t("pos.voided") : t("pos.correction.completed")}</Badge></div>
                <div><div className="text-xs text-muted-foreground">{t("pos.subtotal")}</div><bdi dir="ltr" className="font-medium">{sale.subtotal.toLocaleString()} ؋</bdi></div>
                <div><div className="text-xs text-muted-foreground">{t("memberships.totalDue")}</div><bdi dir="ltr" className="font-semibold text-primary">{sale.total.toLocaleString()} ؋</bdi></div>
              </div>

              {mode === "view" && (
                <ul className="divide-y rounded-lg border">
                  {(sale.sale_items ?? []).map((item: any) => (
                    <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                      <div className="flex min-w-0 items-center gap-2">
                        {item.kind === "product" ? <Boxes className="h-4 w-4 shrink-0 text-primary" /> : <PackageIcon className="h-4 w-4 shrink-0 text-primary" />}
                        <div><div className="font-medium">{item.products?.name ?? item.packages?.name ?? item.kind}</div><bdi dir="ltr" className="text-xs text-muted-foreground">{item.qty} × {item.unit_price.toLocaleString()} ؋</bdi></div>
                      </div>
                      <bdi dir="ltr" className="font-medium">{item.line_total.toLocaleString()} ؋</bdi>
                    </li>
                  ))}
                </ul>
              )}

              {mode === "view" && !canManage && <Alert><AlertTitle>{t("paymentsPage.viewOnly")}</AlertTitle><AlertDescription>{t("paymentsPage.manageUnavailable")}</AlertDescription></Alert>}

              {mode === "view" && selectedBlockReason && sale.status === "completed" && (
                <Alert><AlertTitle>{t("pos.correction.unavailable")}</AlertTitle><AlertDescription>{t(`pos.correction.errors.${selectedBlockReason}`)}</AlertDescription></Alert>
              )}

              {(mode === "edit" || mode === "void") && (
                <div className="space-y-1.5">
                  <Label htmlFor="correction-reason">{t("pos.correction.reason")}</Label>
                  <Textarea id="correction-reason" value={reason} onChange={(event) => setReason(event.target.value)} placeholder={t("pos.correction.reasonPlaceholder")} autoFocus={mode === "void"} />
                </div>
              )}

              {mode === "edit" && (
                <>
                  {hasUsedMembership && <Alert variant="destructive"><AlertTitle>{t("pos.correction.errors.membership_already_used")}</AlertTitle></Alert>}
                  <div className="space-y-2">
                    {lines.map((line) => (
                      <div key={line.id} className={`rounded-lg border p-3 ${line.removed ? "bg-muted/40 opacity-60" : ""}`}>
                        <div className="flex flex-wrap items-center gap-3">
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                            {line.kind === "product" ? <Boxes className="h-4 w-4 text-primary" /> : <PackageIcon className="h-4 w-4 text-primary" />}
                            <div className="min-w-0"><div className="truncate font-medium">{line.name}</div><Badge variant="outline" className="mt-1">{line.kind === "product" ? t("products.title") : t("packages.title")}</Badge></div>
                          </div>
                          <Button type="button" size="sm" variant={line.removed ? "outline" : "ghost"} className={line.removed ? "" : "text-destructive"} onClick={() => setLines((current) => current.map((item) => item.id === line.id ? { ...item, removed: !item.removed } : item))}>
                            {line.removed ? <RotateCcw className="h-4 w-4 me-1" /> : <Trash2 className="h-4 w-4 me-1" />}{line.removed ? t("pos.correction.restore") : t("common.delete")}
                          </Button>
                        </div>
                        {!line.removed && (
                          <div className="mt-3 grid grid-cols-2 gap-3">
                            <div className="space-y-1"><Label>{t("pos.correction.quantity")}</Label><Input dir="ltr" type="number" min={1} step={1} disabled={line.kind === "membership"} value={line.qty} onChange={(event) => setLines((current) => current.map((item) => item.id === line.id ? { ...item, qty: Number(event.target.value) } : item))} /></div>
                            <div className="space-y-1"><Label>{t("pos.correction.unitPrice")} (؋)</Label><Input dir="ltr" type="number" min={0} step={1} value={line.unit_price} onChange={(event) => setLines((current) => current.map((item) => item.id === line.id ? { ...item, unit_price: Number(event.target.value) } : item))} /></div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1"><Label>{t("pos.payment")}</Label><Select value={paymentMethod} onValueChange={(value: any) => setPaymentMethod(value)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="cash">{t("pos.cash")}</SelectItem><SelectItem value="card">{t("pos.card")}</SelectItem><SelectItem value="other">{t("pos.otherPay")}</SelectItem></SelectContent></Select></div>
                    <div className="space-y-1"><Label>{t("pos.discount")} (؋)</Label><Input dir="ltr" type="number" min={0} step={1} value={discount} onChange={(event) => setDiscount(Number(event.target.value))} /></div>
                  </div>
                  <div className="space-y-1 rounded-lg bg-primary/5 p-3 text-sm">
                    <div className="flex justify-between"><span>{t("pos.subtotal")}</span><bdi dir="ltr">{totals.subtotal.toLocaleString()} ؋</bdi></div>
                    <div className="flex justify-between text-muted-foreground"><span>{t("pos.discount")}</span><bdi dir="ltr">−{discount.toLocaleString()} ؋</bdi></div>
                    <Separator />
                    <div className="flex items-center justify-between font-semibold"><span>{t("memberships.totalDue")}</span><bdi dir="ltr" className="text-lg text-primary">{totals.total.toLocaleString()} ؋</bdi></div>
                  </div>
                  {remaining.length === 0 && <p className="text-xs text-destructive">{t("pos.correction.useVoid")}</p>}
                </>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" disabled={correct.isPending} onClick={() => setSelected(null)}>{t("common.cancel")}</Button>
            {mode === "view" && sale && canCorrect(sale as SaleSummary) && <><Button variant="destructive" onClick={() => setMode("void")}><Trash2 className="h-4 w-4 me-2" />{t("pos.void")}</Button><Button onClick={() => setMode("edit")}><Pencil className="h-4 w-4 me-2" />{t("pos.correction.edit")}</Button></>}
            {mode === "void" && <Button variant="destructive" disabled={!canManage || !sale || Boolean(selectedBlockReason) || reason.trim().length < 3 || correct.isPending} onClick={() => correct.mutate()}>{correct.isPending ? <Loader2 className="h-4 w-4 me-2 animate-spin" /> : <Trash2 className="h-4 w-4 me-2" />}{t("pos.correction.confirmVoid")}</Button>}
            {mode === "edit" && <Button disabled={!canManage || !sale || Boolean(selectedBlockReason) || !valid || hasUsedMembership || correct.isPending} onClick={() => correct.mutate()}>{correct.isPending ? <Loader2 className="h-4 w-4 me-2 animate-spin" /> : <Pencil className="h-4 w-4 me-2" />}{t("pos.correction.saveReplacement")}</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
