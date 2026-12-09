import { appDate } from '@/lib/dates/calendar';
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AvatarUploader } from "@/components/profile/AvatarUploader";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { ProfilePasswordCard } from "@/components/profile/ProfilePasswordCard";
import { RoleBadges } from "@/components/profile/RoleBadges";
import { CustomerProfileForm } from "@/components/profile/CustomerProfileForm";
import { Mail, Building2, CalendarDays, Globe2, IdCard } from "lucide-react";

interface Props { variant?: "staff" | "customer" }

export default function ProfilePage({ variant = "staff" }: Props) {
  const { t, i18n } = useTranslation();
  const { user, roles, tenant } = useAuth();
  const [profile, setProfile] = useState<any | null>(null);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [{ data: p }, { data: c }] = await Promise.all([
        supabase.from("profiles").select("full_name, avatar_url, phone, preferred_language").eq("id", user.id).maybeSingle(),
        variant === "customer"
          ? supabase.from("customers").select("id").eq("user_id", user.id).maybeSingle()
          : Promise.resolve({ data: null } as any),
      ]);
      if (cancelled) return;
      setProfile(p ?? null);
      setCustomerId((c as any)?.id ?? null);
      const path = (p as any)?.avatar_url as string | null;
      if (path) {
        const { data: s } = await supabase.storage.from("avatars").createSignedUrl(path, 60 * 60);
        if (!cancelled) setSignedUrl(s?.signedUrl ?? null);
      } else {
        setSignedUrl(null);
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user?.id, variant, reloadKey]);

  if (!user) return null;
  const fullName = profile?.full_name ?? user.email ?? "";
  const initials = (fullName || "?").trim().split(/\s+/).map((s: string) => s[0]).slice(0, 2).join("").toUpperCase();
  const createdAt = (user as any).created_at ? new Date((user as any).created_at) : null;

  return (
    <div className="space-y-6 w-full">
      {/* Hero header */}
      <Card className="relative overflow-hidden border-border/60">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,hsl(var(--primary)/0.18),transparent_55%),radial-gradient(ellipse_at_bottom_right,hsl(var(--primary)/0.10),transparent_55%)]"
        />
        <CardContent className="p-6 md:p-8">
          <div className="flex flex-col md:flex-row md:items-center gap-6">
            <Avatar className="h-24 w-24 md:h-28 md:w-28 ring-4 ring-primary/20 shadow-lg">
              {signedUrl ? <AvatarImage src={signedUrl} alt="" /> : null}
              <AvatarFallback className="text-2xl font-semibold">{initials}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0 space-y-2">
              <div>
                <h1 className="font-display text-2xl md:text-3xl font-semibold leading-tight truncate">
                  {loading ? <span className="inline-block h-7 w-48 bg-muted animate-pulse rounded" /> : fullName}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" />{user.email}</span>
                  {tenant?.name && (
                    <span className="inline-flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" />{tenant.name}</span>
                  )}
                  {createdAt && (
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {t("profile.memberSince", { defaultValue: "Member since" })} {appDate(createdAt)}
                    </span>
                  )}
                  {profile?.preferred_language && (
                    <span className="inline-flex items-center gap-1.5"><Globe2 className="h-3.5 w-3.5" />{profile.preferred_language.toUpperCase()}</span>
                  )}
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px]"><IdCard className="h-3.5 w-3.5" />{user.id.slice(0, 8)}</span>
                </div>
              </div>
              <RoleBadges roles={roles} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="info" className="space-y-4" dir={i18n.dir()}>
        <TabsList>
          <TabsTrigger value="info">{t("profile.tabs.info", { defaultValue: "Personal info" })}</TabsTrigger>
          <TabsTrigger value="photo">{t("profile.tabs.photo", { defaultValue: "Photo" })}</TabsTrigger>
          <TabsTrigger value="security">{t("profile.tabs.security", { defaultValue: "Security" })}</TabsTrigger>
        </TabsList>

        <TabsContent value="info">
          <Card>
            <CardHeader><CardTitle className="text-base">{t("profile.title")}</CardTitle></CardHeader>
            <CardContent>
              {variant === "customer" && customerId ? (
                <CustomerProfileForm customerId={customerId} onSaved={() => setReloadKey((k) => k + 1)} />
              ) : (
                <ProfileForm userId={user.id} ownerId={user.id} onSaved={() => setReloadKey((k) => k + 1)} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="photo">
          <Card>
            <CardHeader><CardTitle className="text-base">{t("profile.tabs.photo", { defaultValue: "Photo" })}</CardTitle></CardHeader>
            <CardContent>
              <AvatarUploader
                userId={user.id}
                path={profile?.avatar_url ?? null}
                name={fullName}
                size={96}
                onChange={async (p) => {
                  await supabase.from("profiles").update({ avatar_url: p }).eq("id", user.id);
                  setReloadKey((k) => k + 1);
                }}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security">
          <ProfilePasswordCard />
        </TabsContent>
      </Tabs>
    </div>
  );
}
