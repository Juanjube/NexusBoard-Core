import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ScreenId, Workspace } from '../types';

interface SidebarProps {
  currentScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  currentWorkspace?: Workspace;
  workspaces?: Workspace[];
  onSelectWorkspace?: (ws: Workspace) => void;
  onCreateWorkspace?: (newWs: Omit<Workspace, 'id'>) => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const SidebarTooltip: React.FC<{ text: string; isCollapsed: boolean; children: React.ReactNode }> = ({
  text,
  isCollapsed,
  children,
}) => {
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  if (!isCollapsed) return <>{children}</>;

  return (
    <div 
      className="relative flex items-center w-full"
      onMouseEnter={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setCoords({ top: rect.top + rect.height / 2, left: rect.right + 8 });
      }}
      onMouseLeave={() => setCoords(null)}
    >
      {children}
      {coords && typeof document !== 'undefined' &&
        createPortal(
          <div 
            style={{ top: coords.top, left: coords.left }}
            className="fixed -translate-y-1/2 px-3 py-1.5 bg-[#161d31] text-white text-xs font-semibold rounded-lg shadow-2xl border border-outline-variant/35 whitespace-nowrap z-[9999] pointer-events-none animate-in fade-in zoom-in-95 duration-100 flex items-center gap-2"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-primary shadow-[0_0_8px_rgba(112,117,255,0.8)]"></span>
            {text}
          </div>,
          document.body
        )}
    </div>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({
  currentScreen,
  onNavigate,
  currentWorkspace = {
    id: 'ws-core',
    name: 'Core Product Lab',
    subtitle: 'Equipo Principal',
    iconLetter: 'C',
    iconBg: 'bg-primary-container text-on-primary-container',
    isCowork: true,
    badge: 'Cowork Activo',
  },
  workspaces = [
    {
      id: 'ws-core',
      name: 'Core Product Lab',
      subtitle: 'Equipo Principal',
      iconLetter: 'C',
      iconBg: 'bg-primary-container text-on-primary-container',
      isCowork: true,
      badge: 'Cowork Activo',
    },
    {
      id: 'ws-personal',
      name: 'Espacio Personal & Portfolio',
      subtitle: 'Modo Solo • Privado (Sin Cowork)',
      iconLetter: 'P',
      iconBg: 'bg-emerald-500/20 text-emerald-300',
      isCowork: false,
      badge: 'Solo Focus',
    },
    {
      id: 'ws-devops',
      name: 'DevOps & Infra Cloud',
      subtitle: 'Clústeres Kubernetes & CI/CD',
      iconLetter: 'D',
      iconBg: 'bg-sky-500/20 text-sky-300',
      isCowork: true,
      badge: 'Infra Lab',
    },
  ],
  onSelectWorkspace,
  onCreateWorkspace,
  isCollapsed = false,
  onToggleCollapse,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const effectiveCollapsed = isCollapsed && !isMobileOpen;
  const [showWorkspaceMenu, setShowWorkspaceMenu] = useState(false);
  const [showNewWorkspaceModal, setShowNewWorkspaceModal] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [newWsSubtitle, setNewWsSubtitle] = useState('');
  const [newWsIsCowork, setNewWsIsCowork] = useState(false);

  useEffect(() => {
    if (!showWorkspaceMenu && !showNewWorkspaceModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowWorkspaceMenu(false);
        setShowNewWorkspaceModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showWorkspaceMenu, showNewWorkspaceModal]);

  const navGroups: Array<{
    subtitle: string;
    items: Array<{ path: ScreenId; label: string; icon: string }>;
  }> = [
    {
      subtitle: 'OPERACIÓN',
      items: [
        { path: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
        { path: 'kanban', label: 'Kanban', icon: 'view_kanban' },
        { path: 'agenda', label: 'Agenda & Sprints', icon: 'calendar_month' },
      ],
    },
    {
      subtitle: 'IDEACIÓN',
      items: [
        { path: 'pizarron', label: 'Pizarrón', icon: 'draw' },
        { path: 'mapas-mentales', label: 'Mapas Mentales', icon: 'account_tree' },
      ],
    },
    {
      subtitle: 'EQUIPO & RECURSOS',
      items: [
        { path: 'archivos', label: 'Archivos', icon: 'folder_open' },
        { path: 'cowork-equipo', label: 'Cowork & Equipo', icon: 'groups' },
      ],
    },
  ];

  const handleLinkClick = (e: React.MouseEvent, path: ScreenId) => {
    e.preventDefault();
    onNavigate(path);
    onCloseMobile?.();
  };

  const handleCreateWorkspaceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim()) return;

    const initial = newWsName.trim().charAt(0).toUpperCase();
    const newWs: Omit<Workspace, 'id'> = {
      name: newWsName.trim(),
      subtitle: newWsSubtitle.trim() || (newWsIsCowork ? 'Equipo Cowork' : 'Espacio Personal'),
      iconLetter: initial,
      iconBg: newWsIsCowork ? 'bg-purple-500/20 text-purple-300' : 'bg-amber-500/20 text-amber-300',
      isCowork: newWsIsCowork,
      badge: newWsIsCowork ? 'Cowork' : 'Solo Focus',
    };

    if (onCreateWorkspace) {
      onCreateWorkspace(newWs);
    }
    setNewWsName('');
    setNewWsSubtitle('');
    setShowNewWorkspaceModal(false);
    setShowWorkspaceMenu(false);
  };

  return (
    <>
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed left-0 top-0 h-full w-64 ${
          effectiveCollapsed ? 'lg:w-16' : 'lg:w-64'
        } ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } bg-[#0d121d] z-50 flex flex-col justify-between border-r border-white/[0.08] transition-all duration-200 overflow-x-hidden shadow-2xl lg:shadow-none`}
      >
        <div className="flex flex-col min-h-0 flex-1 overflow-y-auto">
          {/* Logo Header */}
          <div className={`h-16 ${effectiveCollapsed ? 'lg:px-2 lg:justify-center px-4 justify-between' : 'px-4 justify-between'} flex items-center bg-[#0d121d] border-b border-white/[0.06] shrink-0 relative`}>
            {!effectiveCollapsed ? (
              <>
                <div 
                  onClick={() => {
                    onNavigate('dashboard');
                    onCloseMobile?.();
                  }}
                  className="flex items-center gap-2.5 cursor-pointer group overflow-hidden"
                >
                  <div className="w-7 h-7 rounded-lg bg-indigo-500 flex items-center justify-center group-hover:bg-indigo-400 transition-colors shrink-0">
                    <span className="material-symbols-outlined text-white text-[17px]">hub</span>
                  </div>
                  <span className="font-headline-md text-[15px] text-slate-100 tracking-tight font-semibold truncate">
                    NexusBoard
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {onToggleCollapse && (
                    <button
                      type="button"
                      onClick={onToggleCollapse}
                      className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] transition-colors shrink-0"
                      title="Colapsar barra lateral"
                    >
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="3" y="3" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="1.8"/>
                        <line x1="9" y1="3" x2="9" y2="21" stroke="currentColor" strokeWidth="1.8"/>
                      </svg>
                    </button>
                  )}
                  {onCloseMobile && (
                    <button
                      type="button"
                      onClick={onCloseMobile}
                      className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] transition-colors shrink-0"
                      title="Cerrar menú"
                      aria-label="Cerrar menú"
                    >
                      <span className="material-symbols-outlined text-[19px]">close</span>
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() => (onToggleCollapse ? onToggleCollapse() : onNavigate('dashboard'))}
                  className="w-8 h-8 rounded-lg bg-indigo-500 hover:bg-indigo-400 flex items-center justify-center cursor-pointer transition-colors"
                  title="Expandir barra lateral"
                >
                  <span className="material-symbols-outlined text-white text-[17px]">hub</span>
                </button>
              </div>
            )}
          </div>

          {/* ======================================================== */}
          {/* SELECTOR DE ZONA DE TRABAJO (EXACTO A IMAGEN DE REFERENCIA) */}
          {/* ======================================================== */}
          <div className={`${effectiveCollapsed ? 'p-2' : 'p-3'} border-b border-outline-variant/15 relative`}>
            {!effectiveCollapsed ? (
              <button
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-[#131929] hover:bg-[#182035] transition-all text-left border border-[#232c42] shadow-sm group"
                type="button"
                onClick={() => setShowWorkspaceMenu(!showWorkspaceMenu)}
                title="Cambiar zona de trabajo"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className={`w-8 h-8 rounded-lg ${currentWorkspace.iconBg || 'bg-[#7075ff] text-[#1e1b4b]'} flex items-center justify-center font-bold text-sm shadow-sm shrink-0`}>
                    {currentWorkspace.id === 'ws-core' ? 'c' : currentWorkspace.iconLetter}
                  </div>
                  <div className="flex flex-col overflow-hidden">
                    <span className="text-[13px] font-semibold text-white tracking-tight truncate group-hover:text-primary transition-colors">
                      {currentWorkspace.name}
                    </span>
                    <span className="text-[11px] text-slate-400 font-normal truncate">
                      {currentWorkspace.subtitle}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center text-slate-400 group-hover:text-white transition-colors shrink-0 pl-1">
                  <svg width="12" height="18" viewBox="0 0 12 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M2.5 6.5L6 3L9.5 6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M2.5 11.5L6 15L9.5 11.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
              </button>
            ) : (
              <SidebarTooltip text={currentWorkspace.name} isCollapsed={effectiveCollapsed}>
                <button
                  className="w-full flex items-center justify-center p-2 rounded-xl bg-[#131929] hover:bg-[#182035] transition-all border border-[#232c42] shadow-sm"
                  type="button"
                  onClick={() => setShowWorkspaceMenu(!showWorkspaceMenu)}
                >
                  <div className={`w-8 h-8 rounded-lg ${currentWorkspace.iconBg || 'bg-[#7075ff] text-[#1e1b4b]'} flex items-center justify-center font-bold text-sm shadow-sm shrink-0`}>
                    {currentWorkspace.id === 'ws-core' ? 'c' : currentWorkspace.iconLetter}
                  </div>
                </button>
              </SidebarTooltip>
            )}

            {/* Dropdown inline cuando la barra lateral está expandida */}
            {showWorkspaceMenu && !effectiveCollapsed && (
              <div className="absolute top-full left-3 right-3 mt-1.5 rounded-2xl bg-[#131b2e]/98 backdrop-blur-2xl shadow-[0_20px_60px_rgba(0,0,0,0.85)] border border-white/15 p-2.5 flex flex-col gap-1.5 z-[999] text-[12px] animate-in fade-in duration-150">
                <div className="px-2.5 py-1.5 text-slate-400 font-mono text-[10px] uppercase font-semibold flex items-center justify-between border-b border-white/10 mb-0.5">
                  <span>Zonas de Trabajo</span>
                  <span className="text-[9px] text-indigo-400">Nexus Mesh</span>
                </div>

                <div className="space-y-1">
                  {workspaces.map((ws) => {
                    const isSelected = ws.id === currentWorkspace.id;
                    return (
                      <button
                        key={ws.id}
                        type="button"
                        onClick={() => {
                          if (onSelectWorkspace) onSelectWorkspace(ws);
                          setShowWorkspaceMenu(false);
                        }}
                        className={`w-full p-2.5 rounded-xl text-left transition-all flex items-center justify-between ${
                          isSelected
                            ? 'bg-indigo-500/20 text-indigo-200 font-semibold border border-indigo-500/40 shadow-sm'
                            : 'bg-[#0a0e17] text-slate-200 hover:bg-[#1a233a] border border-white/5'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 overflow-hidden">
                          <div className={`w-7 h-7 rounded-lg ${ws.iconBg} flex items-center justify-center font-bold text-xs shrink-0`}>
                            {ws.id === 'ws-core' ? 'c' : ws.iconLetter}
                          </div>
                          <div className="flex flex-col overflow-hidden">
                            <span className="truncate text-xs font-semibold">{ws.name}</span>
                            <span className="text-[10px] text-slate-400 truncate">{ws.subtitle}</span>
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center gap-1.5 pl-2">
                          {!ws.isCowork ? (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px]">
                              Solo
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono text-[10px]">
                              Cowork
                            </span>
                          )}
                          {isSelected && <span className="w-2 h-2 rounded-full bg-indigo-400 ml-1"></span>}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-1.5 mt-1 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewWorkspaceModal(true);
                      setShowWorkspaceMenu(false);
                    }}
                    className="w-full p-2.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 font-semibold text-xs flex items-center justify-center gap-2 transition-colors border border-indigo-500/30"
                  >
                    <span className="material-symbols-outlined text-[18px]">add_circle</span>
                    <span>Crear nueva zona de trabajo</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Grouped Workspace Nav Items */}
          <div className={`${effectiveCollapsed ? 'px-2 py-2' : 'px-3 py-3'} flex flex-col gap-4`}>
            <nav
              className="flex flex-col gap-4"
              data-active-classes="bg-indigo-500/15 text-indigo-300 font-semibold border-l-2 border-indigo-400"
            >
              {navGroups.map((group, groupIdx) => (
                <div key={group.subtitle} className="flex flex-col gap-1">
                  {!effectiveCollapsed ? (
                    <p className="px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500 mb-0.5 select-none">
                      {group.subtitle}
                    </p>
                  ) : (
                    groupIdx > 0 && <div className="mx-2 my-1 border-t border-white/[0.06]" />
                  )}

                  {group.items.map((item) => {
                    const isActive = currentScreen === item.path;
                    return (
                      <SidebarTooltip key={item.path} text={item.label} isCollapsed={effectiveCollapsed}>
                        <a
                          href={`#${item.path}`}
                          data-path={item.path}
                          aria-current={isActive ? 'page' : undefined}
                          onClick={(e) => handleLinkClick(e, item.path)}
                          className={`rounded-lg transition-colors flex items-center w-full ${
                            effectiveCollapsed ? 'justify-center p-2.5' : 'px-2.5 py-2 justify-between'
                          } ${
                            isActive
                              ? 'bg-indigo-500/15 text-indigo-300 border-l-2 border-indigo-400 font-semibold'
                              : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100 font-medium text-[13px]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`material-symbols-outlined text-[19px] shrink-0 ${
                                isActive ? 'text-indigo-400' : 'text-slate-400'
                              }`}
                            >
                              {item.icon}
                            </span>
                            {!effectiveCollapsed && <span className="truncate text-[13px]">{item.label}</span>}
                          </div>
                        </a>
                      </SidebarTooltip>
                    );
                  })}
                </div>
              ))}

              {/* Hidden fallback anchor to ensure compatibility */}
              <a
                href="#dashboard"
                data-path="asistente-ia"
                className="hidden"
                onClick={(e) => handleLinkClick(e, 'dashboard')}
              >
                Asistente IA
              </a>
            </nav>
          </div>
        </div>

        {/* Anchored Bottom Footer: Mi Perfil & Configuración */}
        <div className={`${effectiveCollapsed ? 'p-2' : 'p-3'} flex flex-col gap-1 bg-[#0a0e17] border-t border-white/[0.06] shrink-0`}>
          <nav className="flex flex-col gap-1">
            <SidebarTooltip text="Mi Perfil" isCollapsed={effectiveCollapsed}>
              <a
                className={`rounded-lg transition-colors text-[13px] font-medium flex items-center w-full ${
                  effectiveCollapsed ? 'justify-center p-2.5' : 'px-2.5 py-2 justify-between'
                } ${
                  currentScreen === 'profile'
                    ? 'bg-indigo-500/15 text-indigo-300 border-l-2 border-indigo-400 font-semibold'
                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
                }`}
                data-path="profile"
                href="#profile"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('profile');
                  onCloseMobile?.();
                }}
              >
                <div className="flex items-center gap-3">
                  <span className={`material-symbols-outlined text-[19px] shrink-0 ${currentScreen === 'profile' ? 'text-indigo-400' : 'text-slate-400'}`}>
                    person
                  </span>
                  {!effectiveCollapsed && <span>Mi Perfil</span>}
                </div>
              </a>
            </SidebarTooltip>
            <SidebarTooltip text="Configuración" isCollapsed={effectiveCollapsed}>
              <a
                className={`rounded-lg transition-colors text-[13px] font-medium flex items-center w-full ${
                  effectiveCollapsed ? 'justify-center p-2.5' : 'px-2.5 py-2 justify-between'
                } ${
                  currentScreen === 'settings'
                    ? 'bg-indigo-500/15 text-indigo-300 border-l-2 border-indigo-400 font-semibold'
                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
                }`}
                data-path="settings"
                href="#settings"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('settings');
                  onCloseMobile?.();
                }}
              >
                <div className="flex items-center gap-3">
                  <span className={`material-symbols-outlined text-[19px] shrink-0 ${currentScreen === 'settings' ? 'text-indigo-400' : 'text-slate-400'}`}>
                    settings
                  </span>
                  {!effectiveCollapsed && <span>Configuración</span>}
                </div>
              </a>
            </SidebarTooltip>
          </nav>
        </div>
      </aside>

      {/* Ventana Flotante para Cambiar Zona de Trabajo cuando el Sidebar está colapsado (Portal al body para evitar recorte por transform/overflow) */}
      {showWorkspaceMenu && effectiveCollapsed && typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-[#060a14]/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
            onClick={() => setShowWorkspaceMenu(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="collapsed-workspace-modal-title"
              className="w-full max-w-md bg-[#131b2e] rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.85)] border border-white/15 p-4 sm:p-5 flex flex-col gap-3.5 animate-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/10 gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[18px]">hub</span>
                  </div>
                  <div className="min-w-0">
                    <h3
                      id="collapsed-workspace-modal-title"
                      className="font-semibold text-white text-sm truncate"
                    >
                      Cambiar Zona de Trabajo
                    </h3>
                    <p className="text-[11px] text-slate-400 truncate">
                      Selecciona un espacio o crea uno nuevo
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowWorkspaceMenu(false)}
                  className="min-h-[36px] min-w-[36px] text-slate-400 hover:text-white hover:bg-white/[0.06] rounded-xl flex items-center justify-center transition-colors shrink-0"
                  aria-label="Cerrar selector de zona de trabajo"
                >
                  <span className="material-symbols-outlined text-[19px]">close</span>
                </button>
              </div>

              <div className="space-y-1.5 max-h-[55vh] overflow-y-auto pr-0.5">
                {workspaces.map((ws) => {
                  const isSelected = ws.id === currentWorkspace.id;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => {
                        if (onSelectWorkspace) onSelectWorkspace(ws);
                        setShowWorkspaceMenu(false);
                      }}
                      className={`w-full p-3 rounded-xl text-left transition-all flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'bg-indigo-500/20 text-indigo-100 font-semibold border border-indigo-400/45 shadow-sm'
                          : 'bg-[#0a0e17] text-slate-200 hover:bg-[#1a233a] border border-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className={`w-8 h-8 rounded-lg ${ws.iconBg} flex items-center justify-center font-bold text-xs shrink-0`}>
                          {ws.id === 'ws-core' ? 'c' : ws.iconLetter}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="truncate text-xs sm:text-sm font-semibold text-white">{ws.name}</span>
                          <span className="text-[11px] text-slate-400 truncate">{ws.subtitle}</span>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        {!ws.isCowork ? (
                          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px]">
                            Solo
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono text-[10px]">
                            Cowork
                          </span>
                        )}
                        {isSelected && <span className="w-2 h-2 rounded-full bg-indigo-400"></span>}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setShowNewWorkspaceModal(true);
                    setShowWorkspaceMenu(false);
                  }}
                  className="w-full min-h-[40px] p-2.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 font-semibold text-xs flex items-center justify-center gap-2 transition-colors border border-indigo-500/30"
                >
                  <span className="material-symbols-outlined text-[18px]">add_circle</span>
                  <span>Crear nueva zona de trabajo</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Modal para Crear Nueva Zona de Trabajo (Portal al body para funcionar también con sidebar colapsado) */}
      {showNewWorkspaceModal && typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-surface-container-lowest/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowNewWorkspaceModal(false)}
          >
            <div
              className="w-full max-w-md bg-surface-container-low rounded-xl p-space-lg shadow-2xl border border-outline-variant/30 flex flex-col gap-space-md animate-fade-in"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center font-bold">
                    +
                  </span>
                  <h3 className="font-headline-md text-title-md text-on-surface font-semibold">
                    Crear Nueva Zona de Trabajo
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewWorkspaceModal(false)}
                  className="text-outline hover:text-on-surface p-1 rounded"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>

              <form onSubmit={handleCreateWorkspaceSubmit} className="space-y-space-md">
                <div className="space-y-1">
                  <label className="font-label-sm text-label-sm uppercase text-outline">Nombre de la Zona</label>
                  <input
                    type="text"
                    required
                    placeholder="ej. Arquitectura & Research"
                    value={newWsName}
                    onChange={(e) => setNewWsName(e.target.value)}
                    className="w-full bg-surface-container-lowest text-on-surface px-space-md py-2 rounded-lg border border-outline-variant/30 focus:border-primary outline-none font-body-md text-body-md"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-label-sm text-label-sm uppercase text-outline">Subtítulo o Propósito</label>
                  <input
                    type="text"
                    placeholder="ej. Investigación aislada sin colaboradores"
                    value={newWsSubtitle}
                    onChange={(e) => setNewWsSubtitle(e.target.value)}
                    className="w-full bg-surface-container-lowest text-on-surface px-space-md py-2 rounded-lg border border-outline-variant/30 focus:border-primary outline-none font-body-md text-body-md"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-label-sm text-label-sm uppercase text-outline">Tipo de Zona</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setNewWsIsCowork(false)}
                      className={`p-2.5 rounded-lg border text-left flex flex-col gap-1 transition-all ${
                        !newWsIsCowork
                          ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300 font-semibold shadow-sm'
                          : 'border-outline-variant/20 bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px]">person</span>
                        <span className="text-xs">Espacio Personal</span>
                      </div>
                      <span className="text-[10px] opacity-75">Modo Solo (No Cowork)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setNewWsIsCowork(true)}
                      className={`p-2.5 rounded-lg border text-left flex flex-col gap-1 transition-all ${
                        newWsIsCowork
                          ? 'border-primary/50 bg-primary-container/20 text-primary font-semibold shadow-sm'
                          : 'border-outline-variant/20 bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px]">groups</span>
                        <span className="text-xs">Zona Cowork</span>
                      </div>
                      <span className="text-[10px] opacity-75">Colaborativo multiusuario</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewWorkspaceModal(false)}
                    className="px-space-md py-2 rounded-lg bg-surface-container-high text-on-surface hover:bg-surface-container-highest font-label-md text-label-md"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-space-md py-2 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold hover:bg-primary-fixed hover:text-on-primary-fixed shadow-md"
                  >
                    Crear Zona
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
