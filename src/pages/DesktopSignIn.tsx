import { useEffect, useRef, useState } from "react";
import { ArrowRight, CircleAlert, Check, LoaderCircle, Monitor, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import logo from '@/assets/logo-waves.svg';
import { DesktopSignInSupport } from '@/components/DesktopSignInSupport';

// Never exchange this code in the browser: the desktop owns its PKCE verifier.
export default function DesktopSignIn() {
  const { t, i18n } = useTranslation();
  const [messageKey, setMessageKey] = useState("preparing");
  const [phase, setPhase] = useState<'checking'|'ready'|'returning'|'error'>('checking');
  const started = useRef(false);
  const [authorization, setAuthorization] = useState<string | null>(null);

  useEffect(() => {
    if(started.current)return;started.current=true;
    try {
      const query = new URLSearchParams(window.location.search);
      const language=query.get('lang');if(language&&['en','fa-AF','ps'].includes(language))void i18n.changeLanguage(language);
      if (window.location.pathname === "/desktop-callback") {
        const state = query.get("state") || "";
        const port = query.get("port") || "";
        const code = query.get("code");
        if (
          !/^[a-f0-9]{64}$/.test(state) ||
          !/^\d{1,5}$/.test(port) ||
          Number(port) < 1024 ||
          Number(port) > 65535 ||
          !code ||
          code.length > 8192
        ) {
          throw Error("invalidCallback");
        }
        const local = new URL("http://127.0.0.1:" + port + "/auth/callback");
        local.searchParams.set("state", state);
        local.searchParams.set("code", code);
        const flow = query.get("sb_flow_id");
        if (flow && /^[a-zA-Z0-9_-]{8,64}$/.test(flow)) local.searchParams.set("sb_flow_id", flow);
        window.history.replaceState(null, "", "/desktop-callback");
        setMessageKey("returningToApp");
        setPhase('returning');
        window.location.replace(local.href);
        return;
      }
      const url = new URL(query.get("authorize") || "");
      const callback = new URL(url.searchParams.get("redirect_to") || "");
      if (
        url.origin !== "https://grreugmamihpgfmgqkyu.supabase.co" ||
        url.pathname !== "/auth/v1/authorize" ||
        url.username ||
        url.password ||
        url.hash ||
        url.searchParams.get("provider") !== "google" ||
        url.searchParams.get("code_challenge_method")?.toLowerCase() !== "s256" ||
        !url.searchParams.get("code_challenge") ||
        callback.origin !== "https://pool.zdb.af" ||
        callback.pathname !== "/desktop-callback" ||
        !/^([a-f0-9]{64})$/.test(callback.searchParams.get("state") || "") ||
        callback.searchParams.get("port") !== "48123" ||
        url.searchParams.get("prompt") !== "select_account" ||
        [...callback.searchParams.keys()].some(
          (key) => !["state", "port", "sb_flow_id"].includes(key),
        )
      ) {
        throw Error("invalidRequest");
      }
      const allowed = new Set([
        "provider",
        "redirect_to",
        "code_challenge",
        "code_challenge_method",
        "skip_http_redirect",
        "scopes",
        "access_type",
        "prompt",
      ]);
      if ([...url.searchParams.keys()].some((key) => !allowed.has(key))) {
        throw Error("unexpectedAuthorizationParameter");
      }
      setAuthorization(url.href);
      setPhase('ready');
    } catch (error) {
      const key = error instanceof Error ? error.message : "";
      setMessageKey(
        ["invalidCallback", "invalidRequest", "unexpectedAuthorizationParameter"].includes(key)
          ? key
          : "cannotStart",
      );
      setPhase('error');
    }
  }, []);

  return (
    <main dir={i18n.dir()} className="relative grid min-h-screen place-items-center overflow-hidden bg-background px-4 py-7 sm:px-7 sm:py-12">
      <meta name="referrer" content="no-referrer"/>
      <div aria-hidden="true" className="pointer-events-none absolute -start-40 -top-40 size-[36rem] rounded-full bg-primary/10 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-44 -end-24 size-[32rem] rounded-full bg-cyan-500/10 blur-3xl" />
      <div className="relative w-full max-w-5xl space-y-6">
        <header className="flex items-center justify-between gap-4">
          <a href="https://pool.zdb.af" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="flex items-center gap-3 rounded-xl focus-visible:outline-primary">
            <img src={logo} alt="" className="size-12 rounded-xl object-contain shadow-sm" />
            <div><p className="text-lg font-bold tracking-tight">Pool ZDB</p><p className="text-xs text-muted-foreground">{t('desktopSignIn.desktopApp')}</p></div>
          </a>
          <div className="w-32 sm:w-36"><LanguageSwitcher /></div>
        </header>
        <Card className="grid overflow-hidden rounded-3xl border-border/70 bg-card shadow-2xl shadow-primary/5 lg:grid-cols-[.85fr_1.15fr]">
          <aside className="relative isolate overflow-hidden bg-primary px-7 py-8 text-primary-foreground sm:p-10 lg:flex lg:min-h-[510px] lg:flex-col lg:justify-center">
            <div aria-hidden="true" className="absolute -end-32 -top-36 -z-10 size-96 rounded-full bg-white/5"/>
            <div aria-hidden="true" className="absolute -bottom-32 -start-28 -z-10 h-64 w-[36rem] -rotate-12 rounded-[50%] bg-white/10"/>
            <p className="mb-6 hidden text-[10px] font-semibold tracking-[.2em] text-white/65 lg:block" dir="ltr">POOL ZDB / DESKTOP</p>
            <h2 className="whitespace-pre-line text-2xl font-bold leading-relaxed tracking-tight sm:text-3xl">{t('desktopSignIn.heroTitle')}</h2>
            <p className="mt-4 text-sm leading-7 text-white/75">{t('desktopSignIn.heroDescription')}</p>
            <div className="mt-8 hidden space-y-4 text-xs text-white/85 lg:block">
              <p className="flex items-center gap-3"><ShieldCheck className="size-5 shrink-0"/>{t('desktopSignIn.chooseAccount')}</p>
              <p className="flex items-center gap-3"><Monitor className="size-5 shrink-0"/>{t('desktopSignIn.finishInApp')}</p>
            </div>
          </aside>
          <section className="flex flex-col justify-center p-7 sm:p-10 lg:px-11" aria-labelledby="handoff-title">
            <div className={`mb-6 grid size-14 place-items-center rounded-2xl ${phase==='error'?'bg-amber-500/10 text-amber-600':'bg-primary/10 text-primary'}`}>
              {phase==='error'?<CircleAlert className="size-7"/>:phase==='returning'||phase==='checking'?<LoaderCircle className="size-7 animate-spin motion-reduce:animate-none"/>:<Monitor className="size-7"/>}
            </div>
            <p className="mb-2 text-xs font-medium text-primary">{t('desktopSignIn.desktopApp')}</p>
            <h1 id="handoff-title" className="text-2xl font-bold leading-relaxed tracking-tight sm:text-3xl">{t(phase==='error'?'desktopSignIn.errorTitle':phase==='returning'?'desktopSignIn.returnTitle':'desktopSignIn.title')}</h1>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">{t('desktopSignIn.description')}</p>
            {phase!=='ready'&&<div role={phase==='error'?'alert':'status'} aria-live="polite" className={`mt-6 rounded-2xl border p-4 text-sm leading-7 ${phase==='error'?'border-amber-500/25 bg-amber-500/5 text-foreground':'border-primary/15 bg-primary/5 text-muted-foreground'}`}>{t(`desktopSignIn.${messageKey}`)}</div>}
            {authorization&&phase==='ready'&&<>
              <Button data-testid="desktop-google-continue" variant="outline" className="mt-7 h-12 w-full gap-3 rounded-xl border-[#747775] bg-white text-sm font-medium text-[#1F1F1F] hover:bg-[#F2F2F2] hover:text-[#1F1F1F]" onClick={()=>window.location.assign(authorization)}>
                <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
                {t('desktopSignIn.continueWithGoogle')}<ArrowRight className="ms-auto size-4 rtl:rotate-180"/>
              </Button>
              <p className="mt-3 text-center text-xs leading-6 text-muted-foreground">{t('desktopSignIn.accountPickerNotice')}</p>
            </>}
            <ol className="mt-7 grid grid-cols-2 gap-3 border-t border-border/70 pt-6 text-xs text-muted-foreground">
              <li className="flex items-center gap-2"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">{phase==='returning'?<Check className="size-3.5"/>:'1'}</span>{t('desktopSignIn.chooseAccount')}</li>
              <li className="flex items-center gap-2"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">2</span>{t('desktopSignIn.finishInApp')}</li>
            </ol>
          </section>
        </Card>
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-3xl border border-border/70 bg-card p-6 shadow-sm sm:p-7" aria-labelledby="desktop-help-title">
            <h2 id="desktop-help-title" className="font-semibold">{t('desktopSignIn.helpTitle')}</h2>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">{t('desktopSignIn.helpDescription')}</p>
            <div className="mt-4 rounded-2xl bg-primary/5 p-4 text-xs leading-6 text-muted-foreground"><strong className="mb-1 block font-medium text-foreground">{t('desktopSignIn.afterSignInTitle')}</strong>{t('desktopSignIn.afterSignInDescription')}</div>
          </section>
          <DesktopSignInSupport/>
        </div>
        <footer className="mx-auto flex max-w-xl items-start justify-center gap-2 px-2 text-center text-xs leading-6 text-muted-foreground"><ShieldCheck className="mt-1 size-4 shrink-0 text-primary"/><p>{t('desktopSignIn.secureNotice')}</p></footer>
      </div>
    </main>
  );
}
