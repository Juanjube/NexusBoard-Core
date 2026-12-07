import React, { useEffect, useMemo, useState } from 'react';
import { ScreenId, Workspace, TeamMember, KanbanTask, UserProfile } from '../types';
import { getPresenceMeta, inferMemberPresenceStatus } from '../utils/presence';
import { getDynamicWeekDays } from '../utils/dates';
import { TaskWSEvent, TaskWSConnectionState } from '../services/taskWebSocketService';
import { ThemePreference, useTheme } from '../contexts/ThemeContext';
import { Avatar, Badge, Button, EmptyState } from './ui';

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
  onOpenCommandPalette?: () => void;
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
  onOpenCommandPalette,
}) => {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const userPresence = getPresenceMeta(currentUser?.presenceStatus);
  const isCowork = currentWorkspace ? currentWorkspace.isCowork : true;

  const [showFilterDropdown, setShowFilterDropdown] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showNotificationsDropdown, setShowNotificationsDropdown] = useState(false);
  const [showThemeDropdown, setShowThemeDropdown] = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [allRead, setAllRead] = useState(false);

  const weekDays = useMemo(() => getDynamicWeekDays(), []);

  useEffect(() => {
    if (wsFeedEvents.length > 0) {
      setAllRead(false);
    }
  }, [wsFeedEvents.length]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowFilterDropdown(false);
        setShowProfileDropdown(false);
        setShowNotificationsDropdown(false);
        setShowThemeDropdown(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  const colLabels: Record<KanbanTask['column'], string> = {
    todo: 'Por Hacer',
    in_progress: 'En Proceso',
    review: 'En Review',
    done: 'Completado',
  };

  const activities: Array<{
    id: string;
    type: 'comment' | 'attachment' | 'ws';
    title: string;
    description: string;
    time: string;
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

  const themeOptions: { id: ThemePreference; label: string; icon: string }[] = [
    { id: 'light', label: 'Tema Claro', icon: 'light_mode' },
    { id: 'dark', label: 'Tema Oscuro', icon: 'dark_mode' },
    { id: 'system', label: 'Sistema', icon: 'contrast' },
  ];

  const closeAllMenus = () => {
    setShowFilterDropdown(false);
    setShowProfileDropdown(false);
    setShowNotificationsDropdown(false);
    setShowThemeDropdown(false);
  };

  return (
    <header
      className={`fixed top-0 left-0 ${
        isSidebarCollapsed ? 'lg:left-16' : 'lg:left-64'
      } right-0 h-16 bg-header backdrop-blur-xl z-40 flex items-center justify-between gap-2 px-3 sm:px-5 lg:px-6 border-b border-outline-variant/25 transition-all duration-200`}
    >
      {/* Left: Mobile Menu + Workspace Title + Status */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden min-w-[44px] min-h-[44px] rounded-xl bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-on-surface border border-outline-variant/30 shrink-0 cursor-pointer"
            title="Abrir menú de navegación"
            aria-label="Abrir menú de navegación"
          >
            <span className="material-symbols-outlined text-[20px]">menu</span>
          </button>
        )}

        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="font-title-md text-sm sm:text-base text-on-surface tracking-tight font-semibold hover:text-primary transition-colors truncate max-w-[130px] sm:max-w-[200px] lg:max-w-none cursor-pointer text-left"
          >
            {currentWorkspace?.name || 'NexusBoard Core'}
          </button>

          {isCowork ? (
            <Badge variant="success" dot className="hidden sm:inline-flex">
              Cowork Activo
            </Badge>
          ) : (
            <Badge variant="warning" dot className="hidden sm:inline-flex">
              Solo Focus
            </Badge>
          )}

          <Badge
            variant={wsStatus === 'OPEN' ? 'success' : 'warning'}
            dot
            className="hidden xl:inline-flex font-mono"
            title={`WebSocket de Tareas: ${wsStatus} • ${connectedPeersCount} clientes conectados`}
          >
            {wsStatus === 'OPEN' ? `WS Live (${connectedPeersCount})` : `WS ${wsStatus}`}
          </Badge>
        </div>
      </div>

      {/* Center: Global Search Bar + Advanced Filters */}
      <div className="flex items-center gap-1.5 sm:gap-2 md:flex-1 md:max-w-lg md:mx-4 lg:mx-6">
        <div className="hidden md:flex relative flex-1 items-center">
          <span
            className="material-symbols-outlined absolute left-3 text-primary text-[18px] pointer-events-none"
            aria-hidden="true"
          >
            auto_awesome
          </span>
          <input
            aria-label="Buscar tareas, eventos o comandos"
            className="w-full min-h-[38px] bg-surface-container-lowest text-on-surface placeholder:text-outline pl-9 pr-14 py-1.5 rounded-lg text-xs outline-none focus:ring-2 focus:ring-primary/35 transition-all border border-outline-variant/40 focus:border-primary"
            placeholder="Buscar tareas, eventos o ⌘K..."
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange?.(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onNavigate('asistente-ia');
              }
            }}
          />
          <button
            type="button"
            onClick={() => onOpenCommandPalette?.()}
            className="hidden lg:inline-flex absolute right-2 px-1.5 py-0.5 rounded bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant text-[11px] font-mono border border-outline-variant/30 cursor-pointer"
            title="Abrir paleta de comandos (⌘K)"
          >
            ⌘K
          </button>
        </div>

        {/* Mobile Search Toggle */}
        <button
          type="button"
          onClick={() => setShowMobileSearch((v) => !v)}
          className={`md:hidden min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center border transition-colors cursor-pointer ${
            showMobileSearch || searchTerm
              ? 'bg-primary text-on-primary border-primary'
              : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface border-outline-variant/30'
          }`}
          title="Buscar"
          aria-label="Buscar"
        >
          <span className="material-symbols-outlined text-[19px]">search</span>
        </button>

        {/* Advanced Filters Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !showFilterDropdown;
              closeAllMenus();
              setShowFilterDropdown(next);
            }}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[44px] sm:min-h-[38px] rounded-xl sm:rounded-lg text-xs font-semibold transition-all border whitespace-nowrap shrink-0 cursor-pointer ${
              activeFiltersCount > 0
                ? 'bg-primary-container text-on-primary-container border-primary/40 shadow-sm'
                : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface border-outline-variant/35'
            }`}
            title="Filtros avanzados para Kanban y Agenda"
            aria-label="Filtros avanzados"
          >
            <span className="material-symbols-outlined text-[17px]">tune</span>
            <span className="hidden sm:inline">Filtros</span>
            {activeFiltersCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-primary text-on-primary text-[11px] font-bold flex items-center justify-center">
                {activeFiltersCount}
              </span>
            )}
          </button>

          {showFilterDropdown && (
            <div className="fixed sm:absolute top-16 sm:top-full left-3 right-3 sm:left-auto sm:right-0 mt-2 sm:w-80 rounded-2xl bg-surface-container-high/98 backdrop-blur-xl shadow-2xl border border-outline-variant/40 p-4 flex flex-col gap-3.5 z-50 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant/25">
                <span className="font-semibold text-on-surface flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-primary">filter_list</span>
                  <span>Filtros Globales</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onAdvancedFiltersChange?.({
                      kanbanTag: 'Todos',
                      kanbanPriority: 'Todas',
                      kanbanAssignee: 'Todos',
                      agendaDay: null,
                    })
                  }
                  className="text-xs text-primary hover:underline font-medium cursor-pointer"
                >
                  Restablecer
                </button>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="hdr-filter-tag" className="nx-mono uppercase text-outline font-bold">
                  Kanban: Etiquetas
                </label>
                <select
                  id="hdr-filter-tag"
                  value={advancedFilters.kanbanTag}
                  onChange={(e) => onAdvancedFiltersChange?.({ ...advancedFilters, kanbanTag: e.target.value })}
                  className="w-full min-h-[38px] bg-surface-container-lowest px-2.5 py-1.5 rounded-lg border border-outline-variant/40 text-on-surface outline-none focus:border-primary"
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
                  <label htmlFor="hdr-filter-prio" className="nx-mono uppercase text-outline font-bold">
                    Prioridad
                  </label>
                  <select
                    id="hdr-filter-prio"
                    value={advancedFilters.kanbanPriority}
                    onChange={(e) => onAdvancedFiltersChange?.({ ...advancedFilters, kanbanPriority: e.target.value })}
                    className="w-full min-h-[38px] bg-surface-container-lowest px-2 py-1.5 rounded-lg border border-outline-variant/40 text-on-surface outline-none focus:border-primary text-xs"
                  >
                    <option value="Todas">Todas</option>
                    <option value="Urgente">Urgente</option>
                    <option value="Alta">Alta</option>
                    <option value="Media">Media</option>
                    <option value="Normal">Normal</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="hdr-filter-assignee" className="nx-mono uppercase text-outline font-bold">
                    Asignatario
                  </label>
                  <select
                    id="hdr-filter-assignee"
                    value={advancedFilters.kanbanAssignee}
                    onChange={(e) => onAdvancedFiltersChange?.({ ...advancedFilters, kanbanAssignee: e.target.value })}
                    className="w-full min-h-[38px] bg-surface-container-lowest px-2 py-1.5 rounded-lg border border-outline-variant/40 text-on-surface outline-none focus:border-primary text-xs"
                  >
                    <option value="Todos">Todos</option>
                    {teamMembers.map((m) => (
                      <option key={m.id} value={m.name}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-outline-variant/25">
                <label htmlFor="hdr-filter-day" className="nx-mono uppercase text-outline font-bold">
                  Agenda: Día de esta semana
                </label>
                <select
                  id="hdr-filter-day"
                  value={advancedFilters.agendaDay !== null ? advancedFilters.agendaDay : 'Todos'}
                  onChange={(e) => {
                    const val = e.target.value;
                    onAdvancedFiltersChange?.({
                      ...advancedFilters,
                      agendaDay: val === 'Todos' ? null : Number(val),
                    });
                  }}
                  className="w-full min-h-[38px] bg-surface-container-lowest px-2.5 py-1.5 rounded-lg border border-outline-variant/40 text-on-surface outline-none focus:border-primary"
                >
                  <option value="Todos">Toda la semana</option>
                  {weekDays.map((wd) => (
                    <option key={wd.dateISO} value={wd.date}>
                      {wd.fullName} {wd.isToday ? '(Hoy)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <Button variant="primary" size="sm" onClick={() => setShowFilterDropdown(false)} className="w-full mt-1">
                Aplicar Filtros
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {isCowork ? (
          <button
            type="button"
            onClick={() => onNavigate('cowork-equipo')}
            className="hidden xl:flex items-center gap-1.5 cursor-pointer hover:opacity-90 transition-opacity px-2 py-1 rounded-lg hover:bg-surface-container-low"
            title="Ver miembros en Cowork en Vivo"
          >
            <span className="text-outline text-[11px] font-semibold mr-1">Cowork:</span>
            <div className="flex -space-x-2">
              {teamMembers.slice(0, 4).map((member) => {
                const memberPresence = getPresenceMeta(
                  member.isCurrentUser ? currentUser?.presenceStatus : inferMemberPresenceStatus(member)
                );
                return (
                  <Avatar
                    key={member.id}
                    name={member.name}
                    letter={member.avatarLetter.slice(0, 1)}
                    color={member.avatarColor}
                    size="xs"
                    presence={memberPresence.id}
                  />
                );
              })}
            </div>
          </button>
        ) : (
          <Badge variant="default" dot className="hidden xl:inline-flex">
            Sesión Privada
          </Badge>
        )}

        {/* Theme Switcher */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !showThemeDropdown;
              closeAllMenus();
              setShowThemeDropdown(next);
            }}
            className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl sm:rounded-lg bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-on-surface border border-outline-variant/30 transition-colors cursor-pointer"
            title={`Tema: ${theme === 'system' ? 'Sistema' : resolvedTheme === 'dark' ? 'Oscuro' : 'Claro'}`}
            aria-label="Cambiar tema visual"
          >
            <span className="material-symbols-outlined text-[19px]">
              {theme === 'system' ? 'contrast' : resolvedTheme === 'dark' ? 'dark_mode' : 'light_mode'}
            </span>
          </button>

          {showThemeDropdown && (
            <div className="absolute top-full right-0 mt-2 w-44 rounded-xl bg-surface-container-high/98 backdrop-blur-xl shadow-2xl border border-outline-variant/40 p-1.5 flex flex-col gap-0.5 z-50 text-xs">
              {themeOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTheme(opt.id);
                    setShowThemeDropdown(false);
                  }}
                  className={`w-full px-3 py-2 rounded-lg text-left flex items-center justify-between transition-colors cursor-pointer ${
                    theme === opt.id
                      ? 'bg-primary-container text-on-primary-container font-semibold'
                      : 'text-on-surface hover:bg-surface-container'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px]">{opt.icon}</span>
                    <span>{opt.label}</span>
                  </span>
                  {theme === opt.id && (
                    <span className="material-symbols-outlined text-[15px] text-primary">check</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <Button
          variant="primary"
          size="sm"
          icon="share"
          onClick={() => onNavigate('cowork-equipo')}
          title="Compartir espacio"
          aria-label="Compartir espacio"
          className="px-2.5 sm:px-3"
        >
          <span className="hidden sm:inline">Compartir</span>
        </Button>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !showNotificationsDropdown;
              closeAllMenus();
              setShowNotificationsDropdown(next);
              if (next) setAllRead(true);
            }}
            aria-label="Notificaciones del equipo"
            className="relative min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl sm:rounded-lg bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-on-surface transition-all border border-outline-variant/30 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[19px]">notifications</span>
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-primary text-on-primary text-[11px] font-bold flex items-center justify-center shadow-sm">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotificationsDropdown && (
            <div className="fixed sm:absolute top-16 sm:top-full left-3 right-3 sm:left-auto sm:right-0 mt-2 sm:w-96 rounded-2xl bg-surface-container-high/98 backdrop-blur-xl shadow-2xl border border-outline-variant/40 p-4 flex flex-col gap-3 z-50 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant/25">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-primary">notifications_active</span>
                  <span className="font-semibold text-on-surface text-sm">Actividad del Equipo</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAllRead(true)}
                  className="text-xs text-primary hover:underline font-medium cursor-pointer"
                >
                  Marcar leídas
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
                {activities.length === 0 ? (
                  <EmptyState
                    compact
                    illustration="team"
                    title="Todo al día"
                    description="No hay actividad reciente en este espacio."
                  />
                ) : (
                  activities.map((act) => (
                    <div
                      key={act.id}
                      className="p-3 rounded-xl bg-surface-container border border-outline-variant/25 flex items-start gap-3"
                    >
                      {act.avatarLetter ? (
                        <Avatar name={act.title} letter={act.avatarLetter} color={act.avatarColor} size="sm" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-[16px]">
                            {act.type === 'attachment' ? 'upload_file' : 'bolt'}
                          </span>
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-on-surface truncate">{act.title}</span>
                          <span className="text-[11px] text-outline shrink-0 font-mono">{act.time}</span>
                        </div>
                        <p className="text-on-surface-variant text-[11px] mt-0.5 line-clamp-2">{act.description}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={() => {
                  setShowNotificationsDropdown(false);
                  onNavigate('cowork-equipo');
                }}
              >
                Ver Cowork & Equipo
              </Button>
            </div>
          )}
        </div>

        {/* Profile Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !showProfileDropdown;
              closeAllMenus();
              setShowProfileDropdown(next);
            }}
            aria-label={`Menú de perfil de ${currentUser?.username || 'Usuario'}`}
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center rounded-full cursor-pointer"
            title={`${currentUser?.username || 'Usuario'} · ${userPresence.label}`}
          >
            <Avatar
              name={currentUser?.username || 'Usuario'}
              src={currentUser?.avatarUrl}
              letter={currentUser?.avatarLetter}
              color={currentUser?.avatarColor}
              size="sm"
              presence={userPresence.id}
            />
          </button>

          {showProfileDropdown && (
            <div className="absolute top-full right-0 mt-2 w-64 rounded-2xl bg-surface-container-high/98 backdrop-blur-xl shadow-2xl border border-outline-variant/40 p-2 flex flex-col gap-1 z-50 text-xs">
              <div className="px-3 py-2 border-b border-outline-variant/25 flex flex-col gap-0.5">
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
                className="w-full px-3 py-2 rounded-lg text-left text-on-surface hover:bg-surface-container transition-colors flex items-center gap-2 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px] text-primary">person</span>
                <span>Mi Perfil & Equipo</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowProfileDropdown(false);
                  onNavigate('settings');
                }}
                className="w-full px-3 py-2 rounded-lg text-left text-on-surface hover:bg-surface-container transition-colors flex items-center gap-2 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px] text-primary">settings</span>
                <span>Configuración</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Collapsible Search Bar Overlay */}
      {showMobileSearch && (
        <div className="md:hidden fixed top-16 left-0 right-0 bg-header backdrop-blur-xl border-b border-outline-variant/30 px-3 py-2.5 z-40 flex items-center gap-2">
          <div className="relative flex-1 flex items-center">
            <span className="material-symbols-outlined absolute left-3 text-primary text-[18px]">
              auto_awesome
            </span>
            <input
              autoFocus
              aria-label="Buscar en aplicación"
              className="w-full min-h-[44px] bg-surface-container-lowest text-on-surface placeholder:text-outline pl-9 pr-8 py-2 rounded-xl text-xs outline-none focus:ring-2 focus:ring-primary/40 border border-outline-variant/40"
              placeholder="Buscar tareas, eventos o Nexus AI..."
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
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 text-outline hover:text-on-surface text-xs p-1"
              >
                ✕
              </button>
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={() => setShowMobileSearch(false)}>
            Cerrar
          </Button>
        </div>
      )}
    </header>
  );
};
