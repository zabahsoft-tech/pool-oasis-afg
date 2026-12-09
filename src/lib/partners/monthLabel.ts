// Never split a locked legacy period into invented monthly allocations.
export function isCalendarMonth(start: string, end: string) {
  const first = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  if (!Number.isFinite(first.getTime()) || !Number.isFinite(last.getTime())) return false;
  const expectedEnd = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
  return first.getUTCDate() === 1 && last.getTime() === expectedEnd.getTime();
}

export function partnerPeriodLabel(start: string, end: string, language: string) {
  const monthly = isCalendarMonth(start, end);
  // Chromium does not ship Pashto Gregorian month names on every platform.
  if (language.split('-')[0] === 'ps') {
    const months = ['جنوري', 'فبروري', 'مارچ', 'اپرېل', 'مې', 'جون', 'جولای', 'اګست', 'سپتمبر', 'اکتوبر', 'نومبر', 'دسمبر'];
    const number = new Intl.NumberFormat(language, { useGrouping: false });
    const formatDate = (value: string) => {
      const date = new Date(`${value}T00:00:00Z`);
      return `${monthly ? '' : `${number.format(date.getUTCDate())} `}${months[date.getUTCMonth()]} ${number.format(date.getUTCFullYear())}`;
    };
    return monthly ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`;
  }
  const format = new Intl.DateTimeFormat(language, {
    calendar: 'gregory', timeZone: 'UTC', month: 'long', year: 'numeric',
    ...(monthly ? {} : { day: 'numeric' as const }),
  });
  const first = format.format(new Date(`${start}T00:00:00Z`));
  return monthly ? first : `${first} – ${format.format(new Date(`${end}T00:00:00Z`))}`;
}