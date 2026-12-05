import React, { useState, useEffect } from 'react';
import { ScreenId, Workspace, TeamMember, KanbanTask, UserProfile } from '../types';
import { getPresenceMeta, inferMemberPresenceStatus } from '../utils/presence';
import { TaskWSEvent, TaskWSConnectionState } from '../services/taskWebSocketService';

export interface AdvancedFiltersState {
  kanbanTag: string;
  kanbanPriority: string;
  kanbanAssignee: string;
  agendaDay: number | null;
}

interface HeaderProps {
  onNavigate: (screen: ScreenId) => void;
  searchTerm?: string;
  onSearchChange?: (val: string) => void;
  currentWorkspace?: Workspace;
  advancedFilters?: AdvancedFiltersState;
  onAdvancedFiltersChange?: (filters: AdvancedFiltersState) => void;
  teamMembers?: TeamMember[];
  kanbanTasks?: KanbanTask[];
  wsStatus?: TaskWSConnectionState;
  connectedPeersCount?: number;
  wsFeedEvents?: TaskWSEvent[];
  isSidebarCollapsed?: boolean;
  onOpenMobileMenu?: () => void;
  currentUser?: UserProfile;
}

export const Header: React.FC<HeaderProps> = ({
  onNavigate,
  searchTerm = '',
  onSearchChange,
  currentWorkspace,
  advancedFilters = { kanbanTag: 'Todos', kanbanPriority: 'Todas', kanbanAssignee: 'Todos', agendaDay: null },
  onAdvancedFiltersChange,
  teamMembers = [],
  kanbanTasks = [],
  wsStatus = 'OPEN',
  connectedPeersCount = 1,
  wsFeedEvents = [],
  isSidebarCollapsed = false,
  onOpenMobileMenu,
  currentUser,
}) => {
  const userPresence = getPresenceMeta(currentUser?.presenceStatus);
  const isCowork = currentWorkspace ? currentWorkspace.isCowork : true;
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showNotificationsDropdown, setShowNotificationsDropdown] = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [allRead, setAllRead] = useState(false);

  useEffect(() => {
    if (wsFeedEvents.length > 0) {
      setAllRead(false);
    }
  }, [wsFeedEvents.length]);

  const colLabels: Record<KanbanTask['column'], string> = {
    todo: 'Por Hacer',
    in_progress: 'En Proceso',
    review: 'En Review',
    done: 'Completado',
  };

  // Gather team activities from live WS events, kanbanTasks, and teamMembers
  const activities: Array<{
    id: string;
    type: 'comment' | 'attachment' | 'member' | 'ws';
    title: string;
    description: string;
    time: string;
    authorName?: string;
    avatarLetter?: string;
    avatarColor?: string;
  }> = [];

  wsFeedEvents.forEach((ev) => {
    const timeLabel = new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    let title = `${ev.actorName} sincronizó ${ev.payload.taskCode || 'tarea'}`;
    let description = ev.payload.taskTitle || 'Actualización en tiempo real';

    if (ev.type === 'TASK_MOVED' && ev.payload.toColumn) {
      title = `${ev.actorName} movió ${ev.payload.taskCode || 'tarea'}`;
      description = `${ev.payload.taskTitle || ''} → ${colLabels[ev.payload.toColumn]}`;
    } else if (ev.type === 'TASK_ASSIGNEE_CHANGED' && ev.payload.assignee) {
      title = `${ev.actorName} reasignó ${ev.payload.taskCode || 'tarea'}`;
      description = `${ev.payload.taskTitle || ''} → ${ev.payload.assignee.name}`;
    } else if (ev.type === 'TASK_CREATED') {
      title = `${ev.actorName} creó ${ev.payload.taskCode || 'tarea'}`;
      description = ev.payload.taskTitle || 'Nueva tarea sincronizada';
    } else if (ev.type === 'TASK_UPDATED') {
      title = `${ev.actorName} actualizó ${ev.payload.taskCode || 'tarea'}`;
      description = ev.payload.taskTitle || 'Cambios guardados vía WS';
    }

    activities.push({
      id: ev.eventId,
      type: 'ws',
      title,
      description,
      time: timeLabel,
      authorName: ev.actorName,
      avatarLetter: ev.actorAvatarLetter,
      avatarColor: ev.actorAvatarColor,
    });
  });

  kanbanTasks.forEach((task) => {
    task.comments?.forEach((comm) => {
      activities.push({
        id: comm.id,
        type: 'comment',
        title: `${comm.authorName} comentó en ${task.code}`,
        description: comm.text,
        time: comm.time,
        authorName: comm.authorName,
        avatarLetter: comm.avatarLetter,
        avatarColor: comm.avatarColor,
      });
    });

    task.attachments?.forEach((att) => {
      activities.push({
        id: att.id,
        type: 'attachment',
        title: `Nuevo archivo en ${task.code}`,
        description: `${att.name} (${att.size})`,
        time: att.uploadedAt,
      });
    });
  });

  const unreadCount = allRead ? 0 : Math.min(activities.length, 9);

  const activeFiltersCount = 
    (advancedFilters.kanbanTag !== 'Todos' ? 1 : 0) +
    (advancedFilters.kanbanPriority !== 'Todas' ? 1 : 0) +
    (advancedFilters.kanbanAssignee !== 'Todos' ? 1 : 0) +
    (advancedFilters.agendaDay !== null ? 1 : 0);

  return (
    <header className={`fixed top-0 left-0 ${isSidebarCollapsed ? 'lg:left-16' : 'lg:left-64'} right-0 h-16 bg-[#0d121d]/90 backdrop-blur-xl z-40 flex items-center justify-between gap-2 px-3 sm:px-5 lg:px-space-lg border-b border-white/[0.08] transition-all duration-200`}>
      {/* Left: Mobile Menu Button + Workspace Title & Live indicator */}
      <div className="flex items-center gap-2 sm:gap-space-md min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden w-9 h-9 rounded-xl bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-slate-200 border border-white/[0.08] shrink-0"
            title="Abrir menú de navegación"
            aria-label="Abrir menú de navegación"
          >
            <span className="material-symbols-outlined text-[20px]">menu</span>
          </button>
        )}

        <div className="flex items-center gap-2 min-w-0">
          <span 
            onClick={() => onNavigate('dashboard')}
            className="font-title-md text-sm sm:text-title-md text-on-surface tracking-tight font-semibold cursor-pointer hover:text-primary transition-colors truncate max-w-[140px] sm:max-w-[200px] lg:max-w-none"
          >
            {currentWorkspace?.name || 'NexusBoard Core'}
          </span>
          {isCowork ? (
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-tertiary-container text-on-tertiary-container font-label-sm text-label-sm items-center gap-1 font-semibold whitespace-nowrap shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-tertiary animate-pulse"></span>
              Cowork Activo
            </span>
          ) : (
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-label-sm text-label-sm items-center gap-1 font-semibold whitespace-nowrap shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
              Solo Focus
            </span>
          )}
          <span
            className={`hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border whitespace-nowrap shrink-0 ${
              wsStatus === 'OPEN'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
            }`}
            title={`WebSocket de Tareas: ${wsStatus} • ${connectedPeersCount} clientes conectados`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${wsStatus === 'OPEN' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
            {wsStatus === 'OPEN' ? `WS Live (${connectedPeersCount})` : `WS ${wsStatus}`}
          </span>
        </div>
      </div>

      {/* Global AI Search Bar + Advanced Filters */}
      <div className="flex items-center gap-1.5 sm:gap-2 md:flex-1 md:max-w-lg md:mx-4 lg:mx-space-lg">
        <div className="hidden md:flex relative flex-1 items-center">
          <span className="material-symbols-outlined absolute left-3 text-primary text-[18px]">
            auto_awesome
          </span>
          <input
            className="w-full bg-surface-container-lowest/80 text-on-surface placeholder:text-outline pl-9 pr-14 py-1.5 rounded-lg text-label-md font-label-md outline-none focus:ring-1 focus:ring-primary shadow-inner transition-all border border-outline-variant/20 focus:border-primary"
            placeholder="Buscar tareas, eventos o Nexus AI..."
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange?.(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onNavigate('asistente-ia');
              }
            }}
          />
          <kbd className="hidden lg:inline-block absolute right-2 px-1.5 py-0.5 rounded bg-surface-container-high text-outline text-code-sm font-code-sm pointer-events-none">
            ⌘K
          </kbd>
        </div>

        {/* Mobile Search Toggle */}
        <button
          type="button"
          onClick={() => setShowMobileSearch((v) => !v)}
          className={`md:hidden w-9 h-9 rounded-xl flex items-center justify-center border transition-colors ${
            showMobileSearch || searchTerm
              ? 'bg-primary-container text-on-primary-container border-primary/40'
              : 'bg-surface-container-low text-outline hover:text-on-surface border-outline-variant/20'
          }`}
          title="Buscar"
          aria-label="Buscar"
        >
          <span className="material-symbols-outlined text-[18px]">search</span>
        </button>

        {/* Advanced Filters Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowFilterDropdown(!showFilterDropdown)}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 h-9 md:h-auto rounded-xl md:rounded-lg text-xs font-semibold transition-all border whitespace-nowrap shrink-0 ${
              activeFiltersCount > 0 
                ? 'bg-primary-container text-on-primary-container border-primary/40 shadow-sm' 
                : 'bg-surface-container-lowest text-outline hover:text-on-surface border-outline-variant/20'
            }`}
            title="Filtros avanzados para Kanban y Agenda"
          >
            <span className="material-symbols-outlined text-[16px]">tune</span>
            <span className="hidden sm:inline">Filtros</span>
            {activeFiltersCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-primary text-on-primary text-[10px] font-bold flex items-center justify-center">
                {activeFiltersCount}
              </span>
            )}
          </button>

          {/* Advanced Filter Popover */}
          {showFilterDropdown && (
            <div className="fixed sm:absolute top-16 sm:top-full left-3 right-3 sm:left-auto sm:right-0 mt-2 sm:w-80 rounded-2xl bg-surface-container-high/95 backdrop-blur-2xl shadow-2xl border border-outline-variant/30 p-4 flex flex-col gap-3.5 z-50 text-xs select-none animate-fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant/15">
                <span className="font-semibold text-on-surface flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-primary">filter_list</span>
                  <span>Filtros Avanzados Globales</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onAdvancedFiltersChange?.({
                      kanbanTag: 'Todos',
                      kanbanPriority: 'Todas',
                      kanbanAssignee: 'Todos',
                      agendaDay: null,
                    });
                  }}
                  className="text-[11px] text-primary hover:underline font-medium"
                >
                  Restablecer
                </button>
              </div>

              {/* Kanban Filters Section */}
              <div className="space-y-2">
                <span className="font-mono text-[10px] uppercase text-outline font-bold tracking-wider">Kanban: Etiquetas</span>
                <select
                  value={advancedFilters.kanbanTag}
                  onChange={(e) => onAdvancedFiltersChange?.({ ...advancedFilters, kanbanTag: e.target.value })}
                  className="w-full bg-surface-container px-2.5 py-1.5 rounded-lg border border-outline-variant/20 text-on-surface outline-none focus:border-primary"
                >
                  <option value="Todos">Todas las Etiquetas</option>
                  <option value="Backend">Backend</option>
                  <option value="Seguridad">Seguridad</option>
                  <option value="UI/UX">UI/UX</option>
                  <option value="Diseño">Diseño</option>
                  <option value="Design Ops">Design Ops</option>
                  <option value="Canvas Engine">Canvas Engine</option>
                  <option value="Core">Core</option>
                  <option value="Arquitectura">Arquitectura</option>
                  <option value="Accesibilidad">Accesibilidad</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="font-mono text-[10px] uppercase text-outline font-bold tracking-wider">Prioridad</span>
                  <select
                    value={advancedFilters.kanbanPriority}
                    onChange={(e) => onAdvancedFiltersChange?.({ ...advancedFilters, kanbanPriority: e.target.value })}
                    className="w-full bg-surface-container px-2 py-1.5 rounded-lg border border-outline-variant/20 text-on-surface outline-none focus:border-primary text-xs"
                  >
                    <option value="Todas">Todas</option>
                    <option value="Alta">Alta</option>
                    <option value="Media">Media</option>
                    <option value="Normal">Normal</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <span className="font-mono text-[10px] uppercase text-outline font-bold tracking-wider">Asignatario</span>
                  <select
                    value={advancedFilters.kanbanAssignee}
                    onChange={(e) => onAdvancedFiltersChange?.({ ...advancedFilters, kanbanAssignee: e.target.value })}
                    className="w-full bg-surface-container px-2 py-1.5 rounded-lg border border-outline-variant/20 text-on-surface outline-none focus:border-primary text-xs"
                  >
                    <option value="Todos">Todos</option>
                    <option value="Carlos Ramos">Carlos Ramos</option>
                    <option value="María Gómez">María Gómez</option>
                    <option value="Juan Martínez">Juan Martínez</option>
                    <option value="Sarah Chen">Sarah Chen</option>
                  </select>
                </div>
              </div>

              {/* Agenda Filters Section */}
              <div className="space-y-2 pt-2 border-t border-outline-variant/15">
                <span className="font-mono text-[10px] uppercase text-outline font-bold tracking-wider">Agenda: Fecha / Día (Octubre)</span>
                <select
                  value={advancedFilters.agendaDay !== null ? advancedFilters.agendaDay : 'Todos'}
                  onChange={(e) => {
                    const val = e.target.value;
                    onAdvancedFiltersChange?.({ ...advancedFilters, agendaDay: val === 'Todos' ? null : Number(val) });
                  }}
                  className="w-full bg-surface-container px-2.5 py-1.5 rounded-lg border border-outline-variant/20 text-on-surface outline-none focus:border-primary"
                >
                  <option value="Todos">Todos los Días</option>
                  <option value="21">Lunes 21</option>
                  <option value="22">Martes 22</option>
                  <option value="23">Miércoles 23</option>
                  <option value="24">Jueves 24</option>
                  <option value="25">Viernes 25</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => setShowFilterDropdown(false)}
                className="w-full mt-2 py-2 rounded-xl bg-primary text-on-primary font-semibold hover:opacity-90 transition-all shadow-sm"
              >
                Aplicar Filtros
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-1.5 sm:gap-space-md shrink-0">
        {isCowork ? (
          <div
            onClick={() => onNavigate('cowork-equipo')}
            className="hidden xl:flex items-center gap-space-xs cursor-pointer hover:opacity-90 transition-opacity"
            title="Ver miembros en Cowork en Vivo"
          >
            <span className="text-outline font-label-sm text-label-sm mr-1">Cowork en Vivo:</span>
            <div className="flex -space-x-2">
              {teamMembers.slice(0, 4).map((member) => {
                const memberPresence = getPresenceMeta(
                  member.isCurrentUser
                    ? currentUser?.presenceStatus
                    : inferMemberPresenceStatus(member)
                );
                const tooltip = member.isCurrentUser && currentUser?.statusMessage
                  ? `${member.name} — ${memberPresence.label}: ${currentUser.statusMessage}`
                  : `${member.name} — ${member.statusText || memberPresence.label}`;

                return (
                  <div key={member.id} className="relative" title={tooltip}>
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[11px] font-bold shadow-sm ring-2 ring-surface-container-low"
                      style={{ backgroundColor: member.avatarColor }}
                    >
                      {member.avatarLetter.slice(0, 1)}
                    </div>
                    <span
                      className={`absolute bottom-0 right-0 w-2 h-2 rounded-full ${memberPresence.dotClass} ring-2 ring-surface-container-low`}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="hidden xl:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-surface-container border border-outline-variant/15 text-xs">
            <span className={`w-2 h-2 rounded-full ${userPresence.dotClass}`} />
            <span className="text-outline">Sesión Privada</span>
          </div>
        )}

        <button
          className="flex items-center gap-1.5 px-2.5 sm:px-space-md py-1.5 h-9 sm:h-auto rounded-xl sm:rounded-lg bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary transition-all font-label-md text-label-md font-semibold shadow-[0_0_12px_rgba(128,131,255,0.35)] active:scale-95 whitespace-nowrap shrink-0"
          type="button"
          onClick={() => onNavigate('cowork-equipo')}
          title="Compartir espacio"
        >
          <span className="material-symbols-outlined text-[16px]">share</span>
          <span className="hidden sm:inline">Compartir</span>
        </button>

        {/* Notification Bell & Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowNotificationsDropdown(!showNotificationsDropdown);
              if (!showNotificationsDropdown) {
                setAllRead(true);
              }
            }}
            className="relative w-9 h-9 rounded-xl bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-on-surface transition-all border border-outline-variant/20"
            title="Notificaciones y Actividad del Equipo"
          >
            <span className="material-symbols-outlined text-[18px]">notifications</span>
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-primary text-on-primary text-[10px] font-bold flex items-center justify-center shadow-sm">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotificationsDropdown && (
            <div className="fixed sm:absolute top-16 sm:top-full left-3 right-3 sm:left-auto sm:right-0 mt-2 sm:w-96 rounded-2xl bg-surface-container-high/95 backdrop-blur-2xl shadow-2xl border border-outline-variant/30 p-4 flex flex-col gap-3 z-50 text-xs animate-fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant/15">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-primary">notifications_active</span>
                  <span className="font-headline-sm text-on-surface font-semibold text-sm">Actividad del Equipo</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAllRead(true)}
                  className="text-[11px] text-primary hover:underline font-medium"
                >
                  Marcar leídas
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
                {activities.length === 0 ? (
                  <div className="py-8 text-center text-outline text-xs">No hay actividad reciente en el espacio de trabajo.</div>
                ) : (
                  activities.map((act) => (
                    <div
                      key={act.id}
                      className="p-3 rounded-xl bg-surface-container/70 border border-outline-variant/15 flex items-start gap-3 hover:bg-surface-container transition-colors"
                    >
                      {act.avatarLetter ? (
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-sm"
                          style={{ backgroundColor: act.avatarColor || '#3B82F6' }}
                        >
                          {act.avatarLetter}
                        </div>
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center text-xs shrink-0">
                          <span className="material-symbols-outlined text-[16px]">
                            {act.type === 'attachment' ? 'upload_file' : act.type === 'ws' ? 'bolt' : 'notifications'}
                          </span>
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-on-surface truncate">{act.title}</span>
                          <span className="text-[10px] text-outline shrink-0">{act.time}</span>
                        </div>
                        <p className="text-outline text-[11px] mt-0.5 line-clamp-2">{act.description}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowNotificationsDropdown(false);
                  onNavigate('cowork-equipo');
                }}
                className="w-full py-2 rounded-xl bg-primary-container/40 text-on-primary-container hover:bg-primary-container font-semibold transition-all text-center text-xs"
              >
                Ver Estado de Compañeros en Cowork
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          <div 
            onClick={() => setShowProfileDropdown(!showProfileDropdown)}
            className="relative flex items-center cursor-pointer group"
            title={`${currentUser?.username || 'Usuario'} · ${userPresence.label}`}
          >
            {currentUser?.avatarUrl ? (
              <img
                alt={currentUser.username || 'Perfil de Usuario'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover ring-1 ring-outline-variant group-hover:ring-primary transition-all shadow-sm"
                src={currentUser.avatarUrl}
              />
            ) : (
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold ring-1 ring-outline-variant group-hover:ring-primary transition-all shadow-sm"
                style={{ backgroundColor: currentUser?.avatarColor || '#3B82F6' }}
              >
                {currentUser?.avatarLetter || 'JM'}
              </div>
            )}
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ${userPresence.dotClass} ring-2 ring-[#0d121d]`}
            />
          </div>

          {showProfileDropdown && (
            <div className="absolute top-full right-0 mt-2 w-60 rounded-2xl bg-surface-container-high/95 backdrop-blur-2xl shadow-2xl border border-outline-variant/30 p-2 flex flex-col gap-1 z-50 text-xs animate-fade-in">
              <div className="px-3 py-2 border-b border-outline-variant/15 flex flex-col gap-0.5">
                <span className="font-semibold text-on-surface truncate">
                  {currentUser?.username || 'Juan Martínez'}
                </span>
                <span className="text-[11px] text-outline truncate">
                  {currentUser?.email || 'juan.martinez@nexusboard.io'}
                </span>
                <span className="text-[11px] text-on-surface-variant flex items-center gap-1.5 mt-1 truncate">
                  <span className={`w-2 h-2 rounded-full ${userPresence.dotClass} shrink-0`} />
                  <span className="truncate">
                    {userPresence.label}
                    {currentUser?.statusMessage ? ` · ${currentUser.statusMessage}` : ''}
                  </span>
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowProfileDropdown(false);
                  onNavigate('profile');
                }}
                className="w-full p-2 rounded-lg text-left text-on-surface hover:bg-surface-container transition-colors flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[16px] text-primary">person</span>
                <span>Mi Perfil & Equipo</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowProfileDropdown(false);
                  onNavigate('settings');
                }}
                className="w-full p-2 rounded-lg text-left text-on-surface hover:bg-surface-container transition-colors flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[16px] text-primary">settings</span>
                <span>Configuración</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Collapsible Search Bar Overlay */}
      {showMobileSearch && (
        <div className="md:hidden fixed top-16 left-0 right-0 bg-[#0d121d]/95 backdrop-blur-xl border-b border-white/[0.08] px-3 py-2.5 z-40 flex items-center gap-2 animate-fade-in">
          <div className="relative flex-1 flex items-center">
            <span className="material-symbols-outlined absolute left-3 text-primary text-[18px]">
              auto_awesome
            </span>
            <input
              autoFocus
              className="w-full bg-surface-container-lowest text-on-surface placeholder:text-outline pl-9 pr-8 py-2 rounded-xl text-xs outline-none focus:ring-1 focus:ring-primary border border-outline-variant/25"
              placeholder="Buscar tareas, eventos o preguntar a Nexus AI..."
              type="text"
              value={searchTerm}
              onChange={(e) => onSearchChange?.(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setShowMobileSearch(false);
                  onNavigate('asistente-ia');
                }
              }}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => onSearchChange?.('')}
                className="absolute right-2.5 text-outline hover:text-on-surface text-xs"
              >
                ✕
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowMobileSearch(false)}
            className="px-2.5 py-2 rounded-xl bg-surface-container-high text-xs font-semibold text-on-surface"
          >
            Cerrar
          </button>
        </div>
      )}
    </header>
  );
};
