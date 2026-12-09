import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { appDate, readCalendarPreferences, type DateLanguage, type CalendarSystem } from '@/lib/dates/calendar';
import { useAuth } from '@/lib/auth/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { localizedError } from '@/lib/feedback';

export function CalendarPreferences() {
  const { t, i18n } = useTranslation();
  const { tenant, roles, accountActive, refresh } = useAuth();
  const [saving, setSaving] = useState(false);
  const preferences = readCalendarPreferences();
  const canEdit = accountActive && (roles.includes('tenant_admin') || roles.includes('super_admin'));
  const update = async (language: DateLanguage, calendar: CalendarSystem) => {
    if (!tenant || !canEdit) return;
    const next = { ...preferences, [language]: calendar };
    setSaving(true);
    const { error } = await supabase.from('tenant_calendar_settings').upsert({ tenant_id: tenant.id, ...next }, { onConflict: 'tenant_id' });
    if (error) { setSaving(false); toast.error(localizedError(error)); return; }
    await refresh();
    setSaving(false);
    toast.success(t('calendar.saved'));
  };
  return <Card><CardHeader><CardTitle className="text-base">{t('calendar.title')}</CardTitle><span className="text-xs text-muted-foreground">{t('calendar.scope')}</span></CardHeader>
    <CardContent className="space-y-4">{(['en', 'fa', 'ps'] as const).map(language => <div key={language} className="grid gap-2 sm:grid-cols-[8rem_1fr_1fr] sm:items-center">
      <Label htmlFor={`calendar-${language}`}>{t(`calendar.${language === 'en' ? 'english' : language === 'fa' ? 'dari' : 'pashto'}`)}</Label>
      <Select disabled={!canEdit || saving || !tenant} value={preferences[language]} onValueChange={value => { if (value === 'gregory' || value === 'persian') void update(language, value); }}><SelectTrigger id={`calendar-${language}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="gregory">{t('calendar.gregory')}</SelectItem><SelectItem value="persian">{t('calendar.persian')}</SelectItem></SelectContent></Select>
      <bdi className="text-sm text-muted-foreground">{appDate(new Date(), language)}</bdi>
    </div>)}</CardContent>
  </Card>;
}
