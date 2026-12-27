import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, Globe, Headphones, Mail, MessageCircle, Phone } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { desktopSupportContact, type DesktopSupportContact } from '@/lib/landing/desktopSupport';

export function DesktopSignInSupport() {
  const { t } = useTranslation();
  const [contact, setContact] = useState<DesktopSupportContact>({});
  useEffect(() => {
    if (window.location.pathname === '/desktop-callback') return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    void (async () => {
      try {
        const { data, error } = await supabase.rpc('get_landing_published').abortSignal(controller.signal);
        if (!error && !controller.signal.aborted) setContact(desktopSupportContact(data));
      } catch { /* Website and Contact Us remain available without the CMS. */ }
      finally { clearTimeout(timeout); }
    })();
    return () => { clearTimeout(timeout); controller.abort(); };
  }, []);
  const linkClass = 'inline-flex min-h-11 items-center gap-2 rounded-xl border border-border/70 bg-background px-3 py-2 text-sm transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary';
  return <section aria-labelledby="desktop-support-title" className="rounded-3xl border border-border/70 bg-card p-6 shadow-sm sm:p-7">
    <div className="flex items-start gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Headphones className="size-5" aria-hidden="true"/></span>
      <div><h2 id="desktop-support-title" className="font-semibold">{t('desktopSignIn.supportTitle')}</h2><p className="mt-1 text-xs leading-6 text-muted-foreground">{t('desktopSignIn.supportDescription')}</p></div>
    </div>
    <div className="mt-5 flex flex-wrap gap-2" data-testid="desktop-support-links">
      <a className={linkClass} href="https://pool.zdb.af/" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"><Globe className="size-4 shrink-0 text-primary" aria-hidden="true"/><bdi dir="ltr">pool.zdb.af</bdi><ExternalLink className="size-3.5 opacity-50" aria-hidden="true"/></a>
      <a className={linkClass} href="https://pool.zdb.af/contact" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"><Headphones className="size-4 shrink-0 text-primary" aria-hidden="true"/>{t('desktopSignIn.contactUs')}<ExternalLink className="size-3.5 opacity-50" aria-hidden="true"/></a>
      {contact.email && <a className={linkClass+' max-w-full'} href={contact.emailHref} referrerPolicy="no-referrer"><Mail className="size-4 shrink-0 text-primary" aria-hidden="true"/><bdi dir="ltr" className="break-all">{contact.email}</bdi></a>}
      {contact.phone && <a className={linkClass} href={'tel:'+contact.phone} referrerPolicy="no-referrer"><Phone className="size-4 shrink-0 text-primary" aria-hidden="true"/><bdi dir="ltr">{contact.phone}</bdi></a>}
      {contact.whatsapp && <a className={linkClass} href={'https://wa.me/'+contact.whatsapp.slice(1)} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"><MessageCircle className="size-4 shrink-0 text-primary" aria-hidden="true"/>{t('desktopSignIn.whatsapp')}</a>}
    </div>
  </section>;
}
