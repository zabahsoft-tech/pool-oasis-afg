import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, UserRound, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { cleanCustomerSearch } from "@/lib/pos/visitTab";
import { customerBelongsToAudience, filterCustomersByAudience, type PosCustomerAudience } from "@/lib/pos/customerAudience";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";

export type PosCustomer = {
  id: string;
  full_name: string;
  phone: string | null;
  member_code: string;
};

export function CustomerSearch({
  customerId,
  selectedCustomer,
  onSelect,
  allowWalkIn = true,
  audience,
}: {
  customerId: string;
  selectedCustomer: PosCustomer | null | undefined;
  onSelect: (customerId: string) => void;
  allowWalkIn?: boolean;
  audience?: PosCustomerAudience;
}) {
  const { t, i18n } = useTranslation();
  const { tenant } = useAuth();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const { data: openCustomerIds, isFetching: visitsFetching } = useQuery({
    queryKey: ["pos-open-customer-ids", tenant?.id],
    enabled: open && !!tenant && !!audience,
    staleTime: 0,
    refetchInterval: open && audience ? 15_000 : false,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("visits")
        .select("customer_id")
        .is("exit_time", null);
      if (error) throw error;
      return [...new Set((data ?? []).map((visit) => visit.customer_id))];
    },
  });

  const { data: customers = [], isFetching } = useQuery({
    queryKey: ["pos-customer-search", tenant?.id, audience ?? "all", search, openCustomerIds],
    enabled: open && !!tenant && (!audience || openCustomerIds !== undefined),
    queryFn: async () => {
      const cleaned = cleanCustomerSearch(search);
      const ids = openCustomerIds ?? [];
      if (audience === "pool" && ids.length === 0) return [] as PosCustomer[];

      let query = supabase
        .from("customers")
        .select("id, full_name, phone, member_code")
        .eq("status", "active")
        .order("full_name")
        .limit(30);
      if (audience === "pool") query = query.in("id", ids);
      if (audience === "general" && ids.length > 0) query = query.not("id", "in", `(${ids.join(",")})`);
      if (cleaned) {
        query = query.or(`full_name.ilike.%${cleaned}%,phone.ilike.%${cleaned}%,member_code.ilike.%${cleaned}%`);
      }
      const { data, error } = await query;
      if (error) throw error;
      const result = (data ?? []) as PosCustomer[];
      return audience ? filterCustomersByAudience(result, ids, audience) : result;
    },
  });

  const selectedIsVisible = selectedCustomer && (!audience || (
    openCustomerIds !== undefined && customerBelongsToAudience(selectedCustomer.id, openCustomerIds, audience)
  ));
  const options = selectedIsVisible && !customers.some((customer) => customer.id === selectedCustomer.id)
    ? [selectedCustomer, ...customers]
    : customers;
  const loading = isFetching || visitsFetching;
  const searchPlaceholder = audience
    ? t(audience === "pool" ? "pos.searchPoolCustomers" : "pos.searchGeneralCustomers")
    : t("pos.searchCustomers");
  const emptyText = audience
    ? t(audience === "pool" ? "pos.noPoolCustomersFound" : "pos.noGeneralCustomersFound")
    : t("pos.noCustomersFound");

  const choose = (id: string) => {
    onSelect(id);
    setOpen(false);
    setSearch("");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={searchPlaceholder}
          className="w-full h-11 justify-between gap-2 font-normal"
        >
          <span className="flex min-w-0 items-center gap-2">
            {customerId ? <UserRound className="h-4 w-4 shrink-0 text-primary" /> : <Users className="h-4 w-4 shrink-0 text-muted-foreground" />}
            <span className="truncate">
              {customerId && selectedCustomer ? selectedCustomer.full_name : allowWalkIn ? t("pos.walkInCustomer") : searchPlaceholder}
            </span>
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent dir={i18n.dir()} align="start" className="w-[var(--radix-popover-trigger-width)] min-w-72 p-0">
        <Command shouldFilter={false}>
          <CommandInput
            value={search}
            onValueChange={setSearch}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
          />
          <CommandList>
            {!loading && options.length === 0 && <div className="px-3 py-4 text-center text-sm text-muted-foreground">{emptyText}</div>}
            <CommandGroup>
              {allowWalkIn && <CommandItem value="walkin" onSelect={() => choose("")} className="py-2.5">
                <Users className="h-4 w-4 text-muted-foreground" />
                <span className="flex-1">{t("pos.walkInCustomer")}</span>
                <Check className={cn("h-4 w-4", !customerId ? "opacity-100" : "opacity-0")} />
              </CommandItem>}
              {options.map((customer) => (
                <CommandItem key={customer.id} value={customer.id} onSelect={() => choose(customer.id)} className="py-2.5">
                  <UserRound className="h-4 w-4 text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{customer.full_name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      <bdi>{customer.member_code}</bdi>{customer.phone ? <> · <bdi dir="ltr">{customer.phone}</bdi></> : null}
                    </span>
                  </span>
                  <Check className={cn("h-4 w-4", customerId === customer.id ? "opacity-100" : "opacity-0")} />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
