import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ScreenId, Workspace } from '../types';
import { Badge, Button, Input, Modal } from './ui';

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
      {coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{ top: coords.top, left: coords.left }}
            className="fixed -translate-y-1/2 px-3 py-1.5 bg-surface-container-high text-on-surface text-xs font-semibold rounded-lg shadow-2xl border border-outline-variant/40 whitespace-nowrap z-[9999] pointer-events-none flex items-center gap-2"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>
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
    iconBg: 'bg-primary text-on-primary',
    isCowork: true,
    badge: 'Cowork Activo',
  },
  workspaces = [],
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
    if (!showWorkspaceMenu && !isMobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowWorkspaceMenu(false);
        onCloseMobile?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showWorkspaceMenu, isMobileOpen, onCloseMobile]);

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
        { path: 'asistente-ia', label: 'Asistente IA', icon: 'auto_awesome' },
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
      iconBg: newWsIsCowork ? 'bg-primary-container text-on-primary-container' : 'bg-warning-container text-on-warning-container',
      isCowork: newWsIsCowork,
      badge: newWsIsCowork ? 'Cowork' : 'Solo Focus',
    };

    onCreateWorkspace?.(newWs);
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
          className="fixed inset-0 bg-surface-container-lowest/70 backdrop-blur-sm z-40 lg:hidden"
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Navegación principal"
        className={`fixed left-0 top-0 h-full w-64 ${
          effectiveCollapsed ? 'lg:w-16' : 'lg:w-64'
        } ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } bg-sidebar z-50 flex flex-col justify-between border-r border-outline-variant/25 transition-all duration-200 overflow-x-hidden shadow-2xl lg:shadow-none`}
      >
        <div className="flex flex-col min-h-0 flex-1 overflow-y-auto">
          {/* Logo Header */}
          <div
            className={`h-16 ${
              effectiveCollapsed ? 'lg:px-2 lg:justify-center px-4 justify-between' : 'px-4 justify-between'
            } flex items-center bg-sidebar border-b border-outline-variant/20 shrink-0 relative`}
          >
            {!effectiveCollapsed ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('dashboard');
                    onCloseMobile?.();
                  }}
                  className="flex items-center gap-2.5 cursor-pointer group overflow-hidden text-left"
                >
                  <div className="w-7 h-7 rounded-lg bg-primary text-on-primary flex items-center justify-center group-hover:opacity-90 transition-opacity shrink-0">
                    <span className="material-symbols-outlined text-[17px]">hub</span>
                  </div>
                  <span className="font-headline-md text-[15px] text-on-surface tracking-tight font-semibold truncate">
                    NexusBoard
                  </span>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  {onToggleCollapse && (
                    <button
                      type="button"
                      onClick={onToggleCollapse}
                      className="hidden lg:flex p-1.5 rounded-lg text-outline hover:text-on-surface hover:bg-surface-container transition-colors shrink-0 cursor-pointer"
                      title="Colapsar barra lateral"
                      aria-label="Colapsar barra lateral"
                    >
                      <span className="material-symbols-outlined text-[18px]">dock_to_right</span>
                    </button>
                  )}
                  {onCloseMobile && (
                    <button
                      type="button"
                      onClick={onCloseMobile}
                      className="lg:hidden min-w-[44px] min-h-[44px] rounded-lg text-outline hover:text-on-surface hover:bg-surface-container flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                      title="Cerrar menú"
                      aria-label="Cerrar menú"
                    >
                      <span className="material-symbols-outlined text-[20px]">close</span>
                    </button>
                  )}
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => (onToggleCollapse ? onToggleCollapse() : onNavigate('dashboard'))}
                className="w-9 h-9 rounded-lg bg-primary text-on-primary hover:opacity-90 flex items-center justify-center cursor-pointer transition-opacity"
                title="Expandir barra lateral"
                aria-label="Expandir barra lateral"
              >
                <span className="material-symbols-outlined text-[18px]">hub</span>
              </button>
            )}
          </div>

          {/* Workspace Selector */}
          <div className={`${effectiveCollapsed ? 'p-2' : 'p-3'} border-b border-outline-variant/20 relative`}>
            {!effectiveCollapsed ? (
              <button
                className="w-full min-h-[44px] flex items-center justify-between p-2.5 rounded-xl bg-surface-container-low hover:bg-surface-container transition-all text-left border border-outline-variant/35 shadow-sm group cursor-pointer"
                type="button"
                onClick={() => setShowWorkspaceMenu(!showWorkspaceMenu)}
                title="Cambiar zona de trabajo"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <div
                    className={`w-8 h-8 rounded-lg ${currentWorkspace.iconBg || 'bg-primary text-on-primary'} flex items-center justify-center font-bold text-sm shadow-sm shrink-0`}
                  >
                    {currentWorkspace.iconLetter}
                  </div>
                  <div className="flex flex-col overflow-hidden">
                    <span className="text-[13px] font-semibold text-on-surface tracking-tight truncate group-hover:text-primary transition-colors">
                      {currentWorkspace.name}
                    </span>
                    <span className="text-[11px] text-outline font-normal truncate">
                      {currentWorkspace.subtitle}
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[18px] text-outline group-hover:text-on-surface shrink-0">
                  unfold_more
                </span>
              </button>
            ) : (
              <SidebarTooltip text={currentWorkspace.name} isCollapsed={effectiveCollapsed}>
                <button
                  className="w-full flex items-center justify-center p-2 rounded-xl bg-surface-container-low hover:bg-surface-container transition-all border border-outline-variant/35 shadow-sm cursor-pointer"
                  type="button"
                  aria-label="Cambiar zona de trabajo"
                  onClick={() => setShowWorkspaceMenu(!showWorkspaceMenu)}
                >
                  <div
                    className={`w-8 h-8 rounded-lg ${currentWorkspace.iconBg || 'bg-primary text-on-primary'} flex items-center justify-center font-bold text-sm shadow-sm shrink-0`}
                  >
                    {currentWorkspace.iconLetter}
                  </div>
                </button>
              </SidebarTooltip>
            )}

            {/* Expanded Inline Workspace Menu */}
            {showWorkspaceMenu && !effectiveCollapsed && (
              <div className="absolute top-full left-3 right-3 mt-1.5 rounded-2xl bg-surface-container-high/98 backdrop-blur-xl shadow-2xl border border-outline-variant/40 p-2.5 flex flex-col gap-1.5 z-[999] text-xs">
                <div className="px-2.5 py-1.5 text-outline font-mono text-[11px] uppercase font-semibold flex items-center justify-between border-b border-outline-variant/25 mb-0.5">
                  <span>Zonas de Trabajo</span>
                  <span className="text-[11px] text-primary">Nexus Mesh</span>
                </div>

                <div className="space-y-1">
                  {workspaces.map((ws) => {
                    const isSelected = ws.id === currentWorkspace.id;
                    return (
                      <button
                        key={ws.id}
                        type="button"
                        onClick={() => {
                          onSelectWorkspace?.(ws);
                          setShowWorkspaceMenu(false);
                        }}
                        className={`w-full p-2.5 rounded-xl text-left transition-all flex items-center justify-between cursor-pointer ${
                          isSelected
                            ? 'bg-primary-container text-on-primary-container font-semibold border border-primary/40 shadow-sm'
                            : 'bg-surface-container-low text-on-surface hover:bg-surface-container border border-outline-variant/25'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 overflow-hidden">
                          <div className={`w-7 h-7 rounded-lg ${ws.iconBg} flex items-center justify-center font-bold text-xs shrink-0`}>
                            {ws.iconLetter}
                          </div>
                          <div className="flex flex-col overflow-hidden">
                            <span className="truncate text-xs font-semibold">{ws.name}</span>
                            <span className="text-[11px] text-outline truncate">{ws.subtitle}</span>
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center gap-1.5 pl-2">
                          <Badge variant={ws.isCowork ? 'primary' : 'warning'}>
                            {ws.isCowork ? 'Cowork' : 'Solo'}
                          </Badge>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-1.5 mt-1 border-t border-outline-variant/25">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon="add_circle"
                    className="w-full"
                    onClick={() => {
                      setShowNewWorkspaceModal(true);
                      setShowWorkspaceMenu(false);
                    }}
                  >
                    Crear nueva zona
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Nav Groups */}
          <div className={`${effectiveCollapsed ? 'px-2 py-2' : 'px-3 py-3'} flex flex-col gap-4`}>
            <nav className="flex flex-col gap-4">
              {navGroups.map((group, groupIdx) => (
                <div key={group.subtitle} className="flex flex-col gap-1">
                  {!effectiveCollapsed ? (
                    <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-outline mb-0.5 select-none">
                      {group.subtitle}
                    </p>
                  ) : (
                    groupIdx > 0 && <div className="mx-2 my-1 border-t border-outline-variant/20" />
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
                          className={`rounded-lg transition-colors flex items-center w-full min-h-[44px] sm:min-h-[38px] ${
                            effectiveCollapsed ? 'justify-center p-2.5' : 'px-2.5 py-2 justify-between'
                          } ${
                            isActive
                              ? 'bg-primary-container/75 text-on-primary-container border-l-2 border-primary font-semibold'
                              : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface font-medium text-[13px]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`material-symbols-outlined text-[19px] shrink-0 ${
                                isActive ? 'text-primary' : 'text-on-surface-variant'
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
            </nav>
          </div>
        </div>

        {/* Bottom Footer: Mi Perfil & Configuración */}
        <div className={`${effectiveCollapsed ? 'p-2' : 'p-3'} flex flex-col gap-1 bg-sidebar-footer border-t border-outline-variant/20 shrink-0`}>
          <nav className="flex flex-col gap-1">
            <SidebarTooltip text="Mi Perfil" isCollapsed={effectiveCollapsed}>
              <a
                className={`rounded-lg transition-colors text-[13px] font-medium flex items-center w-full min-h-[44px] sm:min-h-[38px] ${
                  effectiveCollapsed ? 'justify-center p-2.5' : 'px-2.5 py-2 justify-between'
                } ${
                  currentScreen === 'profile'
                    ? 'bg-primary-container/75 text-on-primary-container border-l-2 border-primary font-semibold'
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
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
                  <span className={`material-symbols-outlined text-[19px] shrink-0 ${currentScreen === 'profile' ? 'text-primary' : 'text-on-surface-variant'}`}>
                    person
                  </span>
                  {!effectiveCollapsed && <span>Mi Perfil</span>}
                </div>
              </a>
            </SidebarTooltip>

            <SidebarTooltip text="Configuración" isCollapsed={effectiveCollapsed}>
              <a
                className={`rounded-lg transition-colors text-[13px] font-medium flex items-center w-full min-h-[44px] sm:min-h-[38px] ${
                  effectiveCollapsed ? 'justify-center p-2.5' : 'px-2.5 py-2 justify-between'
                } ${
                  currentScreen === 'settings'
                    ? 'bg-primary-container/75 text-on-primary-container border-l-2 border-primary font-semibold'
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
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
                  <span className={`material-symbols-outlined text-[19px] shrink-0 ${currentScreen === 'settings' ? 'text-primary' : 'text-on-surface-variant'}`}>
                    settings
                  </span>
                  {!effectiveCollapsed && <span>Configuración</span>}
                </div>
              </a>
            </SidebarTooltip>
          </nav>
        </div>
      </aside>

      {/* Collapsed Sidebar Workspace Floating Selector */}
      <Modal
        open={showWorkspaceMenu && effectiveCollapsed}
        onClose={() => setShowWorkspaceMenu(false)}
        title="Cambiar Zona de Trabajo"
        subtitle="Selecciona un espacio o crea uno nuevo"
        icon="hub"
        maxWidthClass="sm:max-w-md"
        footer={
          <Button
            variant="secondary"
            size="sm"
            icon="add_circle"
            className="w-full"
            onClick={() => {
              setShowNewWorkspaceModal(true);
              setShowWorkspaceMenu(false);
            }}
          >
            Crear nueva zona de trabajo
          </Button>
        }
      >
        <div className="space-y-2">
          {workspaces.map((ws) => {
            const isSelected = ws.id === currentWorkspace.id;
            return (
              <button
                key={ws.id}
                type="button"
                onClick={() => {
                  onSelectWorkspace?.(ws);
                  setShowWorkspaceMenu(false);
                }}
                className={`w-full p-3 rounded-xl text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                  isSelected
                    ? 'bg-primary-container text-on-primary-container font-semibold border border-primary/45 shadow-sm'
                    : 'bg-surface-container text-on-surface hover:bg-surface-container-high border border-outline-variant/25'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className={`w-8 h-8 rounded-lg ${ws.iconBg} flex items-center justify-center font-bold text-xs shrink-0`}>
                    {ws.iconLetter}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="truncate text-xs sm:text-sm font-semibold">{ws.name}</span>
                    <span className="text-[11px] text-outline truncate">{ws.subtitle}</span>
                  </div>
                </div>
                <Badge variant={ws.isCowork ? 'primary' : 'warning'}>
                  {ws.isCowork ? 'Cowork' : 'Solo'}
                </Badge>
              </button>
            );
          })}
        </div>
      </Modal>

      {/* New Workspace Modal */}
      <Modal
        open={showNewWorkspaceModal}
        onClose={() => setShowNewWorkspaceModal(false)}
        title="Crear Nueva Zona de Trabajo"
        icon="add_business"
        maxWidthClass="sm:max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowNewWorkspaceModal(false)}>
              Cancelar
            </Button>
            <Button type="submit" form="new-workspace-form" variant="primary">
              Crear Zona
            </Button>
          </>
        }
      >
        <form id="new-workspace-form" onSubmit={handleCreateWorkspaceSubmit} className="space-y-4">
          <Input
            label="Nombre de la Zona"
            required
            placeholder="ej. Arquitectura & Research"
            value={newWsName}
            onChange={(e) => setNewWsName(e.target.value)}
          />
          <Input
            label="Subtítulo o Propósito"
            placeholder="ej. Investigación aislada sin colaboradores"
            value={newWsSubtitle}
            onChange={(e) => setNewWsSubtitle(e.target.value)}
          />
          <div className="space-y-1.5">
            <span className="font-label-sm text-label-sm uppercase text-on-surface-variant font-semibold tracking-wider">
              Tipo de Zona
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setNewWsIsCowork(false)}
                className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                  !newWsIsCowork
                    ? 'border-success/50 bg-success-container text-on-success-container font-semibold'
                    : 'border-outline-variant/35 bg-surface-container text-on-surface-variant'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">person</span>
                  <span className="text-xs">Espacio Personal</span>
                </div>
                <span className="text-[11px] opacity-80">Modo Solo (No Cowork)</span>
              </button>

              <button
                type="button"
                onClick={() => setNewWsIsCowork(true)}
                className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                  newWsIsCowork
                    ? 'border-primary/50 bg-primary-container text-on-primary-container font-semibold'
                    : 'border-outline-variant/35 bg-surface-container text-on-surface-variant'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">groups</span>
                  <span className="text-xs">Zona Cowork</span>
                </div>
                <span className="text-[11px] opacity-80">Colaborativo multiusuario</span>
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </>
  );
};
