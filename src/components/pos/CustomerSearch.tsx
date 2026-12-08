import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, UserRound, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { cleanCustomerSearch } from "@/lib/pos/visitTab";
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
}: {
  customerId: string;
  selectedCustomer: PosCustomer | null | undefined;
  onSelect: (customerId: string) => void;
  allowWalkIn?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { tenant } = useAuth();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const { data: customers = [], isFetching } = useQuery({
    queryKey: ["pos-customer-search", tenant?.id, search],
    enabled: open && !!tenant,
    queryFn: async () => {
      const cleaned = cleanCustomerSearch(search);
      let query = supabase
        .from("customers")
        .select("id, full_name, phone, member_code")
        .eq("status", "active")
        .order("full_name")
        .limit(30);
      if (cleaned) {
        query = query.or(`full_name.ilike.%${cleaned}%,phone.ilike.%${cleaned}%,member_code.ilike.%${cleaned}%`);
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as PosCustomer[];
    },
  });

  const options = selectedCustomer && !customers.some((customer) => customer.id === selectedCustomer.id)
    ? [selectedCustomer, ...customers]
    : customers;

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
          aria-label={allowWalkIn ? t("pos.customerType") : t("pos.searchCustomers")}
          className="w-full h-11 justify-between gap-2 font-normal"
        >
          <span className="flex min-w-0 items-center gap-2">
            {customerId ? <UserRound className="h-4 w-4 shrink-0 text-primary" /> : <Users className="h-4 w-4 shrink-0 text-muted-foreground" />}
            <span className="truncate">
              {customerId && selectedCustomer ? selectedCustomer.full_name : t(allowWalkIn ? "pos.walkInCustomer" : "pos.searchCustomers")}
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
            placeholder={t("pos.searchCustomers")}
            aria-label={t("pos.searchCustomers")}
          />
          <CommandList>
            {!isFetching && options.length === 0 && <div className="px-3 py-4 text-center text-sm text-muted-foreground">{t("pos.noCustomersFound")}</div>}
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
