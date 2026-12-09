import * as React from 'react';
import { CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Calendar } from '@/components/ui/calendar';
import { DateNavigation } from '@/components/ui/date-navigation';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { appDate, accountingPeriodLabel, isoDate, parseDate } from '@/lib/dates/calendar';
import { cn } from '@/lib/utils';

// Keep ISO values at the form boundary; only the visible calendar is converted.
export const DateInput = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, type = 'date', value, defaultValue, onChange, min, max, disabled, readOnly, required, id, name, placeholder, ...props }, forwardedRef) => {
    const { t, i18n } = useTranslation();
    const [open, setOpen] = React.useState(false);
    const [internal, setInternal] = React.useState(String(defaultValue ?? ''));
    const raw = String(value ?? internal);
    const inputRef = React.useRef<HTMLInputElement | null>(null);
    const selected = raw ? parseDate(type === 'month' ? `${raw}-01` : raw) : undefined;
    const validSelected = selected && Number.isFinite(selected.getTime()) ? selected : undefined;
    const [month, setMonth] = React.useState<Date>(validSelected ?? new Date());
    const [year, setYear] = React.useState(validSelected?.getFullYear() ?? new Date().getFullYear());
    const datePart = raw.slice(0, 10);
    const time = raw.includes('T') ? raw.split('T')[1] : '00:00';
    const setValue = (next: string) => {
      setInternal(next);
      const input = inputRef.current;
      if (input) {
        input.value = next;
        onChange?.({ target: input, currentTarget: input, type: 'change', bubbles: true } as React.ChangeEvent<HTMLInputElement>);
      }
    };
    const choose = (date: Date | undefined) => {
      if (!date) return;
      const next = isoDate(date);
      setValue(type === 'datetime-local' ? `${next}T${time}` : next);
      setOpen(false);
    };
    const bound = (v: typeof min) => {
      if (!v) return undefined;
      const date = parseDate(String(v).slice(0, 10));
      if (!Number.isFinite(date.getTime())) return undefined;
      date.setHours(0, 0, 0, 0);
      return date;
    };
    const minDate = bound(min), maxDate = bound(max);
    const text = validSelected ? type === 'month'
      ? accountingPeriodLabel(validSelected.getFullYear(), validSelected.getMonth() + 1, i18n.language)
      : appDate(validSelected, i18n.language) : placeholder ?? t('calendar.choose');
    return <div className={cn('relative flex min-w-0 items-center gap-2', type === 'datetime-local' && 'flex-wrap', className)}>
      <input {...props} id={id ? `${id}-value` : undefined} name={name} type="text" className="sr-only" tabIndex={-1} required={required} disabled={disabled} readOnly={readOnly} value={raw}
        ref={node => { inputRef.current = node; if (typeof forwardedRef === 'function') forwardedRef(node); else if (forwardedRef) forwardedRef.current = node; }}
        onChange={onChange} onFocus={() => setOpen(true)} />
      <Popover open={open} onOpenChange={next => { if (next && validSelected) { setMonth(validSelected); setYear(validSelected.getFullYear()); } setOpen(next); }}>
        <PopoverTrigger asChild><Button id={id} type="button" variant="outline" disabled={disabled || readOnly} aria-label={props['aria-label'] ?? text} aria-required={required}
          className={cn('h-9 min-w-0 flex-1 justify-start gap-2 text-start font-normal', !raw && 'text-muted-foreground')}>
          <CalendarIcon className="h-4 w-4 shrink-0" /><bdi className="truncate">{text}</bdi>
        </Button></PopoverTrigger>
        <PopoverContent align="start" className="w-auto max-w-[calc(100vw-2rem)] p-0 pointer-events-auto" dir={i18n.dir()}>
          {type === 'month' ? <div className="w-80 max-w-full p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Button type="button" size="icon" variant="ghost" aria-label={t('calendar.previous')} onClick={() => setYear(y => y - 1)}><ChevronLeft className="h-4 w-4 rtl:rotate-180" /></Button>
              <bdi className="text-xs font-medium">{appDate(new Date(year, 0, 1), i18n.language, { year: 'numeric' })} – {appDate(new Date(year, 11, 31), i18n.language, { year: 'numeric' })}</bdi>
              <Button type="button" size="icon" variant="ghost" aria-label={t('calendar.next')} onClick={() => setYear(y => y + 1)}><ChevronRight className="h-4 w-4 rtl:rotate-180" /></Button>
            </div>
            <div className="grid grid-cols-2 gap-1">{Array.from({ length: 12 }, (_, index) => {
              const iso = `${year}-${String(index + 1).padStart(2, '0')}`;
              return <Button key={iso} type="button" variant={raw === iso ? 'default' : 'ghost'} className="h-auto min-h-10 whitespace-normal text-xs" disabled={Boolean((min && iso < String(min)) || (max && iso > String(max)))} onClick={() => { setValue(iso); setOpen(false); }}><bdi>{accountingPeriodLabel(year, index + 1, i18n.language)}</bdi></Button>;
            })}</div>
          </div> : <DateNavigation key={open ? 'open' : 'closed'} month={month} onMonthChange={setMonth} min={minDate ?? new Date(1900, 0)} max={maxDate ?? new Date(2100, 11)}>
            <Calendar mode="single" selected={validSelected} onSelect={choose} month={month} onMonthChange={setMonth} startMonth={minDate ?? new Date(1900, 0)} endMonth={maxDate ?? new Date(2100, 11)}
              disabled={[...(minDate ? [{ before: minDate }] : []), ...(maxDate ? [{ after: maxDate }] : [])]} autoFocus className="pointer-events-auto w-full p-0 [--cell-size:2.5rem]" classNames={{ nav: 'hidden', month_caption: 'hidden', month: 'flex w-full flex-col gap-2', day: 'relative flex-1 aspect-square p-0 text-center', weekdays: 'flex w-full', week: 'flex w-full mt-1' }} />
          </DateNavigation>}
          <div className="flex justify-between gap-2 border-t p-2">
            <Button type="button" variant="ghost" size="sm" disabled={required} onClick={() => { setValue(''); setOpen(false); }}>{t('calendar.clear')}</Button>
            {type !== 'month' && <Button type="button" variant="ghost" size="sm" disabled={Boolean((minDate && new Date() < minDate) || (maxDate && isoDate(new Date()) > isoDate(maxDate)))} onClick={() => choose(new Date())}>{t('calendar.today')}</Button>}
          </div>
        </PopoverContent>
      </Popover>
      {type === 'datetime-local' && <input type="time" aria-label={t('calendar.time')} disabled={disabled || readOnly} value={time} step={props.step} className="h-9 w-28 rounded-md border border-input bg-background px-2 text-sm" onChange={e => setValue(`${datePart || isoDate(new Date())}T${e.target.value}`)} />}
    </div>;
  },
);
DateInput.displayName = 'DateInput';
