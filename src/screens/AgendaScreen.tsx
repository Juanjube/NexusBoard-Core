import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarEvent,
  CalendarSource,
  KanbanTask,
  ScreenId,
} from '../types';
import {
  buildIsoDateTime,
  formatMinutesToHHMM,
  getSourceMeta,
  getSyncStateMeta,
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

const SPRINT_CEREMONIES: {
  type: NonNullable<CalendarEvent['ceremonyType']>;
  label: string;
  shortLabel: string;
  defaultDay: number;
  defaultStart: string;
  defaultEnd: string;
  defaultTitle: string;
  icon: string;
}[] = [
  {
    type: 'planning',
    label: 'Sprint Planning',
    shortLabel: 'Planning',
    defaultDay: 21,
    defaultStart: '09:00',
    defaultEnd: '10:30',
    defaultTitle: 'Sprint 42 Planning',
    icon: 'flag',
  },
  {
    type: 'daily',
    label: 'Daily Standup',
    shortLabel: 'Daily',
    defaultDay: 24,
    defaultStart: '09:30',
    defaultEnd: '10:00',
    defaultTitle: 'Daily Standup — Core CRDT',
    icon: 'bolt',
  },
  {
    type: 'review',
    label: 'Sprint Review',
    shortLabel: 'Review',
    defaultDay: 25,
    defaultStart: '15:00',
    defaultEnd: '16:15',
    defaultTitle: 'Sprint 42 Review & Demo',
    icon: 'co_present',
  },
  {
    type: 'retrospective',
    label: 'Retrospective',
    shortLabel: 'Retro',
    defaultDay: 25,
    defaultStart: '16:30',
    defaultEnd: '17:30',
    defaultTitle: 'Sprint 42 Retrospectiva',
    icon: 'psychology',
  },
];

const WEEK_DAYS = [
  { dayName: 'Lun', date: 21, fullName: 'Lunes, 21 de Octubre' },
  { dayName: 'Mar', date: 22, fullName: 'Martes, 22 de Octubre' },
  { dayName: 'Mié', date: 23, fullName: 'Miércoles, 23 de Octubre' },
  {
    dayName: 'Jue',
    date: 24,
    fullName: 'Jueves, 24 de Octubre',
    isToday: true,
  },
  { dayName: 'Vie', date: 25, fullName: 'Viernes, 25 de Octubre' },
  { dayName: 'Sáb', date: 26, fullName: 'Sábado, 26 de Octubre' },
  { dayName: 'Dom', date: 27, fullName: 'Domingo, 27 de Octubre' },
];

const ALL_SOURCES: CalendarSource[] = [
  'google_calendar',
  'nexus_core',
  'team_session',
];

export const AgendaScreen: React.FC<AgendaScreenProps> = ({
  onNavigate,
  events,
  kanbanTasks = [],
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent,
  onSyncEvents,
  agendaDayFilter,
  searchQuery = '',
}) => {
  const [selectedDay, setSelectedDay] = useState<number>(
    agendaDayFilter !== null && agendaDayFilter !== undefined
      ? agendaDayFilter
      : 24
  );
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day'>('week');
  const [selectedTimeZone, setSelectedTimeZone] = useState<string>('GMT-5');
  const [activeSources, setActiveSources] = useState<
    Record<CalendarSource, boolean>
  >({
    google_calendar: true,
    nexus_core: true,
    team_session: true,
  });

  // Modal & drawer state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [draftInitial, setDraftInitial] = useState<EventDraftInitial | null>(
    null
  );
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const [syncConfig, setSyncConfig] = useState<GoogleSyncConfig>({
    connected: true,
    accountEmail: 'workspace@nexusboard.io',
    selectedCalendarId: 'primary',
    syncMode: 'bidirectional',
    autoMeetLinks: true,
    lastSyncAt: 'Hoy · 10:15',
    lastSyncSummary:
      'API v3 Sandbox listo · 3 eventos externos vinculados sin conflictos.',
  });

  // Meet preview & notifications
  const [showMeetAlert, setShowMeetAlert] = useState(false);
  const [activeMeetRoom, setActiveMeetRoom] = useState(
    'https://meet.google.com/nex-core-sync'
  );
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);
  const [localCompletedMap, setLocalCompletedMap] = useState<
    Record<string, boolean>
  >({});

  // Live clock for current time marker
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (agendaDayFilter !== null && agendaDayFilter !== undefined) {
      setSelectedDay(agendaDayFilter);
    }
  }, [agendaDayFilter]);

  const showToast = (msg: string) => {
    setFeedbackToast(msg);
    setTimeout(() => setFeedbackToast(null), 3200);
  };

  const selectedDateStr = `2024-10-${selectedDay.toString().padStart(2, '0')}`;
  const tzInfo =
    TIMEZONES.find((t) => t.id === selectedTimeZone) || TIMEZONES[0];

  const handleDateInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    const parts = val.split('-');
    if (parts.length === 3) {
      const dayNum = parseInt(parts[2], 10);
      if (!isNaN(dayNum) && dayNum >= 1 && dayNum <= 31) {
        setSelectedDay(dayNum);
      }
    }
  };

  const handleStepDay = (delta: number) => {
    const step = viewMode === 'week' ? delta * 7 : delta;
    setSelectedDay((prev) => Math.max(1, Math.min(31, prev + step)));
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
    !activeSources.google_calendar ||
    !activeSources.nexus_core ||
    !activeSources.team_session;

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

  // Day's sorted events for "Agenda de Hoy"
  const selectedDayInfo = WEEK_DAYS.find((d) => d.date === selectedDay) || {
    dayName: 'Oct',
    date: selectedDay,
    fullName: `${selectedDay} de Octubre, 2024`,
    isToday: selectedDay === 24,
  };

  const selectedDayEvents = useMemo(() => {
    return filteredEvents
      .filter((e) => e.day === selectedDay)
      .sort(
        (a, b) =>
          parseEventTimeRange(a).startMinutes -
          parseEventTimeRange(b).startMinutes
      );
  }, [filteredEvents, selectedDay]);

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
    showToast(
      nextCompleted
        ? `"${ev.title}" completado`
        : `"${ev.title}" marcado como pendiente`
    );
  };

  // Current time marker clamped nicely to timeline (or default 10:42 on Day 24)
  const currentTimeMinutes = useMemo(() => {
    const raw = now.getHours() * 60 + now.getMinutes() + tzInfo.offsetMin;
    const wrapped = ((raw % 1440) + 1440) % 1440;
    if (
      wrapped >= GRID_START_HOUR * 60 &&
      wrapped <= GRID_END_HOUR * 60
    ) {
      return wrapped;
    }
    // Keep a crisp visible reference line at 10:42 when previewed outside work hours
    return 10 * 60 + 42;
  }, [now, tzInfo.offsetMin]);

  const currentLineTopPx =
    ((currentTimeMinutes - GRID_START_HOUR * 60) * HOUR_HEIGHT_PX) / 60;
  const currentLineLabel = formatMinutesToHHMM(currentTimeMinutes);

  // Modal openers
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
      conferenceLink:
        initial?.conferenceLink ??
        (syncConfig.autoMeetLinks
          ? 'https://meet.google.com/nex-sprint-42'
          : ''),
    });
    setEditorOpen(true);
  };

  const openSlotModal = (day: number, hour: number) => {
    const startHHMM = `${hour.toString().padStart(2, '0')}:00`;
    const endHHMM = `${Math.min(23, hour + 1)
      .toString()
      .padStart(2, '0')}:00`;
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
    showToast('Evento eliminado de la agenda');
  };

  // Sprint 42 Live Stats from kanbanTasks
  const sprintStats = useMemo(() => {
    const total = kanbanTasks.length || 1;
    const completed = kanbanTasks.filter((t) => t.column === 'done').length;
    const inReview = kanbanTasks.filter((t) => t.column === 'review').length;
    const inProgress = kanbanTasks.filter(
      (t) => t.column === 'in_progress'
    ).length;
    const totalPoints = total * 3;
    const donePoints = completed * 3 + inReview * 2 + inProgress * 1;
    const pct = Math.min(
      100,
      Math.round((donePoints / Math.max(1, totalPoints)) * 100)
    );
    return { total, completed, inProgress, inReview, totalPoints, donePoints, pct };
  }, [kanbanTasks]);

  const handleCeremonyAction = (
    ceremony: (typeof SPRINT_CEREMONIES)[number]
  ) => {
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
        conferenceLink: syncConfig.autoMeetLinks
          ? `https://meet.google.com/nex-${ceremony.type}`
          : '',
      });
    }
  };

  // Google Calendar Sync Simulation
  const syncedCount = events.filter((e) => e.syncState === 'synced').length;
  const pendingCount = events.length - syncedCount;

  const handleSyncNow = () => {
    if (!syncConfig.connected || isSyncing) return;
    setIsSyncing(true);

    setTimeout(() => {
      let updated = events.map((ev, index) => {
        const src = ev.source || ev.type;
        const range = parseEventTimeRange(ev);
        const shouldSync =
          syncConfig.syncMode === 'bidirectional' ||
          (syncConfig.syncMode === 'import_only' &&
            src === 'google_calendar') ||
          (syncConfig.syncMode === 'publish_sprint' &&
            (src === 'nexus_core' || Boolean(ev.ceremonyType)));

        if (!shouldSync) return ev;
        return {
          ...ev,
          calendarId: ev.calendarId || syncConfig.selectedCalendarId,
          externalId: ev.externalId || `gcal_sync_${4300 + index}`,
          syncState: 'synced' as const,
          start: ev.start || buildIsoDateTime(ev.day, range.startStr),
          end: ev.end || buildIsoDateTime(ev.day, range.endStr),
          timeZone: ev.timeZone || selectedTimeZone,
        };
      });

      if (
        (syncConfig.syncMode === 'bidirectional' ||
          syncConfig.syncMode === 'import_only') &&
        !updated.some((e) => e.externalId === 'gcal_imp_architecture')
      ) {
        updated = [
          ...updated,
          {
            id: `event-gcal-${Date.now()}`,
            title: 'Google Cal: Sync API Gateway & OAuth',
            time: '16:00 - 16:45',
            startTime: '16:00',
            endTime: '16:45',
            day: 24,
            type: 'google_calendar',
            source: 'google_calendar',
            calendarId: syncConfig.selectedCalendarId,
            externalId: 'gcal_imp_architecture',
            syncState: 'synced',
            start: buildIsoDateTime(24, '16:00'),
            end: buildIsoDateTime(24, '16:45'),
            timeZone: selectedTimeZone,
            conferenceLink: 'https://meet.google.com/nex-api-gateway',
            hasMeet: true,
            subtitle: 'Importado vía Google Calendar API',
            completed: false,
          },
        ];
      }

      if (onSyncEvents) {
        onSyncEvents(updated);
      }

      const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now
        .getMinutes()
        .toString()
        .padStart(2, '0')}`;
      setSyncConfig((prev) => ({
        ...prev,
        lastSyncAt: `Hoy · ${timeStr}`,
        lastSyncSummary: `Sincronización (${prev.syncMode}) completada sobre "${prev.selectedCalendarId}" · ${updated.length} eventos al día.`,
      }));
      setIsSyncing(false);
      showToast('Google Calendar sincronizado correctamente');
    }, 450);
  };

  const hoursList = Array.from(
    { length: GRID_END_HOUR - GRID_START_HOUR + 1 },
    (_, i) => GRID_START_HOUR + i
  );
  const totalGridHeightPx = (GRID_END_HOUR - GRID_START_HOUR + 1) * HOUR_HEIGHT_PX;

  // Build visible 7-day window for Week View (or standard Oct 21-27 Sprint 42 week if day is in it)
  const visibleWeekDays = useMemo(() => {
    if (selectedDay >= 21 && selectedDay <= 27) return WEEK_DAYS;
    const start = Math.max(1, Math.min(25, selectedDay - 3));
    const dayLabels = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
    return Array.from({ length: 7 }, (_, i) => {
      const d = start + i;
      return {
        dayName: dayLabels[i % 7],
        date: d,
        fullName: `${d} de Octubre, 2024`,
        isToday: d === 24,
      };
    });
  }, [selectedDay]);

  const renderPositionedEventCard = (
    item: ReturnType<typeof layoutDayEvents>[number],
    isSingleDayView = false
  ) => {
    const { event: ev, range, topPx, heightPx, colIndex, totalCols } = item;
    const src = ev.source || ev.type;
    const meta = getSourceMeta(src);
    const syncMeta = getSyncStateMeta(ev.syncState);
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
        className={`absolute z-10 rounded-lg border text-left transition-all hover:brightness-110 hover:z-20 shadow-md overflow-hidden group ${
          meta.cardBg
        } ${
          done ? 'opacity-55' : ''
        }`}
        title={`${ev.title} (${range.startStr} - ${range.endStr}) · ${meta.label}`}
      >
        <div
          className={`absolute left-0 top-0 bottom-0 w-1 ${meta.dot}`}
        />

        {isShort ? (
          <div className="h-full pl-2.5 pr-2 flex items-center justify-between gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[10px] font-mono opacity-85 shrink-0 tabular-nums">
                {range.startStr}
              </span>
              <span
                className={`text-[11px] font-semibold truncate ${
                  done ? 'line-through' : ''
                }`}
              >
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
              <div className="flex items-start justify-between gap-1.5">
                <p
                  className={`text-[11px] font-semibold leading-tight truncate ${
                    done ? 'line-through' : ''
                  }`}
                >
                  {ev.title}
                </p>
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1 ${syncMeta.dotClass}`}
                  title={`Estado: ${syncMeta.label}`}
                />
              </div>
              <p className="text-[10px] font-mono opacity-80 mt-0.5 tabular-nums truncate">
                {range.startStr} – {range.endStr}
              </p>
            </div>

            {heightPx >= 60 && (
              <div className="flex items-center justify-between gap-1 pt-0.5 min-w-0">
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border truncate ${meta.pill}`}
                >
                  {isSingleDayView ? meta.label : meta.shortLabel}
                </span>
                {(ev.conferenceLink || ev.hasMeet) && (
                  <span
                    className="inline-flex items-center gap-0.5 text-[10px] text-sky-300 shrink-0"
                    title="Incluye Google Meet"
                  >
                    <span className="material-symbols-outlined text-[12px]">
                      videocam
                    </span>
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
      {/* Feedback Toast */}
      {feedbackToast && (
        <div className="fixed top-20 right-6 z-50 px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface shadow-2xl flex items-center gap-2 border border-primary/40 animate-fade-in text-xs font-medium">
          <span className="material-symbols-outlined text-[18px] text-primary">
            event_available
          </span>
          <span>{feedbackToast}</span>
        </div>
      )}

      {/* Google Meet Connection Preview */}
      {showMeetAlert && (
        <div className="fixed top-20 right-6 z-50 px-4 py-3 rounded-xl bg-surface-container-high text-on-surface shadow-2xl flex items-center gap-3 border border-sky-400/40 animate-fade-in max-w-md">
          <span className="w-8 h-8 rounded-lg bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">
              videocam
            </span>
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-on-surface">
              Sala Google Meet lista
            </p>
            <p className="text-[11px] text-sky-300 font-mono truncate">
              {activeMeetRoom}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowMeetAlert(false)}
            className="p-1 rounded-lg hover:bg-surface-container-highest text-outline"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {/* Top Controls Bar */}
      <div className="px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-3 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Title + Navigation */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 mr-1">
              <h2 className="text-lg sm:text-xl font-bold text-on-surface tracking-tight">
                Octubre 2024
              </h2>
              <span className="px-2 py-0.5 rounded-md bg-primary-container/35 text-primary text-[11px] font-semibold border border-primary/25 tabular-nums whitespace-nowrap shrink-0">
                Sprint 42
              </span>
            </div>

            <div className="flex items-center bg-surface-container-low rounded-xl p-1 border border-outline-variant/20 gap-0.5">
              <button
                type="button"
                onClick={() => handleStepDay(-1)}
                className="w-7 h-7 rounded-lg hover:bg-surface-container-high text-on-surface-variant flex items-center justify-center transition-colors"
                title="Anterior"
              >
                <span className="material-symbols-outlined text-[18px]">
                  chevron_left
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedDay(24)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  selectedDay === 24
                    ? 'bg-primary text-on-primary'
                    : 'hover:bg-surface-container-high text-on-surface'
                }`}
              >
                Hoy · 24
              </button>
              <button
                type="button"
                onClick={() => handleStepDay(1)}
                className="w-7 h-7 rounded-lg hover:bg-surface-container-high text-on-surface-variant flex items-center justify-center transition-colors"
                title="Siguiente"
              >
                <span className="material-symbols-outlined text-[18px]">
                  chevron_right
                </span>
              </button>
            </div>

            <input
              type="date"
              value={selectedDateStr}
              onChange={handleDateInputChange}
              min="2024-10-01"
              max="2024-10-31"
              className="bg-surface-container-low text-on-surface text-xs px-2.5 py-1.5 rounded-xl border border-outline-variant/20 outline-none focus:border-primary cursor-pointer font-mono max-w-[140px] sm:max-w-none"
              aria-label="Seleccionar fecha"
            />
          </div>

          {/* Right: View Switcher, Timezone, Google Sync Badge & New Event */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {/* Segmented View Switcher */}
            <div className="flex items-center bg-surface-container-low p-1 rounded-xl border border-outline-variant/20">
              {(
                [
                  { id: 'month', label: 'Mes' },
                  { id: 'week', label: 'Semana' },
                  { id: 'day', label: 'Día' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    viewMode === tab.id
                      ? 'bg-surface-container-highest text-on-surface shadow-sm'
                      : 'text-outline hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Timezone Selector */}
            <div className="relative flex items-center">
              <select
                value={selectedTimeZone}
                onChange={(e) => setSelectedTimeZone(e.target.value)}
                className="bg-surface-container-low text-on-surface-variant hover:text-on-surface text-xs font-medium px-2.5 py-1.5 rounded-xl border border-outline-variant/20 outline-none focus:border-primary cursor-pointer"
                title="Zona horaria del calendario"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz.id} value={tz.id}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Google Calendar Sync Config Trigger */}
            <button
              type="button"
              onClick={() => setSyncModalOpen(true)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap shrink-0 ${
                syncConfig.connected
                  ? 'bg-surface-container-low border-sky-400/30 text-on-surface hover:border-sky-400/60'
                  : 'bg-surface-container-low border-outline-variant/25 text-outline hover:text-on-surface'
              }`}
              title="Configurar integración con Google Calendar API"
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  syncConfig.connected ? 'bg-emerald-400' : 'bg-slate-500'
                }`}
              />
              <span>
                Google Cal{' '}
                {syncConfig.connected ? 'Conectado' : 'Desconectado'}
              </span>
              {pendingCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-mono tabular-nums">
                  {pendingCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => openCreateModal()}
              className="px-3.5 py-1.5 rounded-xl bg-primary text-on-primary text-xs font-semibold flex items-center gap-1.5 hover:opacity-95 transition-opacity shadow-md whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
              <span>Nuevo Evento</span>
            </button>
          </div>
        </div>

        {/* Interactive Origin Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-surface-container-low/80 border border-outline-variant/15">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-outline uppercase tracking-wider mr-1">
              Orígenes:
            </span>
            {ALL_SOURCES.map((source) => {
              const meta = getSourceMeta(source);
              const active = activeSources[source];
              const count = events.filter(
                (e) => (e.source || e.type) === source
              ).length;

              return (
                <button
                  key={source}
                  type="button"
                  onClick={() => toggleSourceFilter(source)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-surface-container-high border-outline-variant/30 text-on-surface'
                      : 'bg-transparent border-outline-variant/10 text-outline opacity-55 hover:opacity-85'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                  <span>{meta.label}</span>
                  <span className="text-[10px] font-mono text-outline tabular-nums">
                    {count}
                  </span>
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
                className="text-[11px] text-primary hover:underline font-semibold ml-1 whitespace-nowrap shrink-0"
              >
                Mostrar todos
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 text-[11px] text-outline">
            <span className="hidden sm:inline">
              Haz clic en cualquier espacio vacío para agendar
            </span>
            <span className="font-mono text-emerald-300/90 tabular-nums">
              {syncedCount}/{events.length} sync
            </span>
          </div>
        </div>
      </div>

      {/* Main Split Workspace: Calendar Grid (Left ~66%) + Focused Right Column (Right ~34%) */}
      <div className="px-3.5 sm:px-6 lg:px-8 grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5">
        {/* LEFT: CALENDAR GRID */}
        <section className="xl:col-span-8 bg-surface-container-low rounded-2xl border border-outline-variant/20 overflow-hidden shadow-xl flex flex-col">
          {/* WEEK VIEW */}
          {viewMode === 'week' && (
            <div className="flex flex-col overflow-x-auto">
              {/* Days Header */}
              <div className="min-w-[720px] grid grid-cols-8 border-b border-outline-variant/15 bg-surface-container/60">
                <div className="py-3 px-2 text-center text-[10px] font-mono text-outline flex flex-col items-center justify-center border-r border-outline-variant/10">
                  <span>{selectedTimeZone}</span>
                </div>
                {visibleWeekDays.map((day) => {
                  const isSelected = day.date === selectedDay;
                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => setSelectedDay(day.date)}
                      className={`py-2.5 px-1 flex flex-col items-center gap-1 border-r border-outline-variant/10 last:border-r-0 transition-colors ${
                        isSelected
                          ? 'bg-primary-container/20'
                          : 'hover:bg-surface-container-high/40'
                      }`}
                    >
                      <span
                        className={`text-[10px] uppercase font-semibold tracking-wider ${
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

              {/* Scrollable Time Grid */}
              <div className="min-w-[720px] max-h-[600px] overflow-y-auto custom-scrollbar">
                <div
                  className="grid grid-cols-8 relative"
                  style={{ height: `${totalGridHeightPx}px` }}
                >
                  {/* Hour Labels Column */}
                  <div className="border-r border-outline-variant/15 bg-surface-container-lowest/35 relative">
                    {hoursList.map((hour, idx) => (
                      <div
                        key={hour}
                        style={{ height: `${HOUR_HEIGHT_PX}px` }}
                        className="px-2 pt-1 text-right text-[11px] font-mono text-outline/80 tabular-nums border-b border-outline-variant/10"
                      >
                        {`${hour.toString().padStart(2, '0')}:00`}
                        {idx === 0 && (
                          <span className="sr-only">Inicio de jornada</span>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* 7 Day Columns */}
                  {visibleWeekDays.map((day) => {
                    const isSelected = day.date === selectedDay;
                    const dayFiltered = filteredEvents.filter(
                      (e) => e.day === day.date
                    );
                    const positioned = layoutDayEvents(dayFiltered);

                    return (
                      <div
                        key={day.date}
                        className={`relative border-r border-outline-variant/10 last:border-r-0 ${
                          isSelected ? 'bg-primary-container/[0.04]' : ''
                        }`}
                      >
                        {/* Clickable Empty Hour Slots */}
                        {hoursList.map((hour) => (
                          <div
                            key={hour}
                            onClick={() => openSlotModal(day.date, hour)}
                            style={{ height: `${HOUR_HEIGHT_PX}px` }}
                            className="border-b border-outline-variant/10 hover:bg-primary/5 cursor-pointer transition-colors group relative"
                            title={`Agendar el ${day.dayName} ${day.date} a las ${hour
                              .toString()
                              .padStart(2, '0')}:00`}
                          >
                            <span className="opacity-0 group-hover:opacity-100 absolute right-1.5 top-1 text-[10px] text-primary font-semibold pointer-events-none">
                              +
                            </span>
                          </div>
                        ))}

                        {/* Current Time Line on Today (Oct 24) */}
                        {day.isToday && (
                          <div
                            style={{ top: `${currentLineTopPx}px` }}
                            className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                          >
                            <span className="w-2 h-2 rounded-full bg-rose-500 -ml-1 shadow-sm" />
                            <div className="flex-1 h-[1.5px] bg-rose-500/85" />
                          </div>
                        )}

                        {/* Duration-adaptive Events */}
                        {positioned.map((item) =>
                          renderPositionedEventCard(item, false)
                        )}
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
              <div className="px-4 sm:px-5 py-3 sm:py-3.5 border-b border-outline-variant/15 bg-surface-container/60 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-bold text-on-surface">
                    {selectedDayInfo.fullName}
                  </span>
                  {selectedDayInfo.isToday && (
                    <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary text-[10px] font-semibold border border-primary/30">
                      Hoy
                    </span>
                  )}
                </div>
                <span className="text-xs text-outline font-mono tabular-nums">
                  {selectedDayEvents.length}{' '}
                  {selectedDayEvents.length === 1 ? 'evento' : 'eventos'} ·{' '}
                  {selectedTimeZone}
                </span>
              </div>

              <div className="max-h-[600px] overflow-y-auto custom-scrollbar">
                <div
                  className="grid grid-cols-12 relative"
                  style={{ height: `${totalGridHeightPx}px` }}
                >
                  {/* Hours Column */}
                  <div className="col-span-2 sm:col-span-1 border-r border-outline-variant/15 bg-surface-container-lowest/35">
                    {hoursList.map((hour) => (
                      <div
                        key={hour}
                        style={{ height: `${HOUR_HEIGHT_PX}px` }}
                        className="px-2 pt-1.5 text-right text-[11px] font-mono text-outline tabular-nums border-b border-outline-variant/10"
                      >
                        {`${hour.toString().padStart(2, '0')}:00`}
                      </div>
                    ))}
                  </div>

                  {/* Single Day Timeline */}
                  <div className="col-span-10 sm:col-span-11 relative">
                    {hoursList.map((hour) => (
                      <div
                        key={hour}
                        onClick={() => openSlotModal(selectedDay, hour)}
                        style={{ height: `${HOUR_HEIGHT_PX}px` }}
                        className="border-b border-outline-variant/10 hover:bg-primary/5 cursor-pointer transition-colors group flex items-start justify-end px-3 pt-1.5"
                      >
                        <span className="opacity-0 group-hover:opacity-100 text-[11px] text-primary font-semibold pointer-events-none">
                          + Agendar a las {hour.toString().padStart(2, '0')}:00
                        </span>
                      </div>
                    ))}

                    {selectedDayInfo.isToday && (
                      <div
                        style={{ top: `${currentLineTopPx}px` }}
                        className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                      >
                        <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9px] font-mono font-bold -ml-1 shadow">
                          {currentLineLabel}
                        </span>
                        <div className="flex-1 h-[1.5px] bg-rose-500/85" />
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

          {/* MONTH VIEW */}
          {viewMode === 'month' && (
            <div className="flex flex-col overflow-x-auto">
              <div className="min-w-[560px]">
                <div className="grid grid-cols-7 border-b border-outline-variant/15 bg-surface-container/60">
                  {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
                    <div
                      key={d}
                      className="py-2.5 text-center text-[11px] font-semibold text-outline uppercase tracking-wider border-r border-outline-variant/10 last:border-r-0"
                    >
                      {d}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 bg-surface-container-lowest/30">
                  {/* Oct 1, 2024 starts on Tuesday -> 1 leading placeholder */}
                  <div className="min-h-[84px] sm:min-h-[104px] border-r border-b border-outline-variant/10 bg-surface-container-lowest/50" />
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((dayNum) => {
                    const dayItems = filteredEvents
                      .filter((e) => e.day === dayNum)
                      .sort(
                        (a, b) =>
                          parseEventTimeRange(a).startMinutes -
                          parseEventTimeRange(b).startMinutes
                      );
                    const isSelected = selectedDay === dayNum;
                    const isToday = dayNum === 24;

                    return (
                      <div
                        key={dayNum}
                        onClick={() => setSelectedDay(dayNum)}
                        className={`min-h-[84px] sm:min-h-[104px] p-1.5 border-r border-b border-outline-variant/10 flex flex-col gap-1 cursor-pointer transition-colors group ${
                          isSelected
                            ? 'bg-primary-container/15 ring-1 ring-inset ring-primary/40'
                            : 'hover:bg-surface-container-high/35'
                        }`}
                      >
                      <div className="flex items-center justify-between px-1">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold tabular-nums ${
                            isToday
                              ? 'bg-primary text-on-primary'
                              : isSelected
                              ? 'bg-surface-container-highest text-on-surface'
                              : 'text-on-surface-variant'
                          }`}
                        >
                          {dayNum}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openCreateModal({ day: dayNum });
                          }}
                          className="opacity-0 group-hover:opacity-100 w-5 h-5 rounded hover:bg-primary/20 text-primary flex items-center justify-center text-xs font-bold"
                          title={`Agendar el ${dayNum} de octubre`}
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
                              className={`w-full px-1.5 py-0.5 rounded text-left text-[10px] font-medium truncate border flex items-center gap-1 hover:brightness-110 ${meta.cardBg}`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`}
                              />
                              <span className="font-mono opacity-80 shrink-0 tabular-nums">
                                {r.startStr}
                              </span>
                              <span className="truncate">{ev.title}</span>
                            </button>
                          );
                        })}
                        {dayItems.length > 3 && (
                          <div className="text-[10px] text-outline pl-1 font-medium">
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

        {/* RIGHT FOCUSED COLUMN: Agenda de Hoy + Sprint Activo */}
        <aside className="xl:col-span-4 flex flex-col gap-5">
          {/* 1. AGENDA DE HOY */}
          <div className="bg-surface-container-low rounded-2xl border border-outline-variant/20 p-5 shadow-xl flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-outline-variant/15">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-on-surface">
                    {selectedDay === 24
                      ? 'Agenda de Hoy'
                      : `Agenda · Oct ${selectedDay}`}
                  </h3>
                  {selectedDay === 24 && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-semibold border border-emerald-400/25">
                      En curso
                    </span>
                  )}
                </div>
                <p className="text-xs text-outline mt-0.5">
                  {selectedDayInfo.fullName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openCreateModal({ day: selectedDay })}
                className="px-2.5 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-on-surface text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span className="material-symbols-outlined text-[15px]">
                  add
                </span>
                <span>Agendar</span>
              </button>
            </div>

            {selectedDayEvents.length === 0 ? (
              <div className="py-8 px-4 rounded-xl bg-surface-container-lowest/60 border border-dashed border-outline-variant/25 text-center space-y-2">
                <span className="material-symbols-outlined text-[28px] text-outline/60">
                  event_busy
                </span>
                <p className="text-xs text-on-surface-variant font-medium">
                  Sin eventos programados para este día
                </p>
                <button
                  type="button"
                  onClick={() => openCreateModal({ day: selectedDay })}
                  className="text-xs text-primary font-semibold hover:underline"
                >
                  + Crear primer bloque horario
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1 custom-scrollbar">
                {selectedDayEvents.map((ev, index) => {
                  const src = ev.source || ev.type;
                  const meta = getSourceMeta(src);
                  const syncMeta = getSyncStateMeta(ev.syncState);
                  const range = parseEventTimeRange(ev);
                  const done = isEventDone(ev);
                  const isNextHighlight =
                    selectedDay === 24 && !done && index === 0;
                  const meetUrl =
                    ev.conferenceLink ||
                    (ev.hasMeet
                      ? 'https://meet.google.com/nex-core-sync'
                      : '');

                  return (
                    <div
                      key={ev.id}
                      className={`p-3.5 rounded-xl border transition-all ${
                        isNextHighlight
                          ? 'bg-surface-container border-primary/40 shadow-md'
                          : 'bg-surface-container-lowest/70 border-outline-variant/15 hover:border-outline-variant/35'
                      } ${done ? 'opacity-65' : ''}`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => toggleEventCompleted(ev)}
                          className="mt-1 w-4 h-4 rounded accent-primary cursor-pointer shrink-0"
                          title="Marcar evento como completado"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono font-semibold text-on-surface-variant tabular-nums">
                              {range.startStr} – {range.endStr}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isNextHighlight && (
                                <span className="px-1.5 py-0.5 rounded bg-primary/20 text-primary text-[9px] font-bold uppercase tracking-wide">
                                  Próximo
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditModal(ev)}
                                className="p-1 rounded-md text-outline hover:text-on-surface hover:bg-surface-container-high"
                                title="Editar evento"
                              >
                                <span className="material-symbols-outlined text-[14px]">
                                  edit
                                </span>
                              </button>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => openEditModal(ev)}
                            className={`text-left text-xs font-bold text-on-surface hover:text-primary transition-colors mt-0.5 block w-full truncate ${
                              done ? 'line-through' : ''
                            }`}
                          >
                            {ev.title}
                          </button>

                          {(ev.subtitle || ev.location) && (
                            <p className="text-[11px] text-outline mt-0.5 truncate">
                              {ev.subtitle || ev.location}
                            </p>
                          )}

                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${meta.pill}`}
                              >
                                {meta.label}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] ${syncMeta.textClass}`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${syncMeta.dotClass}`}
                                />
                                <span>{syncMeta.label}</span>
                              </span>
                            </div>

                            {meetUrl && (
                              <button
                                type="button"
                                onClick={() => handleOpenMeet(meetUrl)}
                                className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-300 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[14px]">
                                  videocam
                                </span>
                                <span>Unirse a Meet</span>
                              </button>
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

          {/* 2. SPRINT ACTIVO (SPRINT 42) */}
          <div className="bg-surface-container-low rounded-2xl border border-outline-variant/20 p-5 shadow-xl flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <h3 className="text-sm font-bold text-on-surface">
                    Sprint Activo · Ciclo 42
                  </h3>
                </div>
                <p className="text-[11px] text-outline mt-0.5">
                  Oct 21 – Oct 27 · 6 días restantes
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('kanban')}
                className="px-2.5 py-1 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-xs font-semibold text-primary flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>Ver Kanban</span>
                <span className="material-symbols-outlined text-[14px]">
                  arrow_forward
                </span>
              </button>
            </div>

            <div className="p-3 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/15 space-y-2.5">
              <p className="text-[11px] text-on-surface-variant leading-relaxed">
                <span className="font-semibold text-on-surface">Objetivo:</span>{' '}
                Estabilización CRDT P2P, flujo Kanban y sincronización Google
                Calendar API.
              </p>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-outline">
                    Progreso de tareas y story points
                  </span>
                  <span className="font-mono font-bold text-on-surface tabular-nums">
                    {sprintStats.completed}/{sprintStats.total} tareas ·{' '}
                    {sprintStats.pct}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden">
                  <div
                    style={{ width: `${sprintStats.pct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-300"
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-outline font-mono tabular-nums pt-0.5">
                  <span>{sprintStats.inProgress} en proceso</span>
                  <span>{sprintStats.inReview} en review</span>
                  <span>
                    {sprintStats.donePoints}/{sprintStats.totalPoints} pts
                  </span>
                </div>
              </div>
            </div>

            {/* Ceremonies quick schedule / jump */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-outline uppercase tracking-wider">
                  Ceremonias del Sprint
                </span>
                <span className="text-[10px] text-outline">
                  Clic para ver o agendar
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {SPRINT_CEREMONIES.map((ceremony) => {
                  const scheduled = events.find(
                    (e) => e.ceremonyType === ceremony.type
                  );
                  return (
                    <button
                      key={ceremony.type}
                      type="button"
                      onClick={() => handleCeremonyAction(ceremony)}
                      className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                        scheduled
                          ? 'bg-surface-container/80 border-emerald-400/25 hover:border-emerald-400/50'
                          : 'bg-surface-container-lowest/60 border-outline-variant/15 hover:border-primary/40'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`material-symbols-outlined text-[16px] shrink-0 ${
                            scheduled ? 'text-emerald-300' : 'text-outline'
                          }`}
                        >
                          {ceremony.icon}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-on-surface truncate">
                            {ceremony.shortLabel}
                          </div>
                          <div className="text-[10px] text-outline font-mono tabular-nums">
                            {scheduled
                              ? `Oct ${scheduled.day}`
                              : '+ Programar'}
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

      {/* Event Create / Edit Modal */}
      <EventEditorModal
        isOpen={editorOpen}
        editingEvent={editingEvent}
        draftInitial={draftInitial}
        timeZoneLabel={selectedTimeZone}
        weekDays={WEEK_DAYS}
        onClose={() => {
          setEditorOpen(false);
          setEditingEvent(null);
          setDraftInitial(null);
        }}
        onSaveNew={(newEv) => {
          onAddEvent(newEv);
          setSelectedDay(newEv.day);
          showToast(`Evento "${newEv.title}" agendado`);
        }}
        onSaveEdit={(updatedEv) => {
          if (onUpdateEvent) {
            onUpdateEvent(updatedEv);
          }
          setSelectedDay(updatedEv.day);
          showToast(`Cambios guardados en "${updatedEv.title}"`);
        }}
        onDelete={handleDeleteEvent}
        onOpenMeet={handleOpenMeet}
      />

      {/* Google Calendar API Config Drawer */}
      <GoogleCalendarSyncModal
        isOpen={syncModalOpen}
        config={syncConfig}
        isSyncing={isSyncing}
        pendingCount={pendingCount}
        syncedCount={syncedCount}
        onChangeConfig={(patch) =>
          setSyncConfig((prev) => ({ ...prev, ...patch }))
        }
        onSyncNow={handleSyncNow}
        onClose={() => setSyncModalOpen(false)}
      />
    </div>
  );
};
