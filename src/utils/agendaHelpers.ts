import { format, setDate } from 'date-fns';
import { CalendarEvent, CalendarSource, CalendarSyncState } from '../types';

export const GRID_START_HOUR = 8;
export const GRID_END_HOUR = 19;
export const HOUR_HEIGHT_PX = 64; // 64px per hour (~1.067px per minute)

export interface ParsedTimeRange {
  startStr: string;
  endStr: string;
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
}

export function parseTimeToMinutes(hhmm: string, fallback = 600): number {
  if (!hhmm) return fallback;
  const clean = hhmm.trim().toUpperCase();
  const isPM = clean.includes('PM');
  const isAM = clean.includes('AM');
  const numeric = clean.replace(/AM|PM/g, '').trim();
  const [hRaw, mRaw] = numeric.split(':');
  let h = parseInt(hRaw || '10', 10);
  const m = parseInt(mRaw || '0', 10);
  if (isNaN(h) || isNaN(m)) return fallback;
  if (isPM && h < 12) h += 12;
  if (isAM && h === 12) h = 0;
  return h * 60 + m;
}

export function formatMinutesToHHMM(totalMin: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMin));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

export function parseEventTimeRange(ev: CalendarEvent): ParsedTimeRange {
  const parts = (ev.time || '').split('-');
  const startRaw = parts[0]?.trim() || ev.startTime || '09:00';
  const startMinutes = parseTimeToMinutes(startRaw, 9 * 60);

  let endMinutes = parts[1]
    ? parseTimeToMinutes(parts[1].trim(), startMinutes + 60)
    : ev.endTime
    ? parseTimeToMinutes(ev.endTime, startMinutes + 60)
    : startMinutes + 60;

  if (endMinutes <= startMinutes) {
    endMinutes = startMinutes + 30;
  }

  return {
    startStr: formatMinutesToHHMM(startMinutes),
    endStr: formatMinutesToHHMM(endMinutes),
    startMinutes,
    endMinutes,
    durationMinutes: endMinutes - startMinutes,
  };
}

export function buildIsoDateTime(
  day: number,
  hhmm: string,
  tzOffset = '-05:00',
  anchorDate: Date = new Date()
): string {
  const clampedDay = Math.max(1, Math.min(31, day));
  const target = setDate(anchorDate, clampedDay);
  const datePart = format(target, 'yyyy-MM-dd');
  const clean = formatMinutesToHHMM(parseTimeToMinutes(hhmm));
  return `${datePart}T${clean}:00${tzOffset}`;
}

export interface PositionedEvent {
  event: CalendarEvent;
  range: ParsedTimeRange;
  topPx: number;
  heightPx: number;
  colIndex: number;
  totalCols: number;
}

export function layoutDayEvents(dayEvents: CalendarEvent[]): PositionedEvent[] {
  const sorted = [...dayEvents]
    .map((event) => ({ event, range: parseEventTimeRange(event) }))
    .sort((a, b) => a.range.startMinutes - b.range.startMinutes);

  const pxPerMin = HOUR_HEIGHT_PX / 60;
  const gridStartMin = GRID_START_HOUR * 60;

  const positioned: PositionedEvent[] = [];
  let cluster: { event: CalendarEvent; range: ParsedTimeRange }[] = [];
  let clusterEnd = -1;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    const laneEnds: number[] = [];
    const itemsWithLane: {
      event: CalendarEvent;
      range: ParsedTimeRange;
      lane: number;
    }[] = [];

    for (const item of cluster) {
      let placedLane = laneEnds.findIndex((end) => end <= item.range.startMinutes);
      if (placedLane === -1) {
        placedLane = laneEnds.length;
        laneEnds.push(item.range.endMinutes);
      } else {
        laneEnds[placedLane] = item.range.endMinutes;
      }
      itemsWithLane.push({ ...item, lane: placedLane });
    }

    const totalCols = Math.max(1, laneEnds.length);
    for (const item of itemsWithLane) {
      const clampedStart = Math.max(gridStartMin, item.range.startMinutes);
      const topPx = (clampedStart - gridStartMin) * pxPerMin;
      const heightPx = Math.max(28, item.range.durationMinutes * pxPerMin);
      positioned.push({
        event: item.event,
        range: item.range,
        topPx,
        heightPx,
        colIndex: item.lane,
        totalCols,
      });
    }
    cluster = [];
    clusterEnd = -1;
  };

  for (const item of sorted) {
    if (cluster.length === 0 || item.range.startMinutes < clusterEnd) {
      cluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.range.endMinutes);
    } else {
      flushCluster();
      cluster.push(item);
      clusterEnd = item.range.endMinutes;
    }
  }
  flushCluster();

  return positioned;
}

export function getSourceMeta(source: CalendarSource) {
  switch (source) {
    case 'google_calendar':
      return {
        label: 'Google Calendar',
        shortLabel: 'Google Cal',
        bg: 'bg-info-container text-on-info-container',
        cardBg: 'bg-info-container/95 border-info/45 text-on-info-container',
        border: 'border-info/40',
        dot: 'bg-info',
        pill: 'bg-info-container text-on-info-container border-info/30',
      };
    case 'team_session':
      return {
        label: 'Sesión de Equipo',
        shortLabel: 'Equipo',
        bg: 'bg-success-container text-on-success-container',
        cardBg: 'bg-success-container/95 border-success/45 text-on-success-container',
        border: 'border-success/40',
        dot: 'bg-success',
        pill: 'bg-success-container text-on-success-container border-success/30',
      };
    default:
      return {
        label: 'NexusBoard Core',
        shortLabel: 'Nexus Core',
        bg: 'bg-primary-container text-on-primary-container',
        cardBg: 'bg-primary-container/95 border-primary/45 text-on-primary-container',
        border: 'border-primary/40',
        dot: 'bg-primary',
        pill: 'bg-primary-container text-on-primary-container border-primary/30',
      };
  }
}

export function getSyncStateMeta(state?: CalendarSyncState) {
  switch (state) {
    case 'synced':
      return {
        label: 'Sincronizado',
        dotClass: 'bg-success',
        textClass: 'text-success',
      };
    case 'pending':
      return {
        label: 'Pendiente',
        dotClass: 'bg-warning',
        textClass: 'text-warning',
      };
    default:
      return {
        label: 'Local',
        dotClass: 'bg-outline',
        textClass: 'text-on-surface-variant',
      };
  }
}
