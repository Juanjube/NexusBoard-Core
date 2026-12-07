import React, { useMemo, useState } from 'react';
import { ScreenId, KanbanTask, CalendarEvent } from '../types';
import { TaskWSEvent, TaskWSConnectionState } from '../services/taskWebSocketService';
import { FloatingAIChat, ChatViewState } from '../components/FloatingAIChat';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { Avatar, Badge, Button, EmptyState, Input, Modal } from '../components/ui';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';
import { formatDayHeaderEs, getDayOffsetNumber } from '../utils/dates';
import { getPriorityMeta } from '../utils/priority';
import { getSourceMeta, parseEventTimeRange } from '../utils/agendaHelpers';

interface DashboardScreenProps {
  onNavigate: (screen: ScreenId) => void;
  kanbanTasks: KanbanTask[];
  calendarEvents: CalendarEvent[];
  onQuickAssign?: (taskId: string, person: string) => void;
  onCreateItem?: (type: string, title: string) => void;
  onAddTask?: (task: Omit<KanbanTask, 'id'>) => KanbanTask | void;
  onAddEvent?: (event: Omit<CalendarEvent, 'id'>) => void;
  onUpdateTask?: (task: KanbanTask) => void;
  onRestoreKanbanTasks?: (tasks: KanbanTask[]) => void;
  onRestoreCalendarEvents?: (events: CalendarEvent[]) => void;
  onApplyTasksToKanban?: (tasks: Partial<KanbanTask>[]) => void;
  wsStatus?: TaskWSConnectionState;
  connectedPeersCount?: number;
  wsFeedEvents?: TaskWSEvent[];
  onSimulateRemoteWSEvent?: () => void;
  isSidebarCollapsed?: boolean;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  onNavigate,
  kanbanTasks,
  calendarEvents,
  onCreateItem,
  onAddTask,
  onAddEvent,
  onUpdateTask,
  onRestoreKanbanTasks,
  onRestoreCalendarEvents,
  onApplyTasksToKanban,
  wsStatus = 'OPEN',
  connectedPeersCount = 1,
  wsFeedEvents = [],
  onSimulateRemoteWSEvent,
  isSidebarCollapsed = false,
}) => {
  const { resolvedTheme } = useTheme();
  const { showToast } = useToast();

  const [dashboardViewMode, setDashboardViewMode] = useState<'full' | 'focus'>('full');
  const [chatViewState, setChatViewState] = useState<ChatViewState>('compact');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemType, setNewItemType] = useState<'task' | 'event' | 'node'>('task');

  const isDark = resolvedTheme === 'dark';

  const chartPalette = useMemo(
    () => ({
      grid: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(71, 85, 105, 0.14)',
      axis: isDark ? '#94a3b8' : '#475569',
      tooltipBg: isDark ? '#131b2e' : '#ffffff',
      tooltipBorder: isDark ? 'rgba(192, 193, 255, 0.25)' : 'rgba(79, 70, 229, 0.25)',
      tooltipText: isDark ? '#dae2fd' : '#0f172a',
      done: isDark ? '#4edea3' : '#059669',
      inProgress: isDark ? '#38bdf8' : '#0284c7',
      assigned: isDark ? '#c084fc' : '#4f46e5',
      todo: isDark ? '#94a3b8' : '#64748b',
      review: isDark ? '#c084fc' : '#7c3aed',
    }),
    [isDark]
  );

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemTitle.trim()) return;
    if (onCreateItem) {
      onCreateItem(newItemType, newItemTitle.trim());
    }
    showToast({
      message: `${
        newItemType === 'task' ? 'Tarea' : newItemType === 'event' ? 'Evento' : 'Nodo'
      } creado con éxito`,
      variant: 'success',
    });
    setNewItemTitle('');
    setShowCreateModal(false);
  };

  const completedTasksCount = useMemo(
    () => kanbanTasks.filter((t) => t.column === 'done').length,
    [kanbanTasks]
  );
  const completionPct = useMemo(
    () => Math.round((completedTasksCount / Math.max(1, kanbanTasks.length)) * 100),
    [completedTasksCount, kanbanTasks.length]
  );

  const urgentReminders = useMemo(() => {
    const filtered = kanbanTasks.filter((t) => {
      if (t.column === 'done') return false;
      if (!t.dueDate) return t.priority === 'Urgente';
      const d = t.dueDate.toLowerCase();
      return (
        d.includes('hoy') ||
        d.includes('mañana') ||
        d.includes('24h') ||
        t.priority === 'Urgente'
      );
    });
    return filtered.length > 0
      ? filtered.slice(0, 6)
      : kanbanTasks.filter((t) => t.column !== 'done').slice(0, 3);
  }, [kanbanTasks]);

  const todayNumber = getDayOffsetNumber(0);
  const todayLabel = useMemo(() => formatDayHeaderEs(new Date()), []);

  const upcomingEvents = useMemo(() => {
    return [...calendarEvents]
      .filter((ev) => !ev.completed)
      .sort((a, b) => {
        const aIsToday = a.day === todayNumber ? 0 : 1;
        const bIsToday = b.day === todayNumber ? 0 : 1;
        if (aIsToday !== bIsToday) return aIsToday - bIsToday;
        if (a.day !== b.day) return a.day - b.day;
        return parseEventTimeRange(a).startMinutes - parseEventTimeRange(b).startMinutes;
      })
      .slice(0, 3);
  }, [calendarEvents, todayNumber]);

  const barChartData = useMemo(
    () => [
      {
        semana: 'Semana 1',
        completadas: Math.max(2, Math.floor(kanbanTasks.length * 0.15)),
        enProceso: Math.max(1, Math.floor(kanbanTasks.length * 0.1)),
        asignadas: Math.max(2, Math.floor(kanbanTasks.length * 0.25)),
      },
      {
        semana: 'Semana 2',
        completadas: Math.max(4, Math.floor(kanbanTasks.length * 0.25)),
        enProceso: Math.max(2, Math.floor(kanbanTasks.length * 0.15)),
        asignadas: Math.max(3, Math.floor(kanbanTasks.length * 0.3)),
      },
      {
        semana: 'Semana 3',
        completadas: Math.max(3, Math.floor(kanbanTasks.length * 0.3)),
        enProceso: Math.max(3, Math.floor(kanbanTasks.length * 0.2)),
        asignadas: Math.max(4, Math.floor(kanbanTasks.length * 0.35)),
      },
      {
        semana: 'Semana Actual',
        completadas: completedTasksCount,
        enProceso: kanbanTasks.filter((t) => t.column === 'in_progress').length,
        asignadas: kanbanTasks.length,
      },
    ],
    [kanbanTasks, completedTasksCount]
  );

  const pieChartData = useMemo(
    () => [
      {
        name: 'Pendientes',
        value: kanbanTasks.filter((t) => t.column === 'todo').length,
        color: chartPalette.todo,
      },
      {
        name: 'En Proceso',
        value: kanbanTasks.filter((t) => t.column === 'in_progress').length,
        color: chartPalette.inProgress,
      },
      {
        name: 'En Revisión',
        value: kanbanTasks.filter((t) => t.column === 'review').length,
        color: chartPalette.review,
      },
      {
        name: 'Completado',
        value: completedTasksCount,
        color: chartPalette.done,
      },
    ],
    [kanbanTasks, completedTasksCount, chartPalette]
  );

  const activityItems = useMemo(() => {
    const colLabelMap: Record<KanbanTask['column'], string> = {
      todo: 'Por Hacer',
      in_progress: 'En Proceso',
      review: 'En Review',
      done: 'Completado',
    };

    const liveItems = wsFeedEvents.slice(0, 5).map((ev) => {
      let action = 'actualizó';
      const detail = ev.payload.taskTitle || '';
      let icon = 'sync';
      if (ev.type === 'TASK_MOVED' && ev.payload.toColumn) {
        action = `movió a "${colLabelMap[ev.payload.toColumn]}"`;
        icon = 'swap_horiz';
      } else if (ev.type === 'TASK_ASSIGNEE_CHANGED' && ev.payload.assignee) {
        action = `asignó a ${ev.payload.assignee.name} en`;
        icon = 'person_add';
      } else if (ev.type === 'TASK_CREATED') {
        action = 'creó la tarea';
        icon = 'add_task';
      }
      return {
        user: ev.actorName,
        avatar: ev.actorAvatarLetter,
        color: ev.actorAvatarColor,
        action,
        target: ev.payload.taskCode || 'TAREA',
        detail,
        time: 'Ahora (WS)',
        icon,
        badgeVariant: 'success' as const,
      };
    });

    const staticItems = [
      {
        user: 'Juan Martínez',
        avatar: 'J',
        color: '#4f46e5',
        action: 'movió la tarea',
        target: kanbanTasks[0]?.code || 'NEX-501',
        detail: kanbanTasks[0]?.title || 'Autenticación OAuth 2.1 con PKCE',
        time: 'Hace 4 minutos',
        icon: 'task_alt',
        badgeVariant: 'primary' as const,
      },
      {
        user: 'María Gómez',
        avatar: 'M',
        color: '#db2777',
        action: 'añadió mejoras visuales en',
        target: 'Sistema UI',
        detail: 'Actualización de componentes en Pizarrón y Kanban',
        time: 'Hace 18 minutos',
        icon: 'palette',
        badgeVariant: 'info' as const,
      },
      {
        user: 'Carlos Ramos',
        avatar: 'C',
        color: '#7c3aed',
        action: 'sincronizó nodos en',
        target: 'Topología CRDT',
        detail: 'Actualización de arquitectura y diagramas del sprint',
        time: 'Hace 35 minutos',
        icon: 'hub',
        badgeVariant: 'primary' as const,
      },
      {
        user: 'Sarah Chen',
        avatar: 'S',
        color: '#059669',
        action: 'actualizó eventos en',
        target: 'Agenda Sprint',
        detail: calendarEvents[0]?.title || 'Daily Standup de Sprint 42',
        time: 'Hace 1 hora',
        icon: 'calendar_month',
        badgeVariant: 'success' as const,
      },
    ];

    return [...liveItems, ...staticItems];
  }, [wsFeedEvents, kanbanTasks, calendarEvents]);

  return (
    <div className="flex flex-col w-full pb-28 transition-[padding] duration-200">
      <div className="px-3.5 sm:px-space-lg py-4 sm:py-space-md space-y-5 sm:space-y-space-lg">
        {/* Top Context Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-md bg-surface-container-low px-4 py-3 rounded-xl border border-outline-variant/30 shadow-sm">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span className="text-xs font-medium text-outline">Espacio de Trabajo</span>
            <span className="text-outline/60 text-xs">/</span>
            <h1 className="nx-h3 text-on-surface font-semibold tracking-tight truncate">
              Dashboard
            </h1>
            {dashboardViewMode === 'focus' && (
              <Badge variant="primary" icon="center_focus_strong">
                Enfoque en Sprint y Tareas
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div
              className="inline-flex p-0.5 bg-surface-container-lowest rounded-lg border border-outline-variant/30"
              role="group"
              aria-label="Modo de visualización del dashboard"
            >
              <button
                type="button"
                onClick={() => setDashboardViewMode('full')}
                className={`min-h-[36px] sm:min-h-[32px] px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  dashboardViewMode === 'full'
                    ? 'bg-primary-container text-on-primary-container font-semibold'
                    : 'text-outline hover:text-on-surface'
                }`}
              >
                Vista Completa
              </button>
              <button
                type="button"
                onClick={() => setDashboardViewMode('focus')}
                className={`min-h-[36px] sm:min-h-[32px] px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  dashboardViewMode === 'focus'
                    ? 'bg-primary-container text-on-primary-container font-semibold'
                    : 'text-outline hover:text-on-surface'
                }`}
              >
                Modo Enfoque
              </button>
            </div>

            <Badge variant="success" dot>
              <span className="nx-mono uppercase">SYNC CRDT: 12MS</span>
            </Badge>

            <Button
              variant="primary"
              size="sm"
              icon="add"
              onClick={() => setShowCreateModal(true)}
            >
              Crear Elemento
            </Button>
          </div>
        </div>

        {/* KPI Row */}
        <div
          className={`grid gap-space-md ${
            dashboardViewMode === 'focus'
              ? 'grid-cols-1 md:grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'
          }`}
        >
          {/* Card 1: Kanban Sprint */}
          <button
            type="button"
            onClick={() => onNavigate('kanban')}
            className="text-left p-space-lg bg-surface-container rounded-xl shadow-sm flex flex-col justify-between hover:bg-surface-container-high transition-all cursor-pointer border border-outline-variant/25 hover:border-primary/45 group"
          >
            <div className="flex items-start justify-between gap-2 w-full">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-outline">
                  Sprint Activo: V2.4
                </p>
                <p className="font-headline-lg text-on-surface mt-1 group-hover:text-primary transition-colors">
                  {kanbanTasks.length}{' '}
                  <span className="text-sm font-semibold text-outline">tareas</span>
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-tertiary-container text-on-tertiary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  task_alt
                </span>
              </div>
            </div>
            <div className="mt-space-md space-y-1.5 w-full">
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-tertiary font-semibold flex items-center gap-0.5">
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    trending_up
                  </span>
                  {completedTasksCount} listas
                </span>
                <span className="text-on-surface-variant font-medium tabular-nums">
                  {completionPct}% completado
                </span>
              </div>
              <div className="w-full h-1.5 bg-surface-container-lowest rounded-full overflow-hidden">
                <div
                  className="h-full bg-tertiary rounded-full transition-all duration-300"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>
          </button>

          {/* Card 2: Whiteboard Nodes */}
          {dashboardViewMode === 'full' && (
            <button
              type="button"
              onClick={() => onNavigate('pizarron')}
              className="text-left p-space-lg bg-surface-container rounded-xl shadow-sm flex flex-col justify-between hover:bg-surface-container-high transition-all cursor-pointer border border-outline-variant/25 hover:border-secondary/45 group"
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-outline">
                    Nodos de Pizarrón
                  </p>
                  <p className="font-headline-lg text-on-surface mt-1 group-hover:text-secondary transition-colors">
                    142 <span className="text-sm font-semibold text-outline">vivos</span>
                  </p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    hub
                  </span>
                </div>
              </div>
              <div className="mt-space-md space-y-1.5 w-full">
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-secondary font-semibold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
                    CRDT Multi-región
                  </span>
                  <span className="text-on-surface-variant">42 cambios/min</span>
                </div>
                <div className="w-full h-1.5 bg-surface-container-lowest rounded-full overflow-hidden">
                  <div className="h-full bg-secondary rounded-full" style={{ width: '64%' }} />
                </div>
              </div>
            </button>
          )}

          {/* Card 3: Agenda */}
          <button
            type="button"
            onClick={() => onNavigate('agenda')}
            className="text-left p-space-lg bg-surface-container rounded-xl shadow-sm flex flex-col justify-between hover:bg-surface-container-high transition-all cursor-pointer border border-outline-variant/25 hover:border-primary/45 group"
          >
            <div className="flex items-start justify-between gap-2 w-full">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-outline">
                  Agenda del Sprint
                </p>
                <p className="font-headline-lg text-on-surface mt-1 group-hover:text-primary transition-colors">
                  {calendarEvents.length}{' '}
                  <span className="text-sm font-semibold text-outline">eventos</span>
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  event_available
                </span>
              </div>
            </div>
            <div className="mt-space-md space-y-1.5 w-full">
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-primary font-semibold flex items-center gap-1 truncate">
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    alarm
                  </span>
                  {upcomingEvents[0]?.title || 'Agenda al día'}
                </span>
              </div>
              <div className="w-full h-1.5 bg-surface-container-lowest rounded-full overflow-hidden">
                <div className="h-full bg-primary rounded-full" style={{ width: '55%' }} />
              </div>
            </div>
          </button>

          {/* Card 4: AI Architecture */}
          {dashboardViewMode === 'full' && (
            <button
              type="button"
              onClick={() => onNavigate('asistente-ia')}
              className="text-left p-space-lg bg-surface-container rounded-xl shadow-sm flex flex-col justify-between hover:bg-surface-container-high transition-all cursor-pointer border border-outline-variant/25 hover:border-tertiary/45 group"
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-outline">
                    Asistente Gemini IA
                  </p>
                  <p className="font-headline-lg text-tertiary mt-1">Activo</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-tertiary-container text-on-tertiary-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    smart_toy
                  </span>
                </div>
              </div>
              <div className="mt-space-md space-y-1.5 w-full">
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-on-surface font-semibold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-tertiary" />
                    Conectado con Workspace
                  </span>
                  <span className="text-outline">Abrir chat →</span>
                </div>
                <div className="w-full h-1.5 bg-surface-container-lowest rounded-full overflow-hidden">
                  <div className="h-full bg-tertiary rounded-full" style={{ width: '99%' }} />
                </div>
              </div>
            </button>
          )}
        </div>

        {/* WIDGET: Próximos Recordatorios (< 24h) */}
        <section className="w-full bg-surface-container rounded-xl p-space-lg shadow-sm border border-outline-variant/30 flex flex-col gap-space-md">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline-variant/20">
            <div className="flex items-center gap-space-sm">
              <div className="w-9 h-9 rounded-lg bg-danger-container text-on-danger-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  alarm_on
                </span>
              </div>
              <div>
                <h2 className="nx-h3 text-on-surface font-semibold">
                  Próximos Recordatorios (Vencimiento &lt; 24h)
                </h2>
                <p className="text-xs text-outline">
                  Tareas críticas y entregas próximas con prioridad urgente o vencimiento cercano
                </p>
              </div>
            </div>
            <Badge variant="danger" dot>
              {urgentReminders.length} Recordatorios Activos
            </Badge>
          </div>

          {urgentReminders.length === 0 ? (
            <EmptyState
              compact
              illustration="kanban"
              title="Sin recordatorios urgentes"
              description="Todas las entregas próximas están al día en el tablero Kanban."
              actionLabel="Ir al Tablero"
              actionIcon="view_kanban"
              onAction={() => onNavigate('kanban')}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
              {urgentReminders.map((task) => {
                const pMeta = getPriorityMeta(task.priority);
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onNavigate('kanban')}
                    className="text-left p-3.5 bg-surface-container-low rounded-xl border border-outline-variant/25 hover:border-primary/50 transition-all flex flex-col justify-between gap-3 cursor-pointer group shadow-sm hover:shadow-md"
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="nx-mono font-bold text-primary">{task.code}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold flex items-center gap-1 ${pMeta.badgeClass}`}
                      >
                        <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                          schedule
                        </span>
                        {task.dueDate || 'Vence Pronto'}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-on-surface group-hover:text-primary transition-colors line-clamp-2">
                      {task.title}
                    </h3>

                    <div className="flex items-center justify-between pt-2 border-t border-outline-variant/15 text-xs text-outline w-full">
                      <span className="flex items-center gap-1.5">
                        <Avatar
                          letter={task.assignee.avatarLetter}
                          color={task.assignee.avatarColor}
                          name={task.assignee.name}
                          size="xs"
                        />
                        <span>{task.assignee.name}</span>
                      </span>
                      <span className="text-primary font-semibold group-hover:underline">
                        Ver en Kanban →
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Weekly Completed Tasks Bar Chart Section using Recharts */}
        <section className="w-full bg-surface-container rounded-xl p-space-lg shadow-sm border border-outline-variant/30 flex flex-col gap-space-md">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-space-sm">
              <div className="w-10 h-10 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  bar_chart
                </span>
              </div>
              <div>
                <h2 className="nx-h3 text-on-surface font-semibold">
                  Métricas de Productividad: Tareas Completadas por Semana
                </h2>
                <p className="text-xs text-outline">
                  Basado en el progreso real del Tablero Kanban ({kanbanTasks.length} tareas sincronizadas)
                </p>
              </div>
            </div>
            <Badge variant="primary" icon="check_circle">
              {completedTasksCount} Tareas Listas en Sprint
            </Badge>
          </div>

          <div className="w-full h-72 pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barChartData} margin={{ top: 10, right: 20, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                <XAxis dataKey="semana" stroke={chartPalette.axis} fontSize={12} tickLine={false} />
                <YAxis stroke={chartPalette.axis} fontSize={12} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartPalette.tooltipBg,
                    borderColor: chartPalette.tooltipBorder,
                    borderRadius: '12px',
                    color: chartPalette.tooltipText,
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="completadas"
                  fill={chartPalette.done}
                  radius={[8, 8, 0, 0]}
                  name="Tareas Completadas"
                />
                <Bar
                  dataKey="enProceso"
                  fill={chartPalette.inProgress}
                  radius={[8, 8, 0, 0]}
                  name="Tareas en Proceso"
                />
                <Bar
                  dataKey="asignadas"
                  fill={chartPalette.assigned}
                  radius={[8, 8, 0, 0]}
                  name="Tareas Asignadas"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Kanban Distribution Pie Chart */}
        <section className="w-full bg-surface-container rounded-xl p-space-lg shadow-sm border border-outline-variant/30 flex flex-col gap-space-md">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-space-sm">
              <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  pie_chart
                </span>
              </div>
              <div>
                <h2 className="nx-h3 text-on-surface font-semibold">
                  Distribución Actual del Tablero Kanban
                </h2>
                <p className="text-xs text-outline">
                  Porcentaje de tareas por columna (Pendientes, En Proceso, Revisión, Completado)
                </p>
              </div>
            </div>
          </div>

          <div className="w-full h-72 pt-4 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieChartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={65}
                  outerRadius={95}
                  paddingAngle={4}
                  dataKey="value"
                  label={({ name, percent }: { name?: string; percent?: number }) =>
                    `${name || ''}: ${((percent || 0) * 100).toFixed(0)}%`
                  }
                >
                  {pieChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartPalette.tooltipBg,
                    borderColor: chartPalette.tooltipBorder,
                    borderRadius: '12px',
                    color: chartPalette.tooltipText,
                    fontSize: '12px',
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  wrapperStyle={{ fontSize: '12px', color: chartPalette.axis }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* WIDGET: Workspace Activity Feed */}
        <section className="w-full bg-surface-container rounded-xl p-space-lg shadow-sm border border-outline-variant/30 flex flex-col gap-space-md">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline-variant/20">
            <div className="flex items-center gap-space-sm">
              <div className="w-9 h-9 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  bolt
                </span>
              </div>
              <div>
                <h2 className="nx-h3 text-on-surface font-semibold">
                  Actividad Reciente del Equipo
                </h2>
                <p className="text-xs text-outline">
                  Sincronización en tiempo real del workspace multiusuario
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {onSimulateRemoteWSEvent && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon="sync"
                  onClick={onSimulateRemoteWSEvent}
                >
                  Simular Evento WS
                </Button>
              )}
              <Badge variant={wsStatus === 'OPEN' ? 'success' : 'warning'} dot>
                WS Live ({connectedPeersCount})
              </Badge>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            {activityItems.map((activity, idx) => (
              <div
                key={idx}
                className="p-3 bg-surface-container-low rounded-xl border border-outline-variant/20 flex items-center justify-between gap-3 hover:bg-surface-container-high transition-colors group"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <Avatar
                    letter={activity.avatar}
                    color={activity.color}
                    name={activity.user}
                    size="md"
                  />
                  <div className="flex flex-col overflow-hidden">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-on-surface text-[13px]">
                        {activity.user}
                      </span>
                      <span className="text-outline text-xs">{activity.action}</span>
                      <Badge variant={activity.badgeVariant}>{activity.target}</Badge>
                    </div>
                    <span className="text-outline text-xs truncate mt-0.5">
                      {activity.detail}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-outline nx-mono hidden sm:inline">
                    {activity.time}
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-surface-container-highest flex items-center justify-center text-outline group-hover:text-primary transition-colors">
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      {activity.icon}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Whiteboard Canvas Preview */}
        {dashboardViewMode === 'full' && (
          <section className="w-full bg-surface-container rounded-xl p-space-lg flex flex-col justify-between shadow-sm relative overflow-hidden group border border-outline-variant/30">
            <div className="flex items-center justify-between pb-space-md z-10 flex-wrap gap-2">
              <div className="flex items-center gap-space-sm">
                <div className="w-9 h-9 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    gesture
                  </span>
                </div>
                <div>
                  <h2 className="nx-h3 text-on-surface font-semibold">
                    Actividad Reciente del Pizarrón
                  </h2>
                  <p className="text-xs text-outline">
                    Mapa de Topología de Microservicios v3 &amp; Sesión Brainstorming
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="primary">Zoom: 85%</Badge>
                <Button
                  variant="secondary"
                  size="sm"
                  iconRight="open_in_new"
                  onClick={() => onNavigate('pizarron')}
                >
                  Abrir Pizarrón Completo
                </Button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('pizarron')}
              aria-label="Abrir vista previa del pizarrón colaborativo"
              className="text-left relative w-full h-72 bg-surface-container-lowest rounded-xl overflow-x-auto overflow-y-hidden shadow-inner select-none border border-outline-variant/25 cursor-pointer block"
            >
              <div className="relative min-w-[680px] h-full p-space-md">
                <svg
                  className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <defs>
                    <pattern
                      height="24"
                      id="grid-dots-dash"
                      patternUnits="userSpaceOnUse"
                      width="24"
                    >
                      <circle cx="2" cy="2" fill="currentColor" r="1.5" className="text-outline" />
                    </pattern>
                  </defs>
                  <rect fill="url(#grid-dots-dash)" height="100%" width="100%" />
                </svg>

                <svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
                  <path
                    className="opacity-80 text-primary"
                    d="M 140 85 C 220 85, 230 160, 310 160"
                    fill="none"
                    stroke="currentColor"
                    strokeDasharray="6,4"
                    strokeWidth="2"
                  />
                  <path
                    className="opacity-90 text-tertiary"
                    d="M 390 160 C 470 160, 480 90, 560 90"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                  <path
                    className="opacity-50 text-outline"
                    d="M 390 190 C 460 210, 480 230, 550 230"
                    fill="none"
                    stroke="currentColor"
                    strokeDasharray="4,4"
                    strokeWidth="1.5"
                  />
                </svg>

                <div className="absolute top-12 left-6 w-40 bg-surface-container-high p-3 rounded-lg shadow-md border border-primary/25">
                  <div className="flex items-center justify-between mb-1">
                    <span className="nx-mono text-primary font-bold">API GATEWAY</span>
                    <span className="w-2 h-2 rounded-full bg-tertiary" />
                  </div>
                  <p className="text-xs text-on-surface truncate">Kong Ingress / Edge</p>
                  <div className="flex justify-between items-center mt-2 text-outline text-[11px]">
                    <span>Port: 443</span>
                    <span className="text-tertiary font-semibold">99.9%</span>
                  </div>
                </div>

                <div className="absolute top-24 left-72 w-48 bg-surface-container-highest p-3 rounded-lg shadow-lg border border-primary/40">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-on-surface font-semibold flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px] text-primary">
                        security
                      </span>
                      Auth Engine v2
                    </span>
                    <Badge variant="primary">CRDT</Badge>
                  </div>
                  <p className="text-[11px] text-on-surface-variant">OAuth2 / JWT Token Forge</p>
                  <div className="flex items-center gap-1 mt-2 text-outline text-[11px]">
                    <span className="material-symbols-outlined text-[13px] text-tertiary">
                      sync
                    </span>
                    <span>Cluster de 3 réplicas</span>
                  </div>
                </div>

                <div className="absolute top-8 right-12 w-48 bg-surface-container-high p-3 rounded-lg shadow-md border border-outline-variant/35">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Avatar letter="J" color="#4f46e5" name="Juan Pérez" size="xs" />
                    <span className="text-[11px] font-semibold text-on-surface">Juan Pérez</span>
                    <span className="text-[11px] text-outline ml-auto">hace 8m</span>
                  </div>
                  <p className="text-[11px] text-on-surface-variant bg-surface-container-lowest/70 p-2 rounded">
                    "Validar latencia con Redis antes del pase a Stage."
                  </p>
                </div>

                <div className="absolute bottom-6 right-16 w-48 bg-surface-container-high p-3 rounded-lg shadow-md border border-outline-variant/35">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Avatar letter="M" color="#db2777" name="María Gómez" size="xs" />
                    <span className="text-[11px] font-semibold text-on-surface">María Gómez</span>
                    <span className="text-[11px] text-outline ml-auto">hace 14m</span>
                  </div>
                  <p className="text-[11px] text-on-surface-variant bg-surface-container-lowest/70 p-2 rounded">
                    "Mockups listos para el endpoint de facturación."
                  </p>
                </div>

                <div className="absolute bottom-3 left-3 bg-surface-container-low/90 backdrop-blur-md px-3 py-1.5 rounded-lg flex items-center gap-2 shadow-sm border border-outline-variant/30">
                  <span className="material-symbols-outlined text-outline text-[16px]">map</span>
                  <span className="nx-mono text-outline">X: 1,420 | Y: -280</span>
                </div>
              </div>
            </button>

            <div className="flex items-center justify-between pt-space-md flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-outline">Editores activos:</span>
                <div className="flex -space-x-1.5">
                  <Avatar letter="J" color="#4f46e5" name="Juan" size="xs" />
                  <Avatar letter="M" color="#db2777" name="María" size="xs" />
                  <Avatar letter="C" color="#7c3aed" name="Carlos" size="xs" />
                </div>
              </div>
              <span className="nx-mono text-outline">
                Autoguardado continuo • Rama 'main-arch'
              </span>
            </div>
          </section>
        )}

        {/* Bottom Bento Row: Kanban Sprint Snapshot & Real Calendar Schedule */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg">
          {/* WIDGET 2: Kanban Sprint Snapshot */}
          <section className="lg:col-span-7 bg-surface-container rounded-xl p-space-lg shadow-sm flex flex-col justify-between border border-outline-variant/30">
            <div className="flex items-center justify-between pb-space-md gap-2 flex-wrap">
              <div className="flex items-center gap-space-sm">
                <div className="w-9 h-9 rounded-lg bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    view_week
                  </span>
                </div>
                <div>
                  <h2 className="nx-h3 text-on-surface font-semibold">
                    Resumen Kanban: Sprint Actual
                  </h2>
                  <p className="text-xs text-outline">
                    Sprint 42 • {kanbanTasks.length} Tareas Totales
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                iconRight="arrow_forward"
                onClick={() => onNavigate('kanban')}
              >
                Ver Tablero Completo
              </Button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-space-sm pt-space-xs">
              {(
                [
                  {
                    id: 'todo',
                    label: 'Por Hacer',
                    headerClass: 'text-outline',
                    badgeVariant: 'default' as const,
                  },
                  {
                    id: 'in_progress',
                    label: 'En Proceso',
                    headerClass: 'text-primary',
                    badgeVariant: 'primary' as const,
                  },
                  {
                    id: 'review',
                    label: 'En Review',
                    headerClass: 'text-secondary',
                    badgeVariant: 'info' as const,
                  },
                  {
                    id: 'done',
                    label: 'Listo',
                    headerClass: 'text-tertiary',
                    badgeVariant: 'success' as const,
                  },
                ] as const
              ).map((col) => {
                const colTasks = kanbanTasks.filter((t) => t.column === col.id);
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => onNavigate('kanban')}
                    className="text-left bg-surface-container-low p-space-sm rounded-xl flex flex-col justify-start space-y-2 cursor-pointer border border-outline-variant/20 hover:border-primary/40 transition-all"
                  >
                    <div className="flex items-center justify-between pb-1 w-full">
                      <span
                        className={`text-[11px] font-semibold uppercase tracking-wider ${col.headerClass}`}
                      >
                        {col.label}
                      </span>
                      <Badge variant={col.badgeVariant}>{colTasks.length}</Badge>
                    </div>
                    <div className="space-y-1.5 w-full">
                      {colTasks.length === 0 ? (
                        <div className="p-2 rounded bg-surface-container/50 text-[11px] text-outline text-center">
                          Sin tareas
                        </div>
                      ) : (
                        colTasks.slice(0, 2).map((task) => {
                          const pMeta = getPriorityMeta(task.priority);
                          return (
                            <div
                              key={task.id}
                              className="p-2 bg-surface-container rounded-lg shadow-sm border border-outline-variant/15"
                            >
                              <span className="nx-mono text-primary font-bold block">
                                {task.code}
                              </span>
                              <p className="text-xs text-on-surface line-clamp-2 mt-0.5 font-medium">
                                {task.title}
                              </p>
                              <div className="flex items-center justify-between mt-2 pt-1">
                                <span className={`text-[11px] font-semibold ${pMeta.textClass}`}>
                                  {pMeta.label}
                                </span>
                                <Avatar
                                  letter={task.assignee.avatarLetter}
                                  color={task.assignee.avatarColor}
                                  name={task.assignee.name}
                                  size="xs"
                                />
                              </div>
                            </div>
                          );
                        })
                      )}
                      {colTasks.length > 2 && (
                        <div className="p-1 rounded bg-surface-container/50 text-[11px] font-mono text-outline text-center">
                          +{colTasks.length - 2} más
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* WIDGET 3: Real Upcoming Milestones & Agenda */}
          <section className="lg:col-span-5 bg-surface-container rounded-xl p-space-lg shadow-sm flex flex-col justify-between border border-outline-variant/30">
            <div>
              <div className="flex items-center justify-between pb-space-md gap-2 flex-wrap">
                <div className="flex items-center gap-space-sm">
                  <div className="w-9 h-9 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      calendar_month
                    </span>
                  </div>
                  <div>
                    <h2 className="nx-h3 text-on-surface font-semibold">
                      Próximos Hitos &amp; Agenda
                    </h2>
                    <p className="text-xs text-outline">Eventos sincronizados en el sprint</p>
                  </div>
                </div>
                <Badge variant="default">{todayLabel}</Badge>
              </div>

              {upcomingEvents.length === 0 ? (
                <EmptyState
                  compact
                  illustration="agenda"
                  title="Agenda despejada"
                  description="No hay eventos pendientes próximos en el calendario del equipo."
                  actionLabel="Agendar reunión"
                  actionIcon="event"
                  onAction={() => onNavigate('agenda')}
                />
              ) : (
                <div className="space-y-2.5 pt-1">
                  {upcomingEvents.map((ev, index) => {
                    const srcMeta = getSourceMeta(ev.source || ev.type);
                    const range = parseEventTimeRange(ev);
                    return (
                      <div
                        key={ev.id}
                        className="p-3.5 bg-surface-container-high rounded-xl shadow-sm flex items-start justify-between gap-3 border border-outline-variant/25"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${srcMeta.pill}`}
                            >
                              {srcMeta.label}
                            </span>
                            {ev.day === todayNumber && index === 0 && (
                              <Badge variant="success">Hoy</Badge>
                            )}
                          </div>
                          <h3 className="text-sm text-on-surface font-semibold truncate">
                            {ev.title}
                          </h3>
                          <p className="text-xs text-outline flex items-center gap-1">
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                              schedule
                            </span>
                            <span>
                              Día {ev.day} · {range.startStr} – {range.endStr}
                              {ev.subtitle ? ` • ${ev.subtitle}` : ''}
                            </span>
                          </p>
                        </div>
                        <Button
                          variant={index === 0 ? 'primary' : 'secondary'}
                          size="sm"
                          onClick={() => onNavigate('agenda')}
                        >
                          {ev.hasMeet || ev.conferenceLink ? 'Entrar' : 'Ver'}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-space-md flex items-center justify-between text-xs text-outline border-t border-outline-variant/15 mt-4">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-tertiary" />
                Agenda interna activa
              </span>
              <button
                className="text-primary hover:underline font-semibold cursor-pointer"
                type="button"
                onClick={() => onNavigate('agenda')}
              >
                Agendar reunión +
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Modal: Crear Elemento */}
      <Modal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Crear Nuevo Elemento"
        subtitle="Añade una tarea, evento de agenda o nodo rápido al workspace"
        icon="add_circle"
        maxWidthClass="sm:max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowCreateModal(false)}>
              Cancelar
            </Button>
            <Button type="submit" form="dashboard-create-item-form" variant="primary">
              Guardar y Crear
            </Button>
          </>
        }
      >
        <form id="dashboard-create-item-form" onSubmit={handleCreateSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-on-surface-variant">
              Tipo de Elemento
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'task', label: 'Tarea Kanban', icon: 'view_kanban' },
                  { id: 'event', label: 'Evento Agenda', icon: 'calendar_today' },
                  { id: 'node', label: 'Nodo Pizarrón', icon: 'hub' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setNewItemType(opt.id)}
                  className={`min-h-[56px] py-2 px-3 rounded-xl text-xs flex flex-col items-center justify-center gap-1 border transition-all cursor-pointer ${
                    newItemType === opt.id
                      ? 'bg-primary-container text-on-primary-container border-primary font-semibold'
                      : 'bg-surface-container-high text-on-surface-variant border-outline-variant/30 hover:border-outline-variant/60'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {opt.icon}
                  </span>
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <Input
            label="Título o Descripción"
            required
            placeholder="ej. Definición de contratos API v2"
            value={newItemTitle}
            onChange={(e) => setNewItemTitle(e.target.value)}
          />
        </form>
      </Modal>

      <FloatingAIChat
        viewState={chatViewState}
        onViewStateChange={setChatViewState}
        kanbanTasks={kanbanTasks}
        calendarEvents={calendarEvents}
        wsStatus={wsStatus}
        connectedPeersCount={connectedPeersCount}
        onAddTask={onAddTask}
        onAddEvent={onAddEvent}
        onUpdateTask={onUpdateTask}
        onRestoreKanbanTasks={onRestoreKanbanTasks}
        onRestoreCalendarEvents={onRestoreCalendarEvents}
        onApplyTasksToKanban={onApplyTasksToKanban}
        onNavigateToScreen={onNavigate}
        onOpenSprintMetrics={() => setDashboardViewMode('full')}
        isSidebarCollapsed={isSidebarCollapsed}
      />
    </div>
  );
};
