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
  tzOffset = '-05:00'
): string {
  const d = Math.max(1, Math.min(31, day)).toString().padStart(2, '0');
  const clean = formatMinutesToHHMM(parseTimeToMinutes(hhmm));
  return `2024-10-${d}T${clean}:00${tzOffset}`;
}

export interface PositionedEvent {
  event: CalendarEvent;
  range: ParsedTimeRange;
  topPx: number;
  heightPx: number;
  colIndex: number;
  totalCols: number;
}

/**
 * Computes non-overlapping vertical positions and side-by-side lane indices
 * for all events on a given day inside the 08:00-19:00 grid.
 */
export function layoutDayEvents(dayEvents: CalendarEvent[]): PositionedEvent[] {
  const sorted = [...dayEvents]
    .map((event) => ({ event, range: parseEventTimeRange(event) }))
    .sort((a, b) => a.range.startMinutes - b.range.startMinutes);

  const pxPerMin = HOUR_HEIGHT_PX / 60;
  const gridStartMin = GRID_START_HOUR * 60;

  // Sweep-line overlap grouping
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
        bg: 'bg-secondary-container/85 text-on-secondary-container',
        cardBg: 'bg-[#172536]/95 border-sky-400/35 text-sky-100',
        border: 'border-sky-400/40',
        dot: 'bg-sky-400',
        pill: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
      };
    case 'team_session':
      return {
        label: 'Sesión de Equipo',
        shortLabel: 'Equipo',
        bg: 'bg-tertiary-container/85 text-on-tertiary-container',
        cardBg: 'bg-[#122925]/95 border-emerald-400/35 text-emerald-100',
        border: 'border-emerald-400/40',
        dot: 'bg-emerald-400',
        pill: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
      };
    default:
      return {
        label: 'NexusBoard Core',
        shortLabel: 'Nexus Core',
        bg: 'bg-primary-container/85 text-on-primary-container',
        cardBg: 'bg-[#1c1c38]/95 border-indigo-400/35 text-indigo-100',
        border: 'border-indigo-400/40',
        dot: 'bg-indigo-400',
        pill: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
      };
  }
}

export function getSyncStateMeta(state?: CalendarSyncState) {
  switch (state) {
    case 'synced':
      return {
        label: 'Sincronizado',
        dotClass: 'bg-emerald-400',
        textClass: 'text-emerald-300',
      };
    case 'pending':
      return {
        label: 'Pendiente',
        dotClass: 'bg-amber-400',
        textClass: 'text-amber-300',
      };
    default:
      return {
        label: 'Local',
        dotClass: 'bg-slate-400',
        textClass: 'text-slate-300',
      };
  }
}
