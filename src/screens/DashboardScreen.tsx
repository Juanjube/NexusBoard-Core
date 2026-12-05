import React, { useState } from 'react';
import { ScreenId, KanbanTask, CalendarEvent } from '../types';
import { TaskWSEvent, TaskWSConnectionState } from '../services/taskWebSocketService';
import { FloatingAIChat, ChatViewState } from '../components/FloatingAIChat';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, Legend } from 'recharts';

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
  onQuickAssign,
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
  const [dashboardViewMode, setDashboardViewMode] = useState<'full' | 'focus'>('full');
  const [chatViewState, setChatViewState] = useState<ChatViewState>('compact');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemType, setNewItemType] = useState<'task' | 'event' | 'node'>('task');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const showFeedback = (msg: string) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(null), 3000);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemTitle.trim()) return;
    if (onCreateItem) {
      onCreateItem(newItemType, newItemTitle);
    }
    showFeedback(`¡${newItemType === 'task' ? 'Tarea' : newItemType === 'event' ? 'Evento' : 'Nodo'} creado con éxito!`);
    setNewItemTitle('');
    setShowCreateModal(false);
  };

  return (
    <div className="flex flex-col w-full pb-28 transition-[padding] duration-200">
      {/* Toast Notification */}
      {feedbackMsg && (
        <div className="fixed top-20 right-8 z-50 px-4 py-2 rounded-xl bg-[#141a28] text-slate-100 shadow-xl flex items-center gap-2 border border-emerald-500/30 animate-fade-in font-label-md text-label-md">
          <span className="material-symbols-outlined text-[18px] text-emerald-400">check_circle</span>
          <span>{feedbackMsg}</span>
        </div>
      )}

      <div className="px-3.5 sm:px-space-lg py-4 sm:py-space-md space-y-5 sm:space-y-space-lg">
        {/* Top Context Bar (Topbar) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-md bg-[#121723] px-4 py-3 rounded-xl border border-white/[0.08]">
          {/* Left: Current View Breadcrumb */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-medium text-slate-400">Espacio de Trabajo</span>
            <span className="text-slate-600 text-xs">/</span>
            <h1 className="text-sm font-semibold text-slate-100 tracking-tight truncate">Dashboard</h1>
            {dashboardViewMode === 'focus' && (
              <span className="ml-2 text-[11px] font-medium text-indigo-300">· Enfoque en Sprint y Tareas</span>
            )}
          </div>

          {/* Right: View Switcher + Sync CRDT + Primary Action */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Subtle View Toggle: Vista Completa vs Modo Enfoque */}
            <div
              className="inline-flex p-0.5 bg-[#0b101b] rounded-lg border border-white/[0.07]"
              role="group"
              aria-label="Modo de visualización del dashboard"
            >
              <button
                type="button"
                onClick={() => setDashboardViewMode('full')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  dashboardViewMode === 'full'
                    ? 'bg-indigo-500/20 text-indigo-200 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Vista Completa
              </button>
              <button
                type="button"
                onClick={() => setDashboardViewMode('focus')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  dashboardViewMode === 'focus'
                    ? 'bg-indigo-500/20 text-indigo-200 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Modo Enfoque
              </button>
            </div>

            {/* Live Sync Indicator */}
            <div className="flex items-center gap-2 px-3 py-1.5 bg-[#0b101b] rounded-lg border border-white/[0.07]">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="font-mono text-[11px] text-emerald-300 font-semibold tracking-wider uppercase whitespace-nowrap">
                SYNC CRDT: 12MS
              </span>
            </div>

            {/* Primary CTA */}
            <button
              className="px-3.5 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors active:scale-95 whitespace-nowrap"
              type="button"
              onClick={() => setShowCreateModal(true)}
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
              <span>Crear Elemento</span>
            </button>
          </div>
        </div>

        {/* KPI Row: 4 Metric Cards (2 focused cards in Modo Enfoque) */}
        <div
          className={`grid gap-space-md ${
            dashboardViewMode === 'focus'
              ? 'grid-cols-1 md:grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'
          }`}
        >
          {/* Card 1: Kanban Sprint */}
          <div 
            onClick={() => onNavigate('kanban')}
            className="p-space-lg bg-surface-container rounded-xl shadow-md flex flex-col justify-between hover:bg-surface-container-high transition-all cursor-pointer border border-outline-variant/10 hover:border-primary/40 group"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="font-label-sm text-label-sm uppercase tracking-wider text-outline">Sprint Activo: V2.4</p>
                <h3 className="font-display-lg text-headline-lg text-on-surface mt-1 group-hover:text-primary transition-colors">
                  {kanbanTasks.length} <span className="font-title-md text-title-md text-outline">tareas</span>
                </h3>
              </div>
              <div className="w-10 h-10 rounded-lg bg-tertiary-container text-on-tertiary-container flex items-center justify-center shadow-inner">
                <span className="material-symbols-outlined text-[20px]">task_alt</span>
              </div>
            </div>
            <div className="mt-space-md space-y-space-xs">
              <div className="flex justify-between items-center font-code-sm text-code-sm">
                <span className="text-tertiary font-semibold flex items-center gap-0.5">
                  <span className="material-symbols-outlined text-[14px]">trending_up</span>+12% esta semana
                </span>
                <span className="text-on-surface-variant">78% completado</span>
              </div>
              <div className="w-full h-1.5 bg-surface-container-lowest rounded-full overflow-hidden shadow-inner">
                <div className="h-full bg-tertiary rounded-full" style={{ width: '78%' }}></div>
              </div>
            </div>
          </div>

          {/* Card 2: Whiteboard Nodes (Hidden in Modo Enfoque) */}
          {dashboardViewMode === 'full' && (
          <div 
            onClick={() => onNavigate('pizarron')}
            className="p-space-lg bg-surface-container rounded-xl shadow-md flex flex-col justify-between hover:bg-surface-container-high transition-all cursor-pointer border border-outline-variant/10 hover:border-secondary/40 group"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="font-label-sm text-label-sm uppercase tracking-wider text-outline">Nodos de Pizarrón</p>
                <h3 className="font-display-lg text-headline-lg text-on-surface mt-1 group-hover:text-secondary transition-colors">
                  142 <span className="font-title-md text-title-md text-outline">vivos</span>
                </h3>
              </div>
              <div className="w-10 h-10 rounded-lg bg-secondary-container text-on-secondary-container flex items-center justify-center shadow-inner">
                <span className="material-symbols-outlined text-[20px]">hub</span>
              </div>
            </div>
            <div className="mt-space-md space-y-space-xs">
              <div className="flex justify-between items-center font-code-sm text-code-sm">
                <span className="text-secondary font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>CRDT Multi-región
                </span>
                <span className="text-on-surface-variant">42 cambios/min</span>
              </div>
              <div className="w-full h-1.5 bg-surface-container-lowest rounded-full overflow-hidden shadow-inner">
                <div className="h-full bg-secondary-container rounded-full" style={{ width: '64%' }}></div>
              </div>
            </div>
          </div>
          )}

          {/* Card 3: Calendar */}
          <div 
            onClick={() => onNavigate('agenda')}
            className="p-space-lg bg-surface-container rounded-xl shadow-md flex flex-col justify-between hover:bg-surface-container-high transition-all cursor-pointer border border-outline-variant/10 hover:border-primary/40 group"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="font-label-sm text-label-sm uppercase tracking-wider text-outline">Google Calendar</p>
                <h3 className="font-display-lg text-headline-lg text-on-surface mt-1 group-hover:text-primary transition-colors">
                  {calendarEvents.length} <span className="font-title-md text-title-md text-outline">eventos</span>
                </h3>
              </div>
              <div className="w-10 h-10 rounded-lg bg-surface-container-highest text-primary flex items-center justify-center shadow-inner">
                <span className="material-symbols-outlined text-[20px]">event_available</span>
              </div>
            </div>
            <div className="mt-space-md space-y-space-xs">
              <div className="flex justify-between items-center font-code-sm text-code-sm">
                <span className="text-primary font-semibold flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px]">alarm</span>Próxima en 25 min
                </span>
                <span className="text-outline">Sprint Sync</span>
              </div>
              <div className="w-full h-1.5 bg-surface-container-lowest rounded-full overflow-hidden shadow-inner">
                <div className="h-full bg-primary-container rounded-full" style={{ width: '45%' }}></div>
              </div>
            </div>
          </div>

          {/* Card 4: AI Architecture (Hidden in Modo Enfoque) */}
          {dashboardViewMode === 'full' && (
          <div 
            onClick={() => onNavigate('asistente-ia')}
            className="p-space-lg bg-surface-container rounded-xl shadow-md flex flex-col justify-between hover:bg-surface-container-high transition-all cursor-pointer border border-outline-variant/10 hover:border-tertiary/40 group"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="font-label-sm text-label-sm uppercase tracking-wider text-outline">Salud Arquitectura IA</p>
                <h3 className="font-display-lg text-headline-lg text-tertiary mt-1">99.8%</h3>
              </div>
              <div className="w-10 h-10 rounded-lg bg-surface-container-highest text-tertiary flex items-center justify-center shadow-inner">
                <span className="material-symbols-outlined text-[20px]">smart_toy</span>
              </div>
            </div>
            <div className="mt-space-md space-y-space-xs">
              <div className="flex justify-between items-center font-code-sm text-code-sm">
                <span className="text-on-surface font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-tertiary"></span>4 agentes en línea
                </span>
                <span className="text-outline">0 fallas</span>
              </div>
              <div className="w-full h-1.5 bg-surface-container-lowest rounded-full overflow-hidden shadow-inner">
                <div className="h-full bg-tertiary rounded-full" style={{ width: '99%' }}></div>
              </div>
            </div>
          </div>
          )}
        </div>

        {/* WIDGET: Próximos Recordatorios (< 24h) */}
        <div className="w-full bg-surface-container rounded-xl p-space-lg shadow-lg border border-outline-variant/15 flex flex-col gap-space-md">
          <div className="flex items-center justify-between pb-2 border-b border-outline-variant/15">
            <div className="flex items-center gap-space-sm">
              <div className="w-8 h-8 rounded-lg bg-error-container text-error flex items-center justify-center shadow-inner">
                <span className="material-symbols-outlined text-[18px]">alarm_on</span>
              </div>
              <div>
                <h2 className="font-headline-md text-title-md text-on-surface font-semibold">
                  Próximos Recordatorios (Vencimiento &lt; 24h)
                </h2>
                <p className="font-label-sm text-label-sm text-outline">
                  Tareas críticas y entregas próximas con vencimiento menor a 24 horas
                </p>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-error-container/60 text-error font-code-sm text-code-sm font-bold flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-error animate-ping"></span>
              {(() => {
                const urgentReminders = kanbanTasks.filter((t) => {
                  if (!t.dueDate) return t.priority === 'Urgente' && t.column !== 'done';
                  const d = t.dueDate.toLowerCase();
                  return d.includes('hoy') || d.includes('mañana') || d.includes('24h') || d === 'hoy' || d === 'mañana' || t.priority === 'Urgente';
                });
                return urgentReminders.length > 0 ? urgentReminders.length : Math.min(kanbanTasks.filter(t => t.column !== 'done').length, 3);
              })()} Recordatorios Activos
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            {(() => {
              const urgentReminders = kanbanTasks.filter((t) => {
                if (!t.dueDate) return t.priority === 'Urgente' && t.column !== 'done';
                const d = t.dueDate.toLowerCase();
                return d.includes('hoy') || d.includes('mañana') || d.includes('24h') || d === 'hoy' || d === 'mañana' || t.priority === 'Urgente';
              });
              const remindersList = urgentReminders.length > 0 ? urgentReminders : kanbanTasks.filter(t => t.column !== 'done').slice(0, 3);

              if (remindersList.length === 0) {
                return <div className="col-span-full py-8 text-center text-outline text-xs">No hay recordatorios pendientes en menos de 24 horas.</div>;
              }

              return remindersList.map((task) => (
                <div
                  key={task.id}
                  onClick={() => onNavigate('kanban')}
                  className="p-3.5 bg-surface-container-low rounded-xl border border-outline-variant/20 hover:border-primary/50 transition-all flex flex-col justify-between gap-3 cursor-pointer group shadow-sm hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-code-sm text-code-sm font-bold text-primary">{task.code}</span>
                    <span className="px-2 py-0.5 rounded bg-error-container/30 text-error font-label-sm text-[11px] font-semibold flex items-center gap-1">
                      <span className="material-symbols-outlined text-[12px]">schedule</span>
                      {task.dueDate || 'Vence Pronto'}
                    </span>
                  </div>

                  <h4 className="font-title-md text-sm font-semibold text-on-surface group-hover:text-primary transition-colors line-clamp-2">
                    {task.title}
                  </h4>

                  <div className="flex items-center justify-between pt-2 border-t border-outline-variant/10 text-xs text-outline">
                    <span className="flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">person</span>
                      {task.assignee.name}
                    </span>
                    <span className="text-primary font-medium group-hover:underline">Ver en Kanban →</span>
                  </div>
                </div>
              ));
            })()}
          </div>
        </div>

        {/* Weekly Completed Tasks Bar Chart Section using Recharts */}
        <div className="w-full bg-surface-container rounded-xl p-space-lg shadow-lg border border-outline-variant/15 flex flex-col gap-space-md">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-space-sm">
              <div className="w-10 h-10 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shadow-inner">
                <span className="material-symbols-outlined text-[22px]">bar_chart</span>
              </div>
              <div>
                <h2 className="font-headline-md text-title-md text-on-surface font-semibold">
                  Métricas de Productividad: Tareas Completadas por Semana
                </h2>
                <p className="font-label-sm text-label-sm text-outline">
                  Basado en el progreso real del Tablero Kanban ({kanbanTasks.length} tareas sincronizadas)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-lg bg-surface-container-high text-primary font-code-sm text-code-sm font-semibold border border-primary/30">
                ✓ {kanbanTasks.filter(t => t.column === 'done').length} Tareas Listas en Sprint
              </span>
            </div>
          </div>

          <div className="w-full h-72 pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[
                  { semana: 'Semana 1', completadas: Math.max(2, Math.floor(kanbanTasks.length * 0.15)), enProceso: Math.max(1, Math.floor(kanbanTasks.length * 0.1)), asignadas: Math.floor(kanbanTasks.length * 0.25) },
                  { semana: 'Semana 2', completadas: Math.max(4, Math.floor(kanbanTasks.length * 0.25)), enProceso: Math.max(2, Math.floor(kanbanTasks.length * 0.15)), asignadas: Math.floor(kanbanTasks.length * 0.3) },
                  { semana: 'Semana 3', completadas: Math.max(3, Math.floor(kanbanTasks.length * 0.3)), enProceso: Math.max(3, Math.floor(kanbanTasks.length * 0.2)), asignadas: Math.floor(kanbanTasks.length * 0.35) },
                  { semana: 'Semana 4 (Actual)', completadas: Math.max(kanbanTasks.filter(t => t.column === 'done').length, 3), enProceso: Math.max(kanbanTasks.filter(t => t.column === 'in_progress').length, 2), asignadas: kanbanTasks.length },
                ]}
                margin={{ top: 10, right: 20, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" />
                <XAxis dataKey="semana" stroke="#94a3b8" fontSize={12} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#131929', borderColor: 'rgba(255,255,255,0.15)', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                />
                <Bar dataKey="completadas" fill="#4edea3" radius={[8, 8, 0, 0]} name="Tareas Completadas" />
                <Bar dataKey="enProceso" fill="#38bdf8" radius={[8, 8, 0, 0]} name="Tareas en Proceso" />
                <Bar dataKey="asignadas" fill="#c084fc" radius={[8, 8, 0, 0]} name="Tareas Asignadas" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Kanban Distribution Pie Chart */}
        <div className="w-full bg-surface-container rounded-xl p-space-lg shadow-lg border border-outline-variant/15 flex flex-col gap-space-md">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-space-sm">
              <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shadow-inner">
                <span className="material-symbols-outlined text-[22px]">pie_chart</span>
              </div>
              <div>
                <h2 className="font-headline-md text-title-md text-on-surface font-semibold">
                  Distribución Actual del Tablero Kanban
                </h2>
                <p className="font-label-sm text-label-sm text-outline">
                  Porcentaje de tareas por columna (Pendientes, En Progreso, Revisión, Hecho)
                </p>
              </div>
            </div>
          </div>

          <div className="w-full h-72 pt-4 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={[
                    { name: 'Pendientes', value: kanbanTasks.filter(t => t.column === 'todo').length, color: '#94a3b8' },
                    { name: 'En Proceso', value: kanbanTasks.filter(t => t.column === 'in_progress').length, color: '#38bdf8' },
                    { name: 'En Revisión', value: kanbanTasks.filter(t => t.column === 'review').length, color: '#c084fc' },
                    { name: 'Completado', value: kanbanTasks.filter(t => t.column === 'done').length, color: '#4edea3' },
                  ]}
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={105}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, percent }: { name?: string; percent?: number }) => `${name || ''}: ${((percent || 0) * 100).toFixed(0)}%`}
                >
                  {[
                    { name: 'Pendientes', color: '#94a3b8' },
                    { name: 'En Proceso', color: '#38bdf8' },
                    { name: 'En Revisión', color: '#c084fc' },
                    { name: 'Completado', color: '#4edea3' },
                  ].map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#131929', borderColor: 'rgba(255,255,255,0.15)', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                />
                <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '12px', color: '#94a3b8' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* WIDGET: Workspace Activity Feed */}
        <div className="w-full bg-surface-container rounded-xl p-space-lg shadow-lg border border-outline-variant/15 flex flex-col gap-space-md">
          <div className="flex items-center justify-between pb-2 border-b border-outline-variant/15">
            <div className="flex items-center gap-space-sm">
              <div className="w-8 h-8 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shadow-inner">
                <span className="material-symbols-outlined text-[18px]">bolt</span>
              </div>
              <div>
                <h2 className="font-headline-md text-title-md text-on-surface font-semibold">
                  Actividad Reciente del Equipo (Activity Feed)
                </h2>
                <p className="font-label-sm text-label-sm text-outline">
                  Sincronización en tiempo real del workspace multiusuario
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {onSimulateRemoteWSEvent && (
                <button
                  type="button"
                  onClick={onSimulateRemoteWSEvent}
                  className="px-2.5 py-1 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-primary font-code-sm text-[11px] font-semibold border border-primary/30 flex items-center gap-1 transition-colors"
                >
                  <span className="material-symbols-outlined text-[14px]">sync</span>
                  Simular Evento WS
                </button>
              )}
              <span className="px-2 py-0.5 rounded-full bg-tertiary-container text-on-tertiary-container font-code-sm text-code-sm font-semibold flex items-center gap-1">
                <span className={`w-1.5 h-1.5 rounded-full ${wsStatus === 'OPEN' ? 'bg-tertiary animate-pulse' : 'bg-amber-400'}`}></span>
                WS Live ({connectedPeersCount})
              </span>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            {[
              ...wsFeedEvents.slice(0, 5).map((ev) => {
                const colLabelMap: Record<KanbanTask['column'], string> = {
                  todo: 'Por Hacer',
                  in_progress: 'En Proceso',
                  review: 'En Review',
                  done: 'Completado',
                };
                let action = 'actualizó';
                let detail = ev.payload.taskTitle || '';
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
                  badgeColor: 'bg-tertiary/20 text-tertiary',
                };
              }),
              {
                user: 'Juan Martínez',
                avatar: 'J',
                color: '#3B82F6',
                action: 'movió la tarea',
                target: kanbanTasks[0]?.code || 'NEX-501',
                detail: kanbanTasks[0]?.title || 'Autenticación OAuth 2.1 con PKCE',
                time: 'Hace 4 minutos',
                icon: 'task_alt',
                badgeColor: 'bg-primary/20 text-primary',
              },
              {
                user: 'María Gómez',
                avatar: 'M',
                color: '#EC4899',
                action: 'añadió ilustraciones y diseño a',
                target: 'Estados Vacíos UI',
                detail: 'Actualización en modo oscuro para Pizarrón y Kanban',
                time: 'Hace 18 minutos',
                icon: 'palette',
                badgeColor: 'bg-pink-500/20 text-pink-300',
              },
              {
                user: 'Carlos Ramos',
                avatar: 'C',
                color: '#8B5CF6',
                action: 'resolvió conflictos CRDT en',
                target: 'Topología WebRTC',
                detail: 'Sincronización de 10,000 mutaciones concurrentes',
                time: 'Hace 35 minutos',
                icon: 'hub',
                badgeColor: 'bg-purple-500/20 text-purple-300',
              },
              {
                user: 'Sarah Chen',
                avatar: 'S',
                color: '#10B981',
                action: 'sincronizó eventos con',
                target: 'Google Calendar v3',
                detail: calendarEvents[0]?.title || 'Daily Standup de Sprint 42',
                time: 'Hace 1 hora',
                icon: 'calendar_month',
                badgeColor: 'bg-emerald-500/20 text-emerald-300',
              },
            ].map((activity, idx) => (
              <div 
                key={idx}
                className="p-3 bg-surface-container-low rounded-xl border border-outline-variant/15 flex items-center justify-between gap-4 hover:bg-surface-container-high transition-colors group"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <div 
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-xs shadow-sm shrink-0"
                    style={{ backgroundColor: activity.color }}
                  >
                    {activity.avatar}
                  </div>
                  <div className="flex flex-col overflow-hidden">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-on-surface text-xs">{activity.user}</span>
                      <span className="text-outline text-xs">{activity.action}</span>
                      <span className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold ${activity.badgeColor}`}>
                        {activity.target}
                      </span>
                    </div>
                    <span className="text-outline text-[11px] truncate mt-0.5">{activity.detail}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] text-outline font-mono">{activity.time}</span>
                  <div className="w-7 h-7 rounded-lg bg-surface-container-highest flex items-center justify-center text-outline group-hover:text-primary transition-colors">
                    <span className="material-symbols-outlined text-[16px]">{activity.icon}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>


        {/* Interactive Whiteboard Canvas Preview (Hidden in Modo Enfoque) */}
        {dashboardViewMode === 'full' && (
        <div className="w-full bg-surface-container rounded-xl p-space-lg flex flex-col justify-between shadow-lg relative overflow-hidden group border border-outline-variant/15">
          <div className="flex items-center justify-between pb-space-md z-10 flex-wrap gap-2">
            <div className="flex items-center gap-space-sm">
              <div className="w-8 h-8 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shadow-inner">
                <span className="material-symbols-outlined text-[18px]">gesture</span>
              </div>
              <div>
                <h2 className="font-headline-md text-title-md text-on-surface font-semibold">
                  Actividad Reciente del Pizarrón
                </h2>
                <p className="font-label-sm text-label-sm text-outline">
                  Mapa de Topología de Microservicios v3 & Sesión Brainstorming
                </p>
              </div>
            </div>
            <div className="flex items-center gap-space-xs">
              <span className="px-space-xs py-0.5 rounded-full bg-surface-container-highest text-primary font-code-sm text-code-sm">
                Zoom: 85%
              </span>
              <button
                className="px-space-md py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-label-md text-label-md flex items-center gap-1 transition-colors border border-outline-variant/20 hover:border-primary/50"
                type="button"
                onClick={() => onNavigate('pizarron')}
              >
                <span>Abrir en Pizarrón Completo</span>
                <span className="material-symbols-outlined text-[16px]">open_in_new</span>
              </button>
            </div>
          </div>

          {/* Simulated Spatial Canvas Viewport */}
          <div 
            onClick={() => onNavigate('pizarron')}
            className="relative w-full h-80 bg-surface-container-lowest rounded-xl overflow-x-auto overflow-y-hidden shadow-inner select-none border border-outline-variant/15 cursor-pointer"
          >
            <div className="relative min-w-[680px] h-full p-space-md">
            {/* Ambient Canvas Grid Dot SVG */}
            <svg className="absolute inset-0 w-full h-full opacity-20 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern height="24" id="grid-dots-dash" patternUnits="userSpaceOnUse" width="24">
                  <circle cx="2" cy="2" fill="#908fa0" r="1.5"></circle>
                </pattern>
              </defs>
              <rect fill="url(#grid-dots-dash)" height="100%" width="100%"></rect>
            </svg>

            {/* SVG Connector Curves */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              <path
                className="opacity-80"
                d="M 140 85 C 220 85, 230 160, 310 160"
                fill="none"
                stroke="#8083ff"
                strokeDasharray="6,4"
                strokeWidth="2"
              ></path>
              <path
                className="opacity-90"
                d="M 390 160 C 470 160, 480 90, 560 90"
                fill="none"
                stroke="#4edea3"
                strokeWidth="2"
              ></path>
              <path
                className="opacity-50"
                d="M 390 190 C 460 210, 480 230, 550 230"
                fill="none"
                stroke="#908fa0"
                strokeDasharray="4,4"
                strokeWidth="1.5"
              ></path>
            </svg>

            {/* Interactive Node 1: Gateway Ingress */}
            <div className="absolute top-12 left-6 w-36 bg-surface-container-high p-space-sm rounded-lg shadow-md hover:bg-surface-container-highest transition-all transform hover:-translate-y-0.5 border border-primary/20">
              <div className="flex items-center justify-between mb-1">
                <span className="font-code-sm text-code-sm text-primary font-bold">API GATEWAY</span>
                <span className="w-2 h-2 rounded-full bg-tertiary"></span>
              </div>
              <p className="font-label-sm text-label-sm text-on-surface truncate">Kong Ingress / Edge</p>
              <div className="flex justify-between items-center mt-2 text-outline font-code-sm text-code-sm">
                <span>Port: 443</span>
                <span className="text-tertiary">99.9%</span>
              </div>
            </div>

            {/* Interactive Node 2: Auth Service (Center Node with Glow) */}
            <div className="absolute top-28 left-72 w-44 bg-surface-container-highest p-space-sm rounded-lg shadow-[0_0_20px_rgba(128,131,255,0.25)] transition-all border border-primary/40">
              <div className="flex items-center justify-between mb-1">
                <span className="font-code-sm text-code-sm text-on-surface font-semibold flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px] text-primary">security</span>
                  Auth Engine v2
                </span>
                <span className="px-1 py-0.5 rounded bg-primary-container text-on-primary-container font-code-sm text-code-sm font-bold">
                  CRDT
                </span>
              </div>
              <p className="font-label-sm text-label-sm text-on-surface-variant text-[11px]">OAuth2 / JWT Token Forge</p>
              <div className="flex items-center gap-1 mt-2 text-outline font-code-sm text-code-sm">
                <span className="material-symbols-outlined text-[12px] text-tertiary">sync</span>
                <span>Cluster de 3 réplicas</span>
              </div>
            </div>

            {/* Sticky Note Node: Juan */}
            <div className="absolute top-8 right-12 w-44 bg-surface-container-high p-space-sm rounded-lg shadow-lg rotate-1 hover:rotate-0 transition-transform border border-outline-variant/30">
              <div className="flex items-center gap-1.5 mb-1.5">
                <div className="w-4 h-4 rounded-full bg-[#3B82F6] text-white flex items-center justify-center font-code-sm text-code-sm font-bold">
                  J
                </div>
                <span className="font-label-sm text-label-sm font-semibold text-on-surface">Juan Pérez</span>
                <span className="font-code-sm text-code-sm text-outline ml-auto">hace 8m</span>
              </div>
              <p className="font-label-sm text-label-sm text-on-surface-variant bg-surface-container-lowest/60 p-1.5 rounded">
                "Validar latencia con base de datos Redis antes del pase a Stage."
              </p>
            </div>

            {/* Sticky Note Node: María */}
            <div className="absolute bottom-6 right-16 w-48 bg-surface-container-high p-space-sm rounded-lg shadow-lg -rotate-1 hover:rotate-0 transition-transform border border-outline-variant/30">
              <div className="flex items-center gap-1.5 mb-1.5">
                <div className="w-4 h-4 rounded-full bg-[#EC4899] text-white flex items-center justify-center font-code-sm text-code-sm font-bold">
                  M
                </div>
                <span className="font-label-sm text-label-sm font-semibold text-on-surface">María Gomez</span>
                <span className="font-code-sm text-code-sm text-outline ml-auto">hace 14m</span>
              </div>
              <p className="font-label-sm text-label-sm text-on-surface-variant bg-surface-container-lowest/60 p-1.5 rounded">
                "Mockups listos para el endpoint de facturación recurrente."
              </p>
            </div>

            {/* Multiplayer Live Cursor Juan */}
            <div className="absolute top-24 left-56 pointer-events-none flex items-start gap-1">
              <svg className="w-4 h-4 text-[#3B82F6] filter drop-shadow" fill="currentColor" viewBox="0 0 24 24">
                <path d="M3 2l18 8-9 2-2 9-7-19z"></path>
              </svg>
              <span className="bg-[#3B82F6] text-white font-code-sm text-code-sm px-1.5 py-0.5 rounded shadow font-semibold">
                Juan P.
              </span>
            </div>

            {/* Multiplayer Live Cursor María */}
            <div className="absolute bottom-16 right-64 pointer-events-none flex items-start gap-1">
              <svg className="w-4 h-4 text-[#EC4899] filter drop-shadow" fill="currentColor" viewBox="0 0 24 24">
                <path d="M3 2l18 8-9 2-2 9-7-19z"></path>
              </svg>
              <span className="bg-[#EC4899] text-white font-code-sm text-code-sm px-1.5 py-0.5 rounded shadow font-semibold">
                María G.
              </span>
            </div>

            {/* Interactive Minimap Overlay */}
            <div className="absolute bottom-3 left-3 bg-surface-container-low/90 backdrop-blur-md px-space-sm py-1 rounded-lg flex items-center gap-space-sm shadow-md border border-outline-variant/20">
              <span className="material-symbols-outlined text-outline text-[16px]">map</span>
              <span className="font-code-sm text-code-sm text-outline">X: 1,420 | Y: -280</span>
            </div>
            </div>
          </div>

          {/* Collaborative Canvas Footer Toolbar */}
          <div className="flex items-center justify-between pt-space-md flex-wrap gap-2">
            <div className="flex items-center gap-space-sm">
              <span className="font-label-sm text-label-sm text-outline">Editores activos:</span>
              <div className="flex -space-x-1.5">
                <div className="w-6 h-6 rounded-full bg-[#3B82F6] text-white flex items-center justify-center font-code-sm text-code-sm font-bold shadow-sm" title="Juan">
                  J
                </div>
                <div className="w-6 h-6 rounded-full bg-[#EC4899] text-white flex items-center justify-center font-code-sm text-code-sm font-bold shadow-sm" title="María">
                  M
                </div>
                <div className="w-6 h-6 rounded-full bg-[#8B5CF6] text-white flex items-center justify-center font-code-sm text-code-sm font-bold shadow-sm" title="Carlos">
                  C
                </div>
              </div>
            </div>
            <span className="font-code-sm text-code-sm text-outline">
              Autoguardado continuo • Rama 'main-arch'
            </span>
          </div>
        </div>
        )}

        {/* Bottom Bento Row: Kanban Sprint Snapshot & Google Calendar Schedule */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg">
          {/* WIDGET 2: Kanban Sprint Snapshot (7 cols) */}
          <div className="lg:col-span-7 bg-surface-container rounded-xl p-space-lg shadow-lg flex flex-col justify-between border border-outline-variant/15">
            <div className="flex items-center justify-between pb-space-md">
              <div className="flex items-center gap-space-sm">
                <div className="w-8 h-8 rounded-lg bg-surface-container-highest text-secondary flex items-center justify-center shadow-inner">
                  <span className="material-symbols-outlined text-[18px]">view_week</span>
                </div>
                <div>
                  <h2 className="font-headline-md text-title-md text-on-surface font-semibold">Resumen Kanban: Sprint Actual</h2>
                  <p className="font-label-sm text-label-sm text-outline">Sprint 18 • {kanbanTasks.length} Tareas Totales</p>
                </div>
              </div>
              <button
                className="px-space-md py-1 rounded-lg text-primary hover:bg-surface-container-high font-label-md text-label-md flex items-center gap-1 transition-colors"
                type="button"
                onClick={() => onNavigate('kanban')}
              >
                <span>Ver Tablero Completo</span>
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </button>
            </div>

            {/* 4 Condensed Kanban Columns (Live Synced) */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-space-sm pt-space-xs">
              {(
                [
                  { id: 'todo', label: 'Por Hacer', headerClass: 'text-outline', badgeClass: 'bg-surface-container-highest text-on-surface', hoverBorder: 'hover:border-outline/30' },
                  { id: 'in_progress', label: 'En Proceso', headerClass: 'text-primary', badgeClass: 'bg-primary-container text-on-primary-container font-bold', hoverBorder: 'hover:border-primary/40' },
                  { id: 'review', label: 'En Review', headerClass: 'text-secondary', badgeClass: 'bg-secondary-container text-on-secondary-container font-bold', hoverBorder: 'hover:border-secondary/40' },
                  { id: 'done', label: 'Listo', headerClass: 'text-tertiary', badgeClass: 'bg-tertiary-container text-on-tertiary-container font-bold', hoverBorder: 'hover:border-tertiary/40' },
                ] as const
              ).map((col) => {
                const colTasks = kanbanTasks.filter((t) => t.column === col.id);
                return (
                  <div
                    key={col.id}
                    onClick={() => onNavigate('kanban')}
                    className={`bg-surface-container-low p-space-sm rounded-lg flex flex-col justify-start space-y-space-sm cursor-pointer hover:border ${col.hoverBorder} transition-all`}
                  >
                    <div className="flex items-center justify-between pb-1">
                      <span className={`font-label-sm text-label-sm font-semibold uppercase tracking-wider ${col.headerClass}`}>
                        {col.label}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded-full font-code-sm text-code-sm ${col.badgeClass}`}>
                        {colTasks.length}
                      </span>
                    </div>
                    <div className="space-y-space-xs">
                      {colTasks.length === 0 ? (
                        <div className="p-2 rounded bg-surface-container/50 text-[11px] text-outline text-center">
                          Sin tareas
                        </div>
                      ) : (
                        colTasks.slice(0, 2).map((task) => (
                          <div
                            key={task.id}
                            className="p-space-xs bg-surface-container rounded shadow-sm hover:bg-surface-container-high transition-colors"
                          >
                            <span className="font-code-sm text-code-sm text-primary font-bold">
                              {task.code}
                            </span>
                            <p className="font-label-sm text-label-sm text-on-surface line-clamp-2 mt-0.5 font-medium">
                              {task.title}
                            </p>
                            <div className="flex items-center justify-between mt-2 pt-1">
                              <span
                                className={`font-code-sm text-code-sm font-semibold ${
                                  task.priority === 'Urgente' || task.priority === 'Alta'
                                    ? 'text-error'
                                    : 'text-secondary'
                                }`}
                              >
                                {task.priority}
                              </span>
                              <div
                                className="w-5 h-5 rounded-full text-white flex items-center justify-center font-code-sm text-[10px] font-bold"
                                style={{ backgroundColor: task.assignee.avatarColor }}
                                title={task.assignee.name}
                              >
                                {task.assignee.avatarLetter}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                      {colTasks.length > 2 && (
                        <div className="p-1 rounded bg-surface-container/50 text-[10px] font-mono text-outline text-center">
                          +{colTasks.length - 2} más
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* WIDGET 3: Upcoming Milestones & Google Calendar Agenda (5 cols) */}
          <div className="lg:col-span-5 bg-surface-container rounded-xl p-space-lg shadow-lg flex flex-col justify-between border border-outline-variant/15">
            <div>
              <div className="flex items-center justify-between pb-space-md">
                <div className="flex items-center gap-space-sm">
                  <div className="w-8 h-8 rounded-lg bg-surface-container-highest text-primary flex items-center justify-center shadow-inner">
                    <span className="material-symbols-outlined text-[18px]">calendar_month</span>
                  </div>
                  <div>
                    <h2 className="font-headline-md text-title-md text-on-surface font-semibold">Próximos Hitos & Agenda</h2>
                    <p className="font-label-sm text-label-sm text-outline">Sincronizado con Google Workspace</p>
                  </div>
                </div>
                <span className="px-space-xs py-0.5 rounded-full bg-surface-container-highest text-outline font-code-sm text-code-sm">
                  Hoy, 24 Oct
                </span>
              </div>

              <div className="space-y-space-sm pt-space-xs">
                {/* Calendar Event 1 (Soonest) */}
                <div className="p-space-md bg-surface-container-high rounded-lg shadow-sm flex items-start justify-between hover:bg-surface-container-highest transition-colors border border-outline-variant/15">
                  <div className="space-y-1">
                    <div className="flex items-center gap-space-xs">
                      <span className="px-space-xs py-0.5 rounded bg-primary-container text-on-primary-container font-label-sm text-label-sm font-semibold flex items-center gap-1">
                        <span className="material-symbols-outlined text-[12px]">videocam</span>Google Meet
                      </span>
                      <span className="font-code-sm text-code-sm text-tertiary font-bold">En 25 min</span>
                    </div>
                    <h4 className="font-title-md text-title-md text-on-surface font-semibold">
                      Sprint Planning & Priorización V2.5
                    </h4>
                    <p className="font-label-sm text-label-sm text-outline flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">schedule</span>
                      11:00 AM - 12:00 PM • Equipo Core (6 personas)
                    </p>
                  </div>
                  <button
                    className="px-space-sm py-1.5 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold hover:bg-primary-fixed hover:text-on-primary-fixed transition-colors shadow-sm shrink-0 active:scale-95"
                    type="button"
                    onClick={() => onNavigate('agenda')}
                  >
                    Entrar
                  </button>
                </div>

                {/* Calendar Event 2 */}
                <div 
                  onClick={() => onNavigate('agenda')}
                  className="p-space-md bg-surface-container-high rounded-lg shadow-sm flex items-start justify-between hover:bg-surface-container-highest transition-colors border border-outline-variant/15 cursor-pointer"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-space-xs">
                      <span className="px-space-xs py-0.5 rounded bg-surface-container-highest text-secondary font-label-sm text-label-sm font-semibold">
                        Hito de Proyecto
                      </span>
                    </div>
                    <h4 className="font-title-md text-title-md text-on-surface font-semibold">
                      Demo con Cliente: Entrega MVP
                    </h4>
                    <p className="font-label-sm text-label-sm text-outline flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">schedule</span>
                      3:30 PM - 4:15 PM • Sala Virtual Alpha
                    </p>
                  </div>
                  <span className="material-symbols-outlined text-outline text-[18px]">more_vert</span>
                </div>

                {/* Calendar Event 3 */}
                <div 
                  onClick={() => onNavigate('agenda')}
                  className="p-space-md bg-surface-container-high rounded-lg shadow-sm flex items-start justify-between opacity-80 hover:opacity-100 transition-opacity border border-outline-variant/15 cursor-pointer"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-space-xs">
                      <span className="px-space-xs py-0.5 rounded bg-surface-container-highest text-outline font-label-sm text-label-sm">
                        Revisión Asíncrona
                      </span>
                    </div>
                    <h4 className="font-title-md text-title-md text-on-surface font-semibold">
                      Retro de Sprint & Métricas Q4
                    </h4>
                    <p className="font-label-sm text-label-sm text-outline flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">schedule</span>
                      5:30 PM - 6:00 PM • Pizarrón Cowork
                    </p>
                  </div>
                  <span className="material-symbols-outlined text-outline text-[18px]">more_vert</span>
                </div>
              </div>
            </div>

            <div className="pt-space-md flex items-center justify-between text-outline font-code-sm text-code-sm">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-tertiary"></span>Google Calendar sincronizado
              </span>
              <button
                className="text-primary hover:underline font-label-md text-label-md font-medium"
                type="button"
                onClick={() => onNavigate('agenda')}
              >
                Agendar reunión  +
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Crear Elemento */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-surface-container-lowest/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-surface-container-low rounded-xl p-space-lg shadow-2xl border border-outline-variant/30 flex flex-col gap-space-md animate-fade-in">
            <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center font-bold">
                  +
                </span>
                <h3 className="font-headline-md text-title-md text-on-surface font-semibold">Crear Nuevo Elemento</h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-outline hover:text-on-surface p-1 rounded"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-space-md">
              <div className="space-y-1">
                <label className="font-label-sm text-label-sm uppercase text-outline">Tipo de Elemento</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewItemType('task')}
                    className={`py-2 px-3 rounded-lg text-label-md font-label-md flex flex-col items-center gap-1 border transition-all ${
                      newItemType === 'task'
                        ? 'bg-primary-container text-on-primary-container border-primary font-bold'
                        : 'bg-surface-container-high text-outline border-outline-variant/20'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">view_kanban</span>
                    Tarea Kanban
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewItemType('event')}
                    className={`py-2 px-3 rounded-lg text-label-md font-label-md flex flex-col items-center gap-1 border transition-all ${
                      newItemType === 'event'
                        ? 'bg-primary-container text-on-primary-container border-primary font-bold'
                        : 'bg-surface-container-high text-outline border-outline-variant/20'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">calendar_today</span>
                    Evento Agenda
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewItemType('node')}
                    className={`py-2 px-3 rounded-lg text-label-md font-label-md flex flex-col items-center gap-1 border transition-all ${
                      newItemType === 'node'
                        ? 'bg-primary-container text-on-primary-container border-primary font-bold'
                        : 'bg-surface-container-high text-outline border-outline-variant/20'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">hub</span>
                    Nodo Pizarrón
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-label-sm text-label-sm uppercase text-outline">Título o Descripción</label>
                <input
                  type="text"
                  required
                  placeholder="ej. Definición de contratos API v2"
                  value={newItemTitle}
                  onChange={(e) => setNewItemTitle(e.target.value)}
                  className="w-full bg-surface-container-lowest text-on-surface px-space-md py-2 rounded-lg border border-outline-variant/30 focus:border-primary outline-none font-body-md text-body-md"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-space-md py-2 rounded-lg bg-surface-container-high text-on-surface hover:bg-surface-container-highest font-label-md text-label-md"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-space-md py-2 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold hover:bg-primary-fixed hover:text-on-primary-fixed shadow-md"
                >
                  Guardar y Crear
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating AI Command Bar & Glassmorphism Assistant */}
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
