import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { RoleBadges } from "./RoleBadges";
import { LogOut, User, Settings as SettingsIcon, Bell } from "lucide-react";

interface Props { customerHome?: boolean }

export function UserMenu({ customerHome = false }: Props) {
  const { t } = useTranslation();
  const { user, roles, signOut } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState<string>("");
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase.from("profiles")
        .select("full_name, avatar_url")
        .eq("id", user.id).maybeSingle();
      if (cancelled) return;
      setName((data as any)?.full_name ?? user.email ?? "");
      const path = (data as any)?.avatar_url as string | null;
      if (path) {
        const { data: s } = await supabase.storage.from("avatars").createSignedUrl(path, 60 * 60);
        if (!cancelled) setUrl(s?.signedUrl ?? null);
      } else {
        setUrl(null);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  if (!user) return null;
  const initials = (name || user.email || "?").trim().split(/\s+/).map((s) => s[0]).slice(0, 2).join("").toUpperCase();
  const profileHref = customerHome ? "/me/profile" : "/app/profile";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-9 rounded-full px-1.5 gap-2 hover:bg-muted/60">
          <Avatar className="h-7 w-7 ring-1 ring-primary/30">
            {url ? <AvatarImage src={url} alt="" /> : null}
            <AvatarFallback className="text-[11px]">{initials}</AvatarFallback>
          </Avatar>
          <span className="hidden md:inline text-sm font-medium max-w-[140px] truncate">{name || user.email}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="space-y-2">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10 ring-1 ring-primary/30">
              {url ? <AvatarImage src={url} alt="" /> : null}
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{name || user.email}</div>
              <div className="text-xs text-muted-foreground truncate">{user.email}</div>
            </div>
          </div>
          <RoleBadges roles={roles} size="sm" />
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to={profileHref}><User className="me-2 h-4 w-4" />{t("profile.title")}</Link>
        </DropdownMenuItem>
        {!customerHome && (
          <>
            <DropdownMenuItem asChild>
              <Link to="/app/notifications"><Bell className="me-2 h-4 w-4" />{t("nav.notifications", { defaultValue: "Notifications" })}</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/app/settings"><SettingsIcon className="me-2 h-4 w-4" />{t("nav.settings")}</Link>
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={async () => { await signOut(); navigate("/auth", { replace: true }); }}
          className="text-destructive focus:text-destructive"
        >
          <LogOut className="me-2 h-4 w-4" />{t("nav.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
