import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { appDate, CALENDAR_STORAGE_KEY, readCalendarPreferences, type DateLanguage, type CalendarSystem } from '@/lib/dates/calendar';

export function CalendarPreferences() {
  const { t, i18n } = useTranslation();
  const [preferences, setPreferences] = useState(readCalendarPreferences);
  const update = (language: DateLanguage, calendar: CalendarSystem) => {
    const next = { ...preferences, [language]: calendar };
    try { localStorage.setItem(CALENDAR_STORAGE_KEY, JSON.stringify(next)); }
    catch { toast.error(t('feedback.errors.generic')); return; }
    setPreferences(next);
    // All translated views refresh without losing form state or changing the language.
    i18n.emit('languageChanged', i18n.language);
    toast.success(t('calendar.saved'));
  };
  return <Card><CardHeader><CardTitle className="text-base">{t('calendar.title')}</CardTitle><span className="text-xs text-muted-foreground">{t('calendar.scope')}</span></CardHeader>
    <CardContent className="space-y-4">{(['en', 'fa', 'ps'] as const).map(language => <div key={language} className="grid gap-2 sm:grid-cols-[8rem_1fr_1fr] sm:items-center">
      <Label htmlFor={`calendar-${language}`}>{t(`calendar.${language === 'en' ? 'english' : language === 'fa' ? 'dari' : 'pashto'}`)}</Label>
      <Select value={preferences[language]} onValueChange={value => { if (value === 'gregory' || value === 'persian') update(language, value); }}><SelectTrigger id={`calendar-${language}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="gregory">{t('calendar.gregory')}</SelectItem><SelectItem value="persian">{t('calendar.persian')}</SelectItem></SelectContent></Select>
      <bdi className="text-sm text-muted-foreground">{appDate(new Date(), language)}</bdi>
    </div>)}</CardContent>
  </Card>;
}
