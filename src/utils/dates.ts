import {
  addDays,
  endOfMonth,
  format,
  getDate,
  getDay,
  isSameDay,
  parseISO,
  setDate,
  startOfMonth,
  startOfToday,
  startOfWeek,
} from 'date-fns';
import { es } from 'date-fns/locale';

export interface DynamicWeekDay {
  dateObj: Date;
  dateISO: string;
  date: number;
  dayName: string;
  fullName: string;
  shortLabel: string;
  isToday: boolean;
}

export function getToday(): Date {
  return startOfToday();
}

export function getTodayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function getDayOffsetISO(offsetDays: number): string {
  return format(addDays(startOfToday(), offsetDays), 'yyyy-MM-dd');
}

export function getDayOffsetNumber(offsetDays: number): number {
  return getDate(addDays(startOfToday(), offsetDays));
}

export function formatShortDueDate(offsetDays: number): string {
  if (offsetDays === 0) return 'Hoy';
  if (offsetDays === 1) return 'Mañana';
  const d = addDays(startOfToday(), offsetDays);
  return format(d, 'd MMM', { locale: es });
}

export function formatMonthYearEs(date: Date = new Date()): string {
  const raw = format(date, 'MMMM yyyy', { locale: es });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function formatDayHeaderEs(date: Date): string {
  const raw = format(date, "EEEE d 'de' MMMM", { locale: es });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function getDynamicWeekDays(anchorDate: Date = new Date()): DynamicWeekDay[] {
  const monday = startOfWeek(anchorDate, { weekStartsOn: 1 });
  const today = startOfToday();

  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(monday, i);
    const dayShort = format(d, 'EEE', { locale: es }).replace('.', '').toUpperCase().slice(0, 3);
    const fullWeekday = format(d, 'EEEE', { locale: es });
    const capWeekday = fullWeekday.charAt(0).toUpperCase() + fullWeekday.slice(1);
    const dateNum = getDate(d);
    const dateISO = format(d, 'yyyy-MM-dd');
    return {
      dateObj: d,
      dateISO,
      date: dateNum,
      dayName: dayShort,
      fullName: `${capWeekday} ${dateNum}`,
      shortLabel: format(d, 'd MMM', { locale: es }),
      isToday: isSameDay(d, today),
    };
  });
}

export function getDynamicMonthGrid(anchorDate: Date = new Date()) {
  const start = startOfMonth(anchorDate);
  const end = endOfMonth(anchorDate);
  const today = startOfToday();
  // Monday-first leading offset (0..6)
  const firstDow = getDay(start);
  const leadingEmpty = firstDow === 0 ? 6 : firstDow - 1;
  const totalDays = getDate(end);

  const days = Array.from({ length: totalDays }, (_, idx) => {
    const d = addDays(start, idx);
    return {
      dateObj: d,
      dateISO: format(d, 'yyyy-MM-dd'),
      day: getDate(d),
      isToday: isSameDay(d, today),
    };
  });

  return {
    leadingEmpty,
    days,
    monthLabel: formatMonthYearEs(anchorDate),
  };
}

export function resolveDayToDate(day: number, referenceDate: Date = new Date()): Date {
  return setDate(referenceDate, Math.max(1, Math.min(31, day)));
}

export function resolveDateISOToDay(dateISO?: string): number | null {
  if (!dateISO) return null;
  try {
    const parsed = parseISO(dateISO);
    if (isNaN(parsed.getTime())) return null;
    return getDate(parsed);
  } catch {
    return null;
  }
}

export function parseNaturalDateLabel(input?: string): {
  day: number;
  dateISO: string;
  label: string;
} {
  const today = startOfToday();
  const normalized = (input || '').trim().toLowerCase();

  if (normalized.includes('mañana') || normalized.includes('manana')) {
    const d = addDays(today, 1);
    return { day: getDate(d), dateISO: format(d, 'yyyy-MM-dd'), label: 'Mañana' };
  }
  if (normalized.includes('pasado')) {
    const d = addDays(today, 2);
    return { day: getDate(d), dateISO: format(d, 'yyyy-MM-dd'), label: format(d, 'd MMM', { locale: es }) };
  }
  if (normalized.includes('próxima semana') || normalized.includes('proxima semana')) {
    const d = addDays(today, 7);
    return { day: getDate(d), dateISO: format(d, 'yyyy-MM-dd'), label: format(d, 'd MMM', { locale: es }) };
  }

  return {
    day: getDate(today),
    dateISO: format(today, 'yyyy-MM-dd'),
    label: 'Hoy',
  };
}
