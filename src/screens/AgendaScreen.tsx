import React, { useEffect, useMemo, useState } from 'react';
import { addDays, addMonths, format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import {
  CalendarEvent,
  CalendarSource,
  KanbanTask,
  ScreenId,
} from '../types';
import {
  formatMinutesToHHMM,
  getSourceMeta,
  GRID_END_HOUR,
  GRID_START_HOUR,
  HOUR_HEIGHT_PX,
  layoutDayEvents,
  parseEventTimeRange,
} from '../utils/agendaHelpers';
import {
  EventDraftInitial,
  EventEditorModal,
} from '../components/agenda/EventEditorModal';
import {
  GoogleCalendarSyncModal,
  GoogleSyncConfig,
} from '../components/agenda/GoogleCalendarSyncModal';
import { Badge, Button, EmptyState } from '../components/ui';
import {
  formatDayHeaderEs,
  formatMonthYearEs,
  getDayOffsetNumber,
  getDynamicMonthGrid,
  getDynamicWeekDays,
  resolveDayToDate,
} from '../utils/dates';
import { useToast } from '../contexts/ToastContext';

interface AgendaScreenProps {
  onNavigate: (screen: ScreenId) => void;
  events: CalendarEvent[];
  kanbanTasks?: KanbanTask[];
  onAddEvent: (event: Omit<CalendarEvent, 'id'>) => void;
  onUpdateEvent?: (event: CalendarEvent) => void;
  onDeleteEvent?: (eventId: string) => void;
  onSyncEvents?: (events: CalendarEvent[]) => void;
  agendaDayFilter?: number | null;
  searchQuery?: string;
}

const TIMEZONES = [
  { id: 'GMT-5', label: 'GMT-5 · Bogotá / Lima', offsetMin: 0 },
  { id: 'GMT-6', label: 'GMT-6 · CDMX', offsetMin: -60 },
  { id: 'GMT-3', label: 'GMT-3 · Buenos Aires', offsetMin: 120 },
  { id: 'UTC', label: 'UTC · Londres', offsetMin: 300 },
] as const;

const ALL_SOURCES: CalendarSource[] = ['google_calendar', 'nexus_core', 'team_session'];

export const AgendaScreen: React.FC<AgendaScreenProps> = ({
  onNavigate,
  events,
  kanbanTasks = [],
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent,
  agendaDayFilter,
  searchQuery = '',
}) => {
  const { showToast } = useToast();
  const realTodayNumber = getDayOffsetNumber(0);

  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [selectedDay, setSelectedDay] = useState<number>(
    agendaDayFilter !== null && agendaDayFilter !== undefined
      ? agendaDayFilter
      : realTodayNumber
  );

  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day' | 'list'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'day' : 'week'
  );
  const [selectedTimeZone, setSelectedTimeZone] = useState<string>('GMT-5');
  const [activeSources, setActiveSources] = useState<Record<CalendarSource, boolean>>({
    google_calendar: true,
    nexus_core: true,
    team_session: true,
  });

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [draftInitial, setDraftInitial] = useState<EventDraftInitial | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);

  const [syncConfig, setSyncConfig] = useState<GoogleSyncConfig>({
    connected: false,
    accountEmail: '',
    selectedCalendarId: 'primary',
    syncMode: 'bidirectional',
    autoMeetLinks: true,
    lastSyncAt: 'No configurado',
    lastSyncSummary: 'Integración en desarrollo.',
  });

  const [showMeetAlert, setShowMeetAlert] = useState(false);
  const [activeMeetRoom, setActiveMeetRoom] = useState('https://meet.google.com/nex-core-sync');
  const [localCompletedMap, setLocalCompletedMap] = useState<Record<string, boolean>>({});
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (agendaDayFilter !== null && agendaDayFilter !== undefined) {
      setSelectedDay(agendaDayFilter);
      setAnchorDate(resolveDayToDate(agendaDayFilter, new Date()));
    }
  }, [agendaDayFilter]);

  const monthLabel = useMemo(() => formatMonthYearEs(anchorDate), [anchorDate]);
  const visibleWeekDays = useMemo(() => getDynamicWeekDays(anchorDate), [anchorDate]);
  const monthGrid = useMemo(() => getDynamicMonthGrid(anchorDate), [anchorDate]);

  const selectedDateObj = useMemo(
    () => resolveDayToDate(selectedDay, anchorDate),
    [selectedDay, anchorDate]
  );
  const selectedDateISO = useMemo(() => format(selectedDateObj, 'yyyy-MM-dd'), [selectedDateObj]);
  const selectedDayFullName = useMemo(
    () => formatDayHeaderEs(selectedDateObj),
    [selectedDateObj]
  );

  const tzInfo = TIMEZONES.find((t) => t.id === selectedTimeZone) || TIMEZONES[0];

  const handleDateInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (!val) return;
    const parsed = parseISO(val);
    if (!isNaN(parsed.getTime())) {
      setAnchorDate(parsed);
      setSelectedDay(parsed.getDate());
    }
  };

  const handleStep = (delta: number) => {
    const nextDate =
      viewMode === 'month'
        ? addMonths(anchorDate, delta)
        : viewMode === 'week'
        ? addDays(anchorDate, delta * 7)
        : addDays(anchorDate, delta);
    setAnchorDate(nextDate);
    setSelectedDay(nextDate.getDate());
  };

  const handleJumpToToday = () => {
    const today = new Date();
    setAnchorDate(today);
    setSelectedDay(today.getDate());
  };

  const toggleSourceFilter = (source: CalendarSource) => {
    setActiveSources((prev) => {
      const next = { ...prev, [source]: !prev[source] };
      if (!next.google_calendar && !next.nexus_core && !next.team_session) {
        return { google_calendar: true, nexus_core: true, team_session: true };
      }
      return next;
    });
  };

  const isFilteredBySource =
    !activeSources.google_calendar || !activeSources.nexus_core || !activeSources.team_session;

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      const src = ev.source || ev.type;
      if (!activeSources[src]) return false;
      if (q) {
        const matchTitle = ev.title.toLowerCase().includes(q);
        const matchSub = (ev.subtitle || '').toLowerCase().includes(q);
        if (!matchTitle && !matchSub) return false;
      }
      return true;
    });
  }, [events, activeSources, searchQuery]);

  const selectedDayEvents = useMemo(() => {
    return filteredEvents
      .filter((e) => e.day === selectedDay)
      .sort(
        (a, b) =>
          parseEventTimeRange(a).startMinutes - parseEventTimeRange(b).startMinutes
      );
  }, [filteredEvents, selectedDay]);

  const allSortedEvents = useMemo(() => {
    return [...filteredEvents].sort((a, b) => {
      if (a.day !== b.day) return a.day - b.day;
      return parseEventTimeRange(a).startMinutes - parseEventTimeRange(b).startMinutes;
    });
  }, [filteredEvents]);

  const isEventDone = (ev: CalendarEvent) =>
    localCompletedMap[ev.id] !== undefined
      ? localCompletedMap[ev.id]
      : Boolean(ev.completed);

  const toggleEventCompleted = (ev: CalendarEvent) => {
    const nextCompleted = !isEventDone(ev);
    setLocalCompletedMap((prev) => ({ ...prev, [ev.id]: nextCompleted }));
    if (onUpdateEvent) {
      onUpdateEvent({ ...ev, completed: nextCompleted });
    }
    showToast({
      message: nextCompleted
        ? `"${ev.title}" completado`
        : `"${ev.title}" marcado como pendiente`,
      variant: 'success',
    });
  };

  const currentTimeMinutes = useMemo(() => {
    const raw = now.getHours() * 60 + now.getMinutes() + tzInfo.offsetMin;
    const wrapped = ((raw % 1440) + 1440) % 1440;
    if (wrapped >= GRID_START_HOUR * 60 && wrapped <= GRID_END_HOUR * 60) {
      return wrapped;
    }
    return 10 * 60 + 42;
  }, [now, tzInfo.offsetMin]);

  const currentLineTopPx = ((currentTimeMinutes - GRID_START_HOUR * 60) * HOUR_HEIGHT_PX) / 60;
  const currentLineLabel = formatMinutesToHHMM(currentTimeMinutes);

  const openCreateModal = (initial?: Partial<EventDraftInitial>) => {
    setEditingEvent(null);
    setDraftInitial({
      day: initial?.day ?? selectedDay,
      startHHMM: initial?.startHHMM ?? '14:00',
      endHHMM: initial?.endHHMM ?? '15:00',
      title: initial?.title,
      type: initial?.type ?? 'nexus_core',
      ceremonyType: initial?.ceremonyType,
      subtitle: initial?.subtitle,
      conferenceLink: initial?.conferenceLink ?? '',
    });
    setEditorOpen(true);
  };

  const openSlotModal = (day: number, hour: number) => {
    const startHHMM = `${hour.toString().padStart(2, '0')}:00`;
    const endHHMM = `${Math.min(23, hour + 1).toString().padStart(2, '0')}:00`;
    openCreateModal({ day, startHHMM, endHHMM });
  };

  const openEditModal = (ev: CalendarEvent) => {
    setDraftInitial(null);
    setEditingEvent(ev);
    setEditorOpen(true);
  };

  const handleOpenMeet = (link?: string) => {
    setActiveMeetRoom(link || 'https://meet.google.com/nex-core-sync');
    setShowMeetAlert(true);
  };

  const handleDeleteEvent = (eventId: string) => {
    if (onDeleteEvent) {
      onDeleteEvent(eventId);
    }
  };

  const sprintStats = useMemo(() => {
    const total = kanbanTasks.length || 1;
    const completed = kanbanTasks.filter((t) => t.column === 'done').length;
    const inReview = kanbanTasks.filter((t) => t.column === 'review').length;
    const inProgress = kanbanTasks.filter((t) => t.column === 'in_progress').length;
    const totalPoints = total * 3;
    const donePoints = completed * 3 + inReview * 2 + inProgress * 1;
    const pct = Math.min(100, Math.round((donePoints / Math.max(1, totalPoints)) * 100));
    return { total, completed, inProgress, inReview, totalPoints, donePoints, pct };
  }, [kanbanTasks]);

  const sprintCeremonies = useMemo(() => {
    const mon = visibleWeekDays[0]?.date ?? realTodayNumber;
    const thu = visibleWeekDays[3]?.date ?? realTodayNumber;
    const fri = visibleWeekDays[4]?.date ?? realTodayNumber;
    return [
      {
        type: 'planning' as const,
        label: 'Sprint Planning',
        shortLabel: 'Planning',
        defaultDay: mon,
        defaultStart: '09:00',
        defaultEnd: '10:30',
        defaultTitle: 'Sprint 42 Planning',
        icon: 'flag',
      },
      {
        type: 'daily' as const,
        label: 'Daily Standup',
        shortLabel: 'Daily',
        defaultDay: realTodayNumber,
        defaultStart: '09:30',
        defaultEnd: '10:00',
        defaultTitle: 'Daily Standup — Core CRDT',
        icon: 'bolt',
      },
      {
        type: 'review' as const,
        label: 'Sprint Review',
        shortLabel: 'Review',
        defaultDay: fri,
        defaultStart: '15:00',
        defaultEnd: '16:15',
        defaultTitle: 'Sprint 42 Review & Demo',
        icon: 'co_present',
      },
      {
        type: 'retrospective' as const,
        label: 'Retrospective',
        shortLabel: 'Retro',
        defaultDay: thu,
        defaultStart: '16:30',
        defaultEnd: '17:30',
        defaultTitle: 'Sprint 42 Retrospectiva',
        icon: 'psychology',
      },
    ];
  }, [visibleWeekDays, realTodayNumber]);

  const handleCeremonyAction = (ceremony: (typeof sprintCeremonies)[number]) => {
    const existing = events.find((e) => e.ceremonyType === ceremony.type);
    if (existing) {
      setSelectedDay(existing.day);
      openEditModal(existing);
    } else {
      openCreateModal({
        day: ceremony.defaultDay,
        startHHMM: ceremony.defaultStart,
        endHHMM: ceremony.defaultEnd,
        title: ceremony.defaultTitle,
        type: 'nexus_core',
        ceremonyType: ceremony.type,
        subtitle: 'Sprint 42 · Ceremonia Oficial',
        conferenceLink: `https://meet.google.com/nex-${ceremony.type}`,
      });
    }
  };

  const hoursList = Array.from(
    { length: GRID_END_HOUR - GRID_START_HOUR + 1 },
    (_, i) => GRID_START_HOUR + i
  );
  const totalGridHeightPx = (GRID_END_HOUR - GRID_START_HOUR + 1) * HOUR_HEIGHT_PX;

  const renderPositionedEventCard = (
    item: ReturnType<typeof layoutDayEvents>[number],
    isSingleDayView = false
  ) => {
    const { event: ev, range, topPx, heightPx, colIndex, totalCols } = item;
    const src = ev.source || ev.type;
    const meta = getSourceMeta(src);
    const done = isEventDone(ev);
    const isShort = range.durationMinutes <= 45;
    const widthPct = 100 / totalCols;
    const leftPct = colIndex * widthPct;

    return (
      <button
        key={ev.id}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          openEditModal(ev);
        }}
        style={{
          top: `${topPx + 2}px`,
          height: `${Math.max(isShort ? 30 : 44, heightPx - 4)}px`,
          left: `calc(${leftPct}% + 3px)`,
          width: `calc(${widthPct}% - 6px)`,
        }}
        className={`absolute z-10 rounded-lg border text-left transition-all hover:brightness-110 hover:z-20 shadow-sm overflow-hidden group cursor-pointer ${
          meta.cardBg
        } ${done ? 'opacity-55' : ''}`}
        title={`${ev.title} (${range.startStr} - ${range.endStr}) · ${meta.label}`}
      >
        <div className={`absolute left-0 top-0 bottom-0 w-1 ${meta.dot}`} />

        {isShort ? (
          <div className="h-full pl-2.5 pr-2 flex items-center justify-between gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] nx-mono opacity-85 shrink-0 tabular-nums">
                {range.startStr}
              </span>
              <span className={`text-[11px] font-semibold truncate ${done ? 'line-through' : ''}`}>
                {ev.title}
              </span>
            </div>
            {(ev.conferenceLink || ev.hasMeet) && (
              <span className="material-symbols-outlined text-[13px] opacity-85 shrink-0">
                videocam
              </span>
            )}
          </div>
        ) : (
          <div className="h-full pl-2.5 pr-2 py-1.5 flex flex-col justify-between min-w-0">
            <div className="min-w-0">
              <p className={`text-xs font-semibold leading-tight truncate ${done ? 'line-through' : ''}`}>
                {ev.title}
              </p>
              <p className="text-[11px] nx-mono opacity-80 mt-0.5 tabular-nums truncate">
                {range.startStr} – {range.endStr}
              </p>
            </div>

            {heightPx >= 64 && (
              <div className="flex items-center justify-between gap-1 pt-0.5 min-w-0">
                <span className={`px-1.5 py-0.5 rounded text-[11px] font-semibold border truncate ${meta.pill}`}>
                  {isSingleDayView ? meta.label : meta.shortLabel}
                </span>
                {(ev.conferenceLink || ev.hasMeet) && (
                  <span
                    className="inline-flex items-center gap-0.5 text-[11px] text-info shrink-0"
                    title="Incluye Google Meet"
                  >
                    <span className="material-symbols-outlined text-[13px]">videocam</span>
                    {isSingleDayView && <span>Meet</span>}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="flex flex-col w-full pb-20">
      {/* Google Meet Connection Preview */}
      {showMeetAlert && (
        <div className="fixed top-20 right-6 z-50 px-4 py-3 rounded-xl bg-surface-container-high text-on-surface shadow-2xl flex items-center gap-3 border border-info/40 max-w-md">
          <span className="w-8 h-8 rounded-lg bg-info-container text-on-info-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">videocam</span>
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-on-surface">Sala Google Meet lista</p>
            <p className="text-[11px] text-info nx-mono truncate">{activeMeetRoom}</p>
          </div>
          <button
            type="button"
            aria-label="Cerrar aviso de Meet"
            onClick={() => setShowMeetAlert(false)}
            className="p-1.5 rounded-lg hover:bg-surface-container-highest text-outline cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {/* Top Controls Bar */}
      <div className="px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-3 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Title + Real Date Navigation */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 mr-1">
              <h1 className="nx-h2 text-on-surface tracking-tight">{monthLabel}</h1>
              <Badge variant="primary">Sprint 42</Badge>
            </div>

            <div className="flex items-center bg-surface-container-low rounded-xl p-1 border border-outline-variant/25 gap-0.5">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label="Periodo anterior"
                className="min-w-[38px] min-h-[38px] sm:min-w-[32px] sm:min-h-[32px] rounded-lg hover:bg-surface-container-high text-on-surface-variant flex items-center justify-center transition-colors cursor-pointer"
                title="Anterior"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  chevron_left
                </span>
              </button>
              <button
                type="button"
                onClick={handleJumpToToday}
                className={`min-h-[38px] sm:min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedDay === realTodayNumber
                    ? 'bg-primary text-on-primary'
                    : 'hover:bg-surface-container-high text-on-surface'
                }`}
              >
                Hoy · {realTodayNumber}
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label="Periodo siguiente"
                className="min-w-[38px] min-h-[38px] sm:min-w-[32px] sm:min-h-[32px] rounded-lg hover:bg-surface-container-high text-on-surface-variant flex items-center justify-center transition-colors cursor-pointer"
                title="Siguiente"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  chevron_right
                </span>
              </button>
            </div>

            <input
              type="date"
              value={selectedDateISO}
              onChange={handleDateInputChange}
              className="min-h-[40px] sm:min-h-[36px] bg-surface-container-low text-on-surface text-xs px-2.5 py-1.5 rounded-xl border border-outline-variant/25 outline-none focus:border-primary cursor-pointer font-mono max-w-[155px] sm:max-w-none"
              aria-label="Seleccionar fecha"
            />
          </div>

          {/* Right: View Switcher, Timezone, Disabled Google Sync + Próximamente, New Event */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center bg-surface-container-low p-1 rounded-xl border border-outline-variant/25">
              {(
                [
                  { id: 'day', label: 'Día' },
                  { id: 'list', label: 'Lista' },
                  { id: 'week', label: 'Semana' },
                  { id: 'month', label: 'Mes' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={`min-h-[36px] sm:min-h-[30px] px-3 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === tab.id
                      ? 'bg-surface-container-highest text-on-surface shadow-sm'
                      : 'text-outline hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Zona horaria del calendario"
              value={selectedTimeZone}
              onChange={(e) => setSelectedTimeZone(e.target.value)}
              className="min-h-[40px] sm:min-h-[36px] bg-surface-container-low text-on-surface-variant hover:text-on-surface text-xs font-medium px-2.5 py-1.5 rounded-xl border border-outline-variant/25 outline-none focus:border-primary cursor-pointer"
            >
              {TIMEZONES.map((tz) => (
                <option key={tz.id} value={tz.id}>
                  {tz.label}
                </option>
              ))}
            </select>

            {/* Disabled Google Calendar Sync Button + Próximamente Badge */}
            <div className="inline-flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                icon="sync"
                disabled
                title="Sincronización real con Google Calendar disponible próximamente"
              >
                Google Calendar
              </Button>
              <Badge variant="warning" icon="schedule">
                Próximamente
              </Badge>
            </div>

            <Button
              variant="primary"
              size="sm"
              icon="add"
              onClick={() => openCreateModal()}
            >
              Nuevo Evento
            </Button>
          </div>
        </div>

        {/* Interactive Origin Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-surface-container-low border border-outline-variant/20">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-outline uppercase tracking-wider mr-1">
              Orígenes:
            </span>
            {ALL_SOURCES.map((source) => {
              const meta = getSourceMeta(source);
              const active = activeSources[source];
              const count = events.filter((e) => (e.source || e.type) === source).length;

              return (
                <button
                  key={source}
                  type="button"
                  onClick={() => toggleSourceFilter(source)}
                  className={`min-h-[36px] sm:min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-surface-container-high border-outline-variant/35 text-on-surface'
                      : 'bg-transparent border-outline-variant/15 text-outline opacity-60 hover:opacity-90'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                  <span>{meta.label}</span>
                  <span className="text-[11px] nx-mono text-outline tabular-nums">{count}</span>
                </button>
              );
            })}

            {isFilteredBySource && (
              <button
                type="button"
                onClick={() =>
                  setActiveSources({
                    google_calendar: true,
                    nexus_core: true,
                    team_session: true,
                  })
                }
                className="text-xs text-primary hover:underline font-semibold ml-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Mostrar todos
              </button>
            )}
          </div>

          <span className="text-xs text-outline hidden sm:inline">
            Haz clic en cualquier espacio vacío para agendar
          </span>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="px-3.5 sm:px-6 lg:px-8 grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5">
        {/* LEFT: CALENDAR VIEWS */}
        <section className="xl:col-span-8 bg-surface-container-low rounded-2xl border border-outline-variant/25 overflow-hidden shadow-sm flex flex-col">
          {/* WEEK VIEW */}
          {viewMode === 'week' && (
            <div className="flex flex-col overflow-x-auto">
              <div className="min-w-[720px] grid grid-cols-8 border-b border-outline-variant/20 bg-surface-container/60">
                <div className="py-3 px-2 text-center text-[11px] nx-mono text-outline flex flex-col items-center justify-center border-r border-outline-variant/15">
                  <span>{selectedTimeZone}</span>
                </div>
                {visibleWeekDays.map((day) => {
                  const isSelected = day.date === selectedDay;
                  return (
                    <button
                      key={day.dateISO}
                      type="button"
                      onClick={() => {
                        setSelectedDay(day.date);
                        setAnchorDate(day.dateObj);
                      }}
                      className={`py-2.5 px-1 flex flex-col items-center gap-1 border-r border-outline-variant/15 last:border-r-0 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-primary-container/25'
                          : 'hover:bg-surface-container-high/50'
                      }`}
                    >
                      <span
                        className={`text-[11px] uppercase font-semibold tracking-wider ${
                          day.isToday
                            ? 'text-primary'
                            : isSelected
                            ? 'text-on-surface'
                            : 'text-outline'
                        }`}
                      >
                        {day.dayName}
                      </span>
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold tabular-nums ${
                          day.isToday
                            ? 'bg-primary text-on-primary shadow'
                            : isSelected
                            ? 'bg-surface-container-highest text-on-surface border border-outline-variant/40'
                            : 'text-on-surface-variant'
                        }`}
                      >
                        {day.date}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="min-w-[720px] max-h-[600px] overflow-y-auto">
                <div className="grid grid-cols-8 relative" style={{ height: `${totalGridHeightPx}px` }}>
                  <div className="border-r border-outline-variant/20 bg-surface-container-lowest/40 relative">
                    {hoursList.map((hour) => (
                      <div
                        key={hour}
                        style={{ height: `${HOUR_HEIGHT_PX}px` }}
                        className="px-2 pt-1 text-right text-[11px] nx-mono text-outline tabular-nums border-b border-outline-variant/15"
                      >
                        {`${hour.toString().padStart(2, '0')}:00`}
                      </div>
                    ))}
                  </div>

                  {visibleWeekDays.map((day) => {
                    const isSelected = day.date === selectedDay;
                    const dayFiltered = filteredEvents.filter((e) => e.day === day.date);
                    const positioned = layoutDayEvents(dayFiltered);

                    return (
                      <div
                        key={day.dateISO}
                        className={`relative border-r border-outline-variant/15 last:border-r-0 ${
                          isSelected ? 'bg-primary-container/[0.06]' : ''
                        }`}
                      >
                        {hoursList.map((hour) => (
                          <button
                            key={hour}
                            type="button"
                            onClick={() => openSlotModal(day.date, hour)}
                            style={{ height: `${HOUR_HEIGHT_PX}px` }}
                            className="w-full block border-b border-outline-variant/15 hover:bg-primary/5 cursor-pointer transition-colors group relative text-left"
                            aria-label={`Agendar ${day.dayName} ${day.date} a las ${hour
                              .toString()
                              .padStart(2, '0')}:00`}
                          >
                            <span className="opacity-0 group-hover:opacity-100 absolute right-1.5 top-1 text-[11px] text-primary font-semibold pointer-events-none">
                              +
                            </span>
                          </button>
                        ))}

                        {day.isToday && (
                          <div
                            style={{ top: `${currentLineTopPx}px` }}
                            className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                          >
                            <span className="w-2 h-2 rounded-full bg-danger -ml-1 shadow-sm" />
                            <div className="flex-1 h-[1.5px] bg-danger/85" />
                          </div>
                        )}

                        {positioned.map((item) => renderPositionedEventCard(item, false))}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* DAY VIEW */}
          {viewMode === 'day' && (
            <div className="flex flex-col">
              <div className="px-4 sm:px-5 py-3.5 border-b border-outline-variant/20 bg-surface-container/60 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-bold text-on-surface">{selectedDayFullName}</span>
                  {selectedDay === realTodayNumber && <Badge variant="primary">Hoy</Badge>}
                </div>
                <span className="text-xs text-outline nx-mono tabular-nums">
                  {selectedDayEvents.length}{' '}
                  {selectedDayEvents.length === 1 ? 'evento' : 'eventos'} · {selectedTimeZone}
                </span>
              </div>

              <div className="max-h-[600px] overflow-y-auto">
                <div className="grid grid-cols-12 relative" style={{ height: `${totalGridHeightPx}px` }}>
                  <div className="col-span-3 sm:col-span-2 lg:col-span-1 border-r border-outline-variant/20 bg-surface-container-lowest/40">
                    {hoursList.map((hour) => (
                      <div
                        key={hour}
                        style={{ height: `${HOUR_HEIGHT_PX}px` }}
                        className="px-2 pt-1.5 text-right text-[11px] nx-mono text-outline tabular-nums border-b border-outline-variant/15"
                      >
                        {`${hour.toString().padStart(2, '0')}:00`}
                      </div>
                    ))}
                  </div>

                  <div className="col-span-9 sm:col-span-10 lg:col-span-11 relative">
                    {hoursList.map((hour) => (
                      <button
                        key={hour}
                        type="button"
                        onClick={() => openSlotModal(selectedDay, hour)}
                        style={{ height: `${HOUR_HEIGHT_PX}px` }}
                        className="w-full border-b border-outline-variant/15 hover:bg-primary/5 cursor-pointer transition-colors group flex items-start justify-end px-3 pt-1.5"
                        aria-label={`Agendar a las ${hour.toString().padStart(2, '0')}:00`}
                      >
                        <span className="opacity-0 group-hover:opacity-100 text-[11px] text-primary font-semibold pointer-events-none">
                          + Agendar a las {hour.toString().padStart(2, '0')}:00
                        </span>
                      </button>
                    ))}

                    {selectedDay === realTodayNumber && (
                      <div
                        style={{ top: `${currentLineTopPx}px` }}
                        className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                      >
                        <span className="px-1.5 py-0.5 rounded bg-danger text-on-danger text-[11px] nx-mono font-bold -ml-1 shadow">
                          {currentLineLabel}
                        </span>
                        <div className="flex-1 h-[1.5px] bg-danger/85" />
                      </div>
                    )}

                    {layoutDayEvents(selectedDayEvents).map((item) =>
                      renderPositionedEventCard(item, true)
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* LIST VIEW */}
          {viewMode === 'list' && (
            <div className="p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
                <h2 className="nx-h3 text-on-surface font-semibold">
                  Lista de Eventos · {monthLabel}
                </h2>
                <Badge variant="default">{allSortedEvents.length} eventos</Badge>
              </div>
              {allSortedEvents.length === 0 ? (
                <EmptyState
                  illustration="agenda"
                  title="Sin eventos en esta vista"
                  description="Agenda una reunión, ceremonia o bloque de trabajo para comenzar."
                  actionLabel="Nuevo Evento"
                  actionIcon="add"
                  onAction={() => openCreateModal()}
                />
              ) : (
                <div className="space-y-2.5">
                  {allSortedEvents.map((ev) => {
                    const srcMeta = getSourceMeta(ev.source || ev.type);
                    const range = parseEventTimeRange(ev);
                    const done = isEventDone(ev);
                    return (
                      <div
                        key={ev.id}
                        className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={done}
                            onChange={() => toggleEventCompleted(ev)}
                            aria-label={`Marcar ${ev.title} como completado`}
                            className="mt-1 w-4 h-4 rounded accent-primary cursor-pointer shrink-0"
                          />
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="nx-mono font-semibold text-primary">
                                Día {ev.day} · {range.startStr} – {range.endStr}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${srcMeta.pill}`}
                              >
                                {srcMeta.label}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => openEditModal(ev)}
                              className={`text-left text-sm font-semibold text-on-surface hover:text-primary cursor-pointer block truncate ${
                                done ? 'line-through opacity-65' : ''
                              }`}
                            >
                              {ev.title}
                            </button>
                            {ev.subtitle && (
                              <p className="text-xs text-outline truncate">{ev.subtitle}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {(ev.conferenceLink || ev.hasMeet) && (
                            <Button
                              variant="secondary"
                              size="sm"
                              icon="videocam"
                              onClick={() => handleOpenMeet(ev.conferenceLink)}
                            >
                              Meet
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            icon="edit"
                            onClick={() => openEditModal(ev)}
                          >
                            Editar
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* MONTH VIEW */}
          {viewMode === 'month' && (
            <div className="flex flex-col overflow-x-auto">
              <div className="min-w-[560px]">
                <div className="grid grid-cols-7 border-b border-outline-variant/20 bg-surface-container/60">
                  {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
                    <div
                      key={d}
                      className="py-2.5 text-center text-[11px] font-semibold text-outline uppercase tracking-wider border-r border-outline-variant/15 last:border-r-0"
                    >
                      {d}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 bg-surface-container-lowest/30">
                  {Array.from({ length: monthGrid.leadingEmpty }).map((_, idx) => (
                    <div
                      key={`lead-${idx}`}
                      className="min-h-[96px] border-r border-b border-outline-variant/15 bg-surface-container-lowest/50"
                    />
                  ))}
                  {monthGrid.days.map((cell) => {
                    const dayItems = filteredEvents
                      .filter((e) => e.day === cell.day)
                      .sort(
                        (a, b) =>
                          parseEventTimeRange(a).startMinutes -
                          parseEventTimeRange(b).startMinutes
                      );
                    const isSelected = selectedDay === cell.day;

                    return (
                      <div
                        key={cell.dateISO}
                        onClick={() => {
                          setSelectedDay(cell.day);
                          setAnchorDate(cell.dateObj);
                        }}
                        className={`min-h-[96px] p-1.5 border-r border-b border-outline-variant/15 flex flex-col gap-1 cursor-pointer transition-colors group ${
                          isSelected
                            ? 'bg-primary-container/20 ring-1 ring-inset ring-primary/40'
                            : 'hover:bg-surface-container-high/40'
                        }`}
                      >
                        <div className="flex items-center justify-between px-1">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold tabular-nums ${
                              cell.isToday
                                ? 'bg-primary text-on-primary'
                                : isSelected
                                ? 'bg-surface-container-highest text-on-surface'
                                : 'text-on-surface-variant'
                            }`}
                          >
                            {cell.day}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openCreateModal({ day: cell.day });
                            }}
                            aria-label={`Agendar el día ${cell.day}`}
                            className="opacity-0 group-hover:opacity-100 w-6 h-6 rounded hover:bg-primary/20 text-primary flex items-center justify-center text-xs font-bold cursor-pointer"
                          >
                            +
                          </button>
                        </div>

                        <div className="space-y-1 overflow-hidden">
                          {dayItems.slice(0, 3).map((ev) => {
                            const meta = getSourceMeta(ev.source || ev.type);
                            const r = parseEventTimeRange(ev);
                            return (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditModal(ev);
                                }}
                                className={`w-full px-1.5 py-0.5 rounded text-left text-[11px] font-medium truncate border flex items-center gap-1 hover:brightness-110 cursor-pointer ${meta.cardBg}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
                                <span className="nx-mono opacity-80 shrink-0 tabular-nums">
                                  {r.startStr}
                                </span>
                                <span className="truncate">{ev.title}</span>
                              </button>
                            );
                          })}
                          {dayItems.length > 3 && (
                            <div className="text-[11px] text-outline pl-1 font-medium">
                              +{dayItems.length - 3} más
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT FOCUSED COLUMN */}
        <aside className="xl:col-span-4 flex flex-col gap-5">
          {/* 1. AGENDA DE HOY */}
          <div className="bg-surface-container-low rounded-2xl border border-outline-variant/25 p-5 shadow-sm flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-outline-variant/20">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="nx-h3 text-on-surface font-bold">
                    {selectedDay === realTodayNumber
                      ? 'Agenda de Hoy'
                      : `Agenda · ${format(selectedDateObj, 'd MMM', { locale: es })}`}
                  </h2>
                  {selectedDay === realTodayNumber && <Badge variant="success">En curso</Badge>}
                </div>
                <p className="text-xs text-outline mt-0.5">{selectedDayFullName}</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                icon="add"
                onClick={() => openCreateModal({ day: selectedDay })}
              >
                Agendar
              </Button>
            </div>

            {selectedDayEvents.length === 0 ? (
              <EmptyState
                compact
                illustration="agenda"
                title="Sin eventos programados"
                description="Este día está libre. Crea el primer bloque horario o reunión."
                actionLabel="Crear primer bloque"
                actionIcon="add"
                onAction={() => openCreateModal({ day: selectedDay })}
              />
            ) : (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {selectedDayEvents.map((ev, index) => {
                  const src = ev.source || ev.type;
                  const meta = getSourceMeta(src);
                  const range = parseEventTimeRange(ev);
                  const done = isEventDone(ev);
                  const isNextHighlight =
                    selectedDay === realTodayNumber && !done && index === 0;
                  const meetUrl =
                    ev.conferenceLink ||
                    (ev.hasMeet ? 'https://meet.google.com/nex-core-sync' : '');

                  return (
                    <div
                      key={ev.id}
                      className={`p-3.5 rounded-xl border transition-all ${
                        isNextHighlight
                          ? 'bg-surface-container border-primary/45 shadow-md'
                          : 'bg-surface-container-lowest/75 border-outline-variant/20 hover:border-outline-variant/45'
                      } ${done ? 'opacity-65' : ''}`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => toggleEventCompleted(ev)}
                          aria-label={`Marcar ${ev.title} como completado`}
                          className="mt-1 w-4 h-4 rounded accent-primary cursor-pointer shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] nx-mono font-semibold text-on-surface-variant tabular-nums">
                              {range.startStr} – {range.endStr}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isNextHighlight && <Badge variant="primary">Próximo</Badge>}
                              <button
                                type="button"
                                onClick={() => openEditModal(ev)}
                                aria-label={`Editar ${ev.title}`}
                                className="p-1.5 rounded-md text-outline hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
                                title="Editar evento"
                              >
                                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                                  edit
                                </span>
                              </button>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => openEditModal(ev)}
                            className={`text-left text-sm font-bold text-on-surface hover:text-primary transition-colors mt-0.5 block w-full truncate cursor-pointer ${
                              done ? 'line-through' : ''
                            }`}
                          >
                            {ev.title}
                          </button>

                          {(ev.subtitle || ev.location) && (
                            <p className="text-xs text-outline mt-0.5 truncate">
                              {ev.subtitle || ev.location}
                            </p>
                          )}

                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${meta.pill}`}
                            >
                              {meta.label}
                            </span>

                            {meetUrl && (
                              <Button
                                variant="secondary"
                                size="sm"
                                icon="videocam"
                                onClick={() => handleOpenMeet(meetUrl)}
                              >
                                Unirse a Meet
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. SPRINT ACTIVO */}
          <div className="bg-surface-container-low rounded-2xl border border-outline-variant/25 p-5 shadow-sm flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-tertiary" />
                  <h2 className="nx-h3 text-on-surface font-bold">Sprint Activo · Ciclo 42</h2>
                </div>
                <p className="text-xs text-outline mt-0.5">
                  {visibleWeekDays[0]?.shortLabel} – {visibleWeekDays[6]?.shortLabel}
                </p>
              </div>

              <Button
                variant="ghost"
                size="sm"
                iconRight="arrow_forward"
                onClick={() => onNavigate('kanban')}
              >
                Ver Kanban
              </Button>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20 space-y-2.5">
              <p className="text-xs text-on-surface-variant leading-relaxed">
                <span className="font-semibold text-on-surface">Objetivo:</span> Estabilización
                CRDT P2P, flujo Kanban y arquitectura colaborativa.
              </p>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-outline">Progreso de tareas y story points</span>
                  <span className="nx-mono font-bold text-on-surface tabular-nums">
                    {sprintStats.completed}/{sprintStats.total} tareas · {sprintStats.pct}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden">
                  <div
                    style={{ width: `${sprintStats.pct}%` }}
                    className="h-full rounded-full bg-primary transition-all duration-300"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-outline nx-mono tabular-nums pt-0.5">
                  <span>{sprintStats.inProgress} en proceso</span>
                  <span>{sprintStats.inReview} en review</span>
                  <span>
                    {sprintStats.donePoints}/{sprintStats.totalPoints} pts
                  </span>
                </div>
              </div>
            </div>

            {/* Ceremonies quick schedule */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-outline uppercase tracking-wider">
                  Ceremonias del Sprint
                </span>
                <span className="text-[11px] text-outline">Clic para ver o agendar</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {sprintCeremonies.map((ceremony) => {
                  const scheduled = events.find((e) => e.ceremonyType === ceremony.type);
                  return (
                    <button
                      key={ceremony.type}
                      type="button"
                      onClick={() => handleCeremonyAction(ceremony)}
                      className={`min-h-[52px] p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                        scheduled
                          ? 'bg-surface-container border-tertiary/35 hover:border-tertiary/60'
                          : 'bg-surface-container-lowest/70 border-outline-variant/20 hover:border-primary/45'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`material-symbols-outlined text-[16px] shrink-0 ${
                            scheduled ? 'text-tertiary' : 'text-outline'
                          }`}
                          aria-hidden="true"
                        >
                          {ceremony.icon}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-on-surface truncate">
                            {ceremony.shortLabel}
                          </div>
                          <div className="text-[11px] text-outline nx-mono tabular-nums">
                            {scheduled ? `Día ${scheduled.day}` : '+ Programar'}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>
      </div>

      <EventEditorModal
        isOpen={editorOpen}
        editingEvent={editingEvent}
        draftInitial={draftInitial}
        timeZoneLabel={selectedTimeZone}
        monthLabel={monthLabel}
        weekDays={visibleWeekDays}
        onClose={() => {
          setEditorOpen(false);
          setEditingEvent(null);
          setDraftInitial(null);
        }}
        onSaveNew={(newEv) => {
          onAddEvent(newEv);
          setSelectedDay(newEv.day);
          showToast({ message: `Evento "${newEv.title}" agendado`, variant: 'success' });
        }}
        onSaveEdit={(updatedEv) => {
          if (onUpdateEvent) onUpdateEvent(updatedEv);
          setSelectedDay(updatedEv.day);
          showToast({ message: `Cambios guardados en "${updatedEv.title}"`, variant: 'success' });
        }}
        onDelete={handleDeleteEvent}
        onOpenMeet={handleOpenMeet}
      />

      <GoogleCalendarSyncModal
        isOpen={syncModalOpen}
        config={syncConfig}
        isSyncing={false}
        onChangeConfig={(patch) => setSyncConfig((prev) => ({ ...prev, ...patch }))}
        onSyncNow={() => {}}
        onClose={() => setSyncModalOpen(false)}
      />
    </div>
  );
};
