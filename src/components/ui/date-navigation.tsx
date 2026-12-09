import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from './button';
import { appDate, calendarFor, calendarParts } from '@/lib/dates/calendar';
import { movePickerMonth, pickerMonth, pickerMonthAllowed } from '@/lib/dates/picker';

export function DateNavigation({ month, onMonthChange, min, max, children }: {
  month: Date; onMonthChange: (date: Date) => void; min?: Date; max?: Date; children: React.ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const calendar = calendarFor(i18n.language);
  const parts = calendarParts(month, calendar);
  const [view, setView] = React.useState<'days' | 'months' | 'years'>('days');
  const [yearStart, setYearStart] = React.useState(parts.year - 5);
  const number = (value: number) => new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'fa', { useGrouping: false }).format(value);
  const navigate = (offset: number) => {
    if (view === 'years') setYearStart(y => y + offset * 12);
    else onMonthChange(movePickerMonth(month, offset * (view === 'months' ? 12 : 1), calendar));
  };
  const previous = movePickerMonth(month, view === 'months' ? -12 : -1, calendar);
  const next = movePickerMonth(month, view === 'months' ? 12 : 1, calendar);
  return <div className="w-80 max-w-full p-3">
    <div className="mb-3 flex h-9 items-center justify-between gap-1">
      <Button type="button" variant="ghost" size="icon" aria-label={t('calendar.previous')} disabled={view !== 'years' && !pickerMonthAllowed(previous, min, max, calendar)} onClick={() => navigate(-1)}><ChevronLeft className="size-4 rtl:rotate-180" /></Button>
      <div className="flex min-w-0 items-center justify-center gap-1">
        {view === 'years' ? <bdi className="text-sm font-medium">{number(yearStart)} – {number(yearStart + 11)}</bdi> : <>
          <Button type="button" variant="ghost" size="sm" aria-label={t('calendar.chooseMonth')} onClick={() => setView(v => v === 'months' ? 'days' : 'months')}><bdi>{appDate(month, i18n.language, { month: 'long' })}</bdi></Button>
          <Button type="button" variant="ghost" size="sm" aria-label={t('calendar.chooseYear')} onClick={() => { setYearStart(parts.year - 5); setView('years'); }}><bdi>{number(parts.year)}</bdi></Button>
        </>}
      </div>
      <Button type="button" variant="ghost" size="icon" aria-label={t('calendar.next')} disabled={view !== 'years' && !pickerMonthAllowed(next, min, max, calendar)} onClick={() => navigate(1)}><ChevronRight className="size-4 rtl:rotate-180" /></Button>
    </div>
    {view === 'days' ? children : <div className="grid min-h-60 grid-cols-3 gap-2" role="group" aria-label={t(view === 'months' ? 'calendar.chooseMonth' : 'calendar.chooseYear')}>
      {Array.from({ length: 12 }, (_, index) => {
        const date = pickerMonth(view === 'years' ? yearStart + index : parts.year, view === 'months' ? index + 1 : parts.month, calendar);
        const active = view === 'months' ? index + 1 === parts.month : yearStart + index === parts.year;
        return <Button key={index} type="button" variant={active ? 'default' : 'ghost'} className="h-12 px-1 text-sm" disabled={!pickerMonthAllowed(date, min, max, calendar)} onClick={() => { onMonthChange(date); setView(view === 'years' ? 'months' : 'days'); }}><bdi>{view === 'months' ? appDate(date, i18n.language, { month: 'long' }) : number(yearStart + index)}</bdi></Button>;
      })}
    </div>}
  </div>;
}
