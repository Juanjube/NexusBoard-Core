import React, { useEffect, useRef, useState } from 'react';
import { PresenceStatus, ScreenId, UserProfile, Workspace } from '../types';
import { PRESENCE_OPTIONS, getPresenceMeta } from '../utils/presence';
import { Button, Input, Modal, Tabs } from '../components/ui';
import { useToast } from '../contexts/ToastContext';

interface ProfileScreenProps {
  user: UserProfile;
  onUpdateUser: (updated: UserProfile) => void;
  onNavigate: (screen: ScreenId) => void;
  currentWorkspace?: Workspace;
  teamMembersCount?: number;
}

type EditProfileTab = 'appearance' | 'details' | 'password';

const STATUS_NOTE_PRESETS = [
  'Trabajando en Kanban',
  'En reunión',
  'No molestar hasta las 4 PM',
];

const BANNER_PRESETS: Array<{ id: string; label: string; gradient: string }> = [
  {
    id: 'violet-emerald',
    label: 'Nebulosa Violeta',
    gradient:
      'linear-gradient(135deg, rgba(128,131,255,0.45) 0%, rgba(30,27,75,0.85) 55%, rgba(78,222,163,0.32) 100%)',
  },
  {
    id: 'emerald-teal',
    label: 'Aurora Esmeralda',
    gradient:
      'linear-gradient(135deg, rgba(16,185,129,0.42) 0%, rgba(15,23,42,0.92) 60%, rgba(56,189,248,0.32) 100%)',
  },
  {
    id: 'indigo-slate',
    label: 'Medianoche Índigo',
    gradient:
      'linear-gradient(135deg, rgba(79,70,229,0.5) 0%, rgba(15,23,42,0.95) 65%, rgba(168,85,247,0.35) 100%)',
  },
  {
    id: 'graphite-minimal',
    label: 'Obsidiana Minimal',
    gradient:
      'linear-gradient(135deg, rgba(51,65,85,0.55) 0%, rgba(11,19,38,0.98) 65%, rgba(99,102,241,0.28) 100%)',
  },
  {
    id: 'dual-prism',
    label: 'Prisma Dual',
    gradient:
      'linear-gradient(120deg, rgba(192,193,255,0.35) 0%, rgba(47,58,163,0.6) 48%, rgba(0,136,93,0.45) 100%)',
  },
];

const AVATAR_COLORS = ['#3B82F6', '#8083FF', '#10B981', '#EC4899', '#F59E0B', '#8B5CF6'];

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'US';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  user,
  onUpdateUser,
  onNavigate,
  currentWorkspace,
  teamMembersCount = 4,
}) => {
  const { showToast } = useToast();
  const initialAvatarRef = useRef<string>(user.avatarUrl);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<EditProfileTab>('appearance');

  // Draft state inside Edit Modal
  const [draftUsername, setDraftUsername] = useState(user.username);
  const [draftEmail, setDraftEmail] = useState(user.email);
  const [draftTeamRole, setDraftTeamRole] = useState(user.teamRole);
  const [draftTeamName, setDraftTeamName] = useState(user.teamName);
  const [draftAvatarUrl, setDraftAvatarUrl] = useState(user.avatarUrl);
  const [draftAvatarColor, setDraftAvatarColor] = useState(user.avatarColor);
  const [draftBannerUrl, setDraftBannerUrl] = useState(user.bannerUrl || '');
  const [draftBannerGradient, setDraftBannerGradient] = useState(
    user.bannerGradient || BANNER_PRESETS[0].gradient
  );

  // Password fields inside Edit Modal
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);

  const [modalError, setModalError] = useState<string | null>(null);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  // Interactive Slack/Discord-style presence & status note state
  const [isPresenceMenuOpen, setIsPresenceMenuOpen] = useState(false);
  const [statusMessageDraft, setStatusMessageDraft] = useState(
    user.statusMessage || ''
  );

  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const bannerFileInputRef = useRef<HTMLInputElement | null>(null);
  const presenceContainerRef = useRef<HTMLDivElement | null>(null);

  const userPresence = getPresenceMeta(user.presenceStatus);

  useEffect(() => {
    setAvatarLoadError(false);
  }, [user.avatarUrl]);

  useEffect(() => {
    setStatusMessageDraft(user.statusMessage || '');
  }, [user.statusMessage]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isPresenceMenuOpen) {
        setIsPresenceMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPresenceMenuOpen]);

  useEffect(() => {
    if (!isPresenceMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        presenceContainerRef.current &&
        !presenceContainerRef.current.contains(e.target as Node)
      ) {
        setIsPresenceMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isPresenceMenuOpen]);

  const handleSelectPresence = (nextStatus: PresenceStatus) => {
    onUpdateUser({
      ...user,
      presenceStatus: nextStatus,
    });
    const meta = getPresenceMeta(nextStatus);
    showToast(`Estado actualizado a: ${meta.label}`, 'info');
  };

  const handleSaveStatusMessage = (value?: string) => {
    const nextMessage = (value !== undefined ? value : statusMessageDraft).trim();
    setStatusMessageDraft(nextMessage);
    onUpdateUser({
      ...user,
      presenceStatus: user.presenceStatus || 'available',
      statusMessage: nextMessage,
    });
    showToast(
      nextMessage ? 'Mensaje de estado actualizado.' : 'Mensaje de estado eliminado.',
      'success'
    );
  };

  const handleClearStatusMessage = () => {
    setStatusMessageDraft('');
    onUpdateUser({
      ...user,
      presenceStatus: user.presenceStatus || 'available',
      statusMessage: '',
    });
    showToast('Mensaje de estado eliminado.', 'info');
  };

  const openEditModal = (tab: EditProfileTab = 'appearance') => {
    setDraftUsername(user.username);
    setDraftEmail(user.email);
    setDraftTeamRole(user.teamRole);
    setDraftTeamName(user.teamName);
    setDraftAvatarUrl(user.avatarUrl);
    setDraftAvatarColor(user.avatarColor);
    setDraftBannerUrl(user.bannerUrl || '');
    setDraftBannerGradient(user.bannerGradient || BANNER_PRESETS[0].gradient);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setModalError(null);
    setActiveTab(tab);
    setIsEditModalOpen(true);
  };

  const handleUploadAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setModalError('Por favor selecciona un archivo de imagen válido (PNG, JPG, WebP o SVG).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftAvatarUrl(reader.result);
        setModalError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadBannerFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setModalError('Por favor selecciona una imagen válida para el banner.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftBannerUrl(reader.result);
        setModalError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfileModal = (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    const cleanName = draftUsername.trim();
    const cleanEmail = draftEmail.trim();
    const cleanRole = draftTeamRole.trim();
    const cleanTeam = draftTeamName.trim();

    if (!cleanName) {
      setActiveTab('details');
      setModalError('El nombre no puede estar vacío.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!cleanEmail || !emailRegex.test(cleanEmail)) {
      setActiveTab('details');
      setModalError('Ingresa un correo electrónico válido.');
      return;
    }

    const hasPwdInput =
      currentPassword.trim().length > 0 ||
      newPassword.trim().length > 0 ||
      confirmPassword.trim().length > 0;

    if (hasPwdInput) {
      if (!currentPassword.trim()) {
        setActiveTab('password');
        setModalError('Ingresa tu contraseña actual para confirmar el cambio.');
        return;
      }
      if (newPassword.length < 8) {
        setActiveTab('password');
        setModalError('La nueva contraseña debe tener al menos 8 caracteres.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setActiveTab('password');
        setModalError('La confirmación no coincide con la nueva contraseña.');
        return;
      }
    }

    onUpdateUser({
      ...user,
      username: cleanName,
      email: cleanEmail,
      teamRole: cleanRole || user.teamRole,
      teamName: cleanTeam || user.teamName,
      avatarUrl: draftAvatarUrl,
      avatarColor: draftAvatarColor,
      avatarLetter: getInitials(cleanName),
      bannerUrl: draftBannerUrl || undefined,
      bannerGradient: draftBannerGradient,
    });

    setIsEditModalOpen(false);
    showToast(
      hasPwdInput
        ? 'Perfil y contraseña actualizados correctamente en toda la interfaz.'
        : 'Perfil actualizado y sincronizado correctamente en toda la interfaz.',
      'success'
    );
  };

  const activeBannerGradient = user.bannerGradient || BANNER_PRESETS[0].gradient;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6 pb-24 animate-fade-in">
      {/* Clean Page Header */}
      <div className="pb-5 border-b border-outline-variant/25">
        <h1 className="nx-h1 text-on-surface">
          Mi Perfil & Equipo
        </h1>
        <p className="nx-body text-outline mt-1">
          Tu identidad en el espacio de trabajo, disponibilidad en vivo y métricas de productividad.
        </p>
      </div>

      {/* Main Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Clean Profile Card (GitHub + Linear style) */}
        <div className="lg:col-span-5">
          <section className="bg-surface-container-low border border-outline-variant/30 rounded-2xl shadow-lg overflow-hidden">
            {/* Clean Banner (No overlaid buttons) */}
            <div
              className="relative h-28 sm:h-32 w-full bg-surface-container overflow-hidden"
              style={
                !user.bannerUrl
                  ? { backgroundImage: activeBannerGradient }
                  : undefined
              }
            >
              {user.bannerUrl && (
                <img
                  src={user.bannerUrl}
                  alt="Banner de perfil"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-surface-container-low/70 via-transparent to-transparent pointer-events-none" />
            </div>

            {/* Avatar at bottom-left edge of banner + Pencil button + Identity + Single Presence Selector */}
            <div className="px-5 sm:px-6 pb-6" ref={presenceContainerRef}>
              <div className="relative -mt-12 mb-4 flex items-end gap-2.5">
                <div className="relative shrink-0">
                  {user.avatarUrl && !avatarLoadError ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.username}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarLoadError(true)}
                      className="w-24 h-24 rounded-full object-cover ring-4 ring-surface-container-low shadow-xl bg-surface"
                    />
                  ) : (
                    <div
                      className="w-24 h-24 rounded-full flex items-center justify-center text-white text-2xl font-bold ring-4 ring-surface-container-low shadow-xl"
                      style={{ backgroundColor: user.avatarColor }}
                    >
                      {user.avatarLetter}
                    </div>
                  )}

                  <span
                    className={`absolute bottom-1 right-1 w-4 h-4 rounded-full ${userPresence.dotClass} ring-4 ring-surface-container-low`}
                    title={userPresence.label}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => openEditModal('appearance')}
                  className="mb-1 min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] w-9 h-9 rounded-full bg-primary hover:opacity-95 text-on-primary border-2 border-surface-container-low shadow-lg flex items-center justify-center transition-all active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  title="Editar perfil"
                  aria-label="Editar perfil"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    edit
                  </span>
                </button>
              </div>

              {/* Identity */}
              <div className="space-y-1">
                <h2 className="nx-h2 text-on-surface truncate">
                  {user.username}
                </h2>
                <p className="text-sm font-medium text-primary truncate">
                  {user.teamRole}
                </p>
                <div className="flex items-center gap-1.5 text-xs text-outline pt-0.5 min-w-0">
                  <span className="material-symbols-outlined text-[15px] text-tertiary shrink-0" aria-hidden="true">
                    workspaces
                  </span>
                  <span className="truncate">{user.teamName}</span>
                </div>
              </div>

              {/* Single Interactive Presence Selector */}
              <div className="mt-4 pt-4 border-t border-outline-variant/25 space-y-2.5">
                <div className="flex items-stretch gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPresenceMenuOpen((prev) => !prev)}
                    aria-expanded={isPresenceMenuOpen}
                    className={`flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                      isPresenceMenuOpen
                        ? 'bg-surface-container border-primary/60 ring-2 ring-primary/20'
                        : 'bg-surface-container-lowest hover:bg-surface-container border-outline-variant/35 hover:border-outline-variant/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${userPresence.dotClass} shrink-0 ring-4 ${userPresence.ringClass}`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs font-semibold text-on-surface whitespace-nowrap">
                            {userPresence.label}
                          </span>
                          {user.statusMessage && (
                            <span className="text-xs text-outline truncate">
                              · {user.statusMessage}
                            </span>
                          )}
                        </div>
                        {!user.statusMessage && (
                          <span className="text-[11px] text-outline block truncate">
                            Añadir nota de estado o cambiar disponibilidad...
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="material-symbols-outlined text-[18px] text-outline shrink-0" aria-hidden="true">
                      {isPresenceMenuOpen ? 'expand_less' : 'expand_more'}
                    </span>
                  </button>

                  {user.statusMessage && (
                    <button
                      type="button"
                      onClick={handleClearStatusMessage}
                      className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-surface-container hover:bg-danger-container text-outline hover:text-danger border border-outline-variant/35 hover:border-danger/35 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                      title="Limpiar mensaje de estado"
                      aria-label="Limpiar mensaje de estado"
                    >
                      <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                        close
                      </span>
                    </button>
                  )}
                </div>

                {/* Expandable Slack/Discord-Style Presence & Status Note Selector */}
                {isPresenceMenuOpen && (
                  <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/40 shadow-2xl p-3.5 space-y-3.5 animate-fade-in">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-on-surface flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                          sensors
                        </span>
                        <span>Estado de disponibilidad</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsPresenceMenuOpen(false)}
                        className="text-[11px] text-outline hover:text-on-surface px-2 py-1 rounded cursor-pointer"
                      >
                        Cerrar
                      </button>
                    </div>

                    <div className="space-y-1">
                      {PRESENCE_OPTIONS.map((opt) => {
                        const isSelected =
                          (user.presenceStatus || 'available') === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSelectPresence(opt.id)}
                            className={`w-full min-h-[44px] px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-2.5 transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-primary-container/35 border-primary/50 shadow-sm'
                                : 'bg-transparent border-transparent hover:bg-surface-container hover:border-outline-variant/30'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-2.5 h-2.5 rounded-full ${opt.dotClass} shrink-0`}
                              />
                              <span
                                className={`material-symbols-outlined text-[16px] shrink-0 ${opt.textClass}`}
                                aria-hidden="true"
                              >
                                {opt.icon}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-on-surface truncate">
                                  {opt.label}
                                </div>
                                <div className="text-[11px] text-outline truncate">
                                  {opt.description}
                                </div>
                              </div>
                            </div>
                            {isSelected && (
                              <span className="material-symbols-outlined text-[16px] text-primary shrink-0" aria-hidden="true">
                                check
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-3 border-t border-outline-variant/25 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="profile-status-note-input"
                          className="text-xs font-semibold text-on-surface-variant"
                        >
                          Mensaje de estado opcional
                        </label>
                        <span className="text-[11px] font-mono text-outline tabular-nums">
                          {statusMessageDraft.length}/60
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch gap-2">
                        <div className="flex-1 min-w-0">
                          <Input
                            id="profile-status-note-input"
                            maxLength={60}
                            value={statusMessageDraft}
                            onChange={(e) => setStatusMessageDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveStatusMessage();
                              }
                            }}
                            placeholder="Ej. Trabajando en Kanban..."
                          />
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleSaveStatusMessage()}
                          >
                            Guardar
                          </Button>

                          {(statusMessageDraft.trim().length > 0 ||
                            Boolean(user.statusMessage)) && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={handleClearStatusMessage}
                            >
                              Limpiar
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {STATUS_NOTE_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => handleSaveStatusMessage(preset)}
                            className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] border transition-colors cursor-pointer ${
                              user.statusMessage === preset
                                ? 'bg-primary-container/60 text-primary border-primary/40 font-medium'
                                : 'bg-surface-container hover:bg-surface-container-high text-outline hover:text-on-surface border-outline-variant/30'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Productivity Metrics & Compact Workspace/Account Block */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-surface-container-low border border-outline-variant/30 rounded-2xl p-5 sm:p-6 shadow-md space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="nx-h3 text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                  monitoring
                </span>
                <span>Estadísticas de Productividad</span>
              </h3>
              <span className="text-xs text-outline">Sprint 42 · En curso</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 items-stretch">
              <div className="h-full min-h-[108px] bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/25 flex flex-col justify-between gap-2 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-outline truncate">
                    Tareas Completadas
                  </span>
                  <span className="material-symbols-outlined text-[16px] text-success shrink-0" aria-hidden="true">
                    task_alt
                  </span>
                </div>
                <span className="text-2xl sm:text-3xl font-bold text-on-surface tabular-nums">
                  {user.stats.tasksCompleted}
                </span>
              </div>

              <div className="h-full min-h-[108px] bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/25 flex flex-col justify-between gap-2 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-outline truncate">
                    Pizarrones / Boards
                  </span>
                  <span className="material-symbols-outlined text-[16px] text-primary shrink-0" aria-hidden="true">
                    dashboard
                  </span>
                </div>
                <span className="text-2xl sm:text-3xl font-bold text-on-surface tabular-nums">
                  {user.stats.boardsCreated}
                </span>
              </div>

              <div className="h-full min-h-[108px] bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/25 flex flex-col justify-between gap-2 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-outline truncate">
                    Eventos de Agenda
                  </span>
                  <span className="material-symbols-outlined text-[16px] text-info shrink-0" aria-hidden="true">
                    event
                  </span>
                </div>
                <span className="text-2xl sm:text-3xl font-bold text-on-surface tabular-nums">
                  {user.stats.upcomingEvents}
                </span>
              </div>

              <div className="h-full min-h-[108px] bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/25 flex flex-col justify-between gap-2 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-outline truncate">
                    Horas de Focus
                  </span>
                  <span className="material-symbols-outlined text-[16px] text-warning shrink-0" aria-hidden="true">
                    schedule
                  </span>
                </div>
                <span className="text-2xl sm:text-3xl font-bold text-on-surface tabular-nums">
                  {user.stats.focusHours}
                </span>
              </div>
            </div>
          </section>

          <section className="bg-surface-container-low border border-outline-variant/30 rounded-2xl overflow-hidden shadow-md">
            <div className="px-5 sm:px-6 py-4 border-b border-outline-variant/25 flex flex-wrap items-center justify-between gap-2 bg-surface-container/50">
              <h3 className="nx-h3 text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                  badge
                </span>
                <span>Espacio de Trabajo y Cuenta</span>
              </h3>
              <Button
                variant="secondary"
                size="sm"
                icon="edit"
                onClick={() => openEditModal('details')}
              >
                Editar datos
              </Button>
            </div>

            <div className="divide-y divide-outline-variant/20 text-xs sm:text-sm">
              <div className="px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
                <span className="text-outline">Correo electrónico</span>
                <span className="font-medium text-on-surface truncate">
                  {user.email}
                </span>
              </div>
              <div className="px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
                <span className="text-outline">Modalidad del espacio</span>
                <span className="font-medium text-on-surface truncate">
                  {currentWorkspace?.isCowork !== false
                    ? 'Cowork colaborativo en vivo'
                    : 'Espacio privado · Solo Focus'}
                </span>
              </div>
              <div className="px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
                <span className="text-outline">Miembros en el proyecto</span>
                <button
                  type="button"
                  onClick={() => onNavigate('cowork-equipo')}
                  className="text-left sm:text-right font-medium text-primary hover:underline tabular-nums flex items-center gap-1 min-h-[36px] cursor-pointer"
                >
                  <span>{teamMembersCount} integrantes activos</span>
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </div>
              <div className="px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
                <span className="text-outline">Credenciales y acceso</span>
                <button
                  type="button"
                  onClick={() => openEditModal('password')}
                  className="text-left sm:text-right text-xs font-semibold text-tertiary hover:underline min-h-[36px] cursor-pointer"
                >
                  Cambiar contraseña
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Module Footer: Editar perfil & Configuración */}
      <div className="pt-5 border-t border-outline-variant/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-outline">
          Para administrar seguridad, verificación 2FA o cerrar sesión, visita Configuración.
        </p>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="primary"
            icon="edit"
            onClick={() => openEditModal('appearance')}
          >
            Editar perfil
          </Button>

          <Button
            variant="secondary"
            icon="settings"
            onClick={() => onNavigate('settings')}
          >
            Configuración
          </Button>
        </div>
      </div>

      {/* Complete Edit Profile Modal */}
      <Modal
        open={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Editar Perfil"
        subtitle="Personaliza tu foto, banner, datos de equipo y contraseña"
        icon="manage_accounts"
        maxWidthClass="sm:max-w-2xl"
      >
        <form onSubmit={handleSaveProfileModal} className="space-y-5">
          <Tabs
            activeId={activeTab}
            onChange={(id) => {
              setActiveTab(id as EditProfileTab);
              setModalError(null);
            }}
            items={[
              { id: 'appearance', label: 'Foto y Banner', icon: 'palette' },
              { id: 'details', label: 'Datos y Equipo', icon: 'badge' },
              { id: 'password', label: 'Contraseña', icon: 'lock' },
            ]}
            className="w-full"
          />

          {modalError && (
            <div className="px-4 py-3 rounded-xl bg-danger-container border border-danger/35 text-on-danger-container text-xs font-medium flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                error
              </span>
              <span>{modalError}</span>
            </div>
          )}

          {/* TAB 1: FOTO Y BANNER */}
          {activeTab === 'appearance' && (
            <div className="space-y-6">
              {/* Live Combined Preview */}
              <div className="rounded-xl border border-outline-variant/35 bg-surface-container-lowest overflow-hidden">
                <div
                  className="h-24 sm:h-28 w-full relative"
                  style={
                    !draftBannerUrl
                      ? { backgroundImage: draftBannerGradient }
                      : undefined
                  }
                >
                  {draftBannerUrl && (
                    <img
                      src={draftBannerUrl}
                      alt="Vista previa del banner"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest/80 via-transparent to-transparent" />
                  <span className="absolute top-2.5 right-3 text-[11px] font-mono text-white/90 bg-black/50 px-2 py-0.5 rounded">
                    Vista previa en vivo
                  </span>
                </div>
                <div className="px-4 pb-4 -mt-9 relative flex items-end gap-3">
                  {draftAvatarUrl ? (
                    <img
                      src={draftAvatarUrl}
                      alt="Vista previa de avatar"
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-full object-cover ring-4 ring-surface-container-lowest bg-surface shrink-0"
                    />
                  ) : (
                    <div
                      className="w-16 h-16 rounded-full flex items-center justify-center text-white text-lg font-bold ring-4 ring-surface-container-lowest shrink-0"
                      style={{ backgroundColor: draftAvatarColor }}
                    >
                      {getInitials(draftUsername)}
                    </div>
                  )}
                  <div className="min-w-0 pb-0.5">
                    <div className="text-sm font-bold text-on-surface truncate">
                      {draftUsername || 'Sin nombre'}
                    </div>
                    <div className="text-xs text-primary truncate">
                      {draftTeamRole || 'Miembro'} · {draftTeamName || 'Equipo'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Avatar Controls */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-on-surface">
                      Foto de perfil
                    </h3>
                    <p className="text-xs text-outline">
                      Sube una imagen desde tu dispositivo o usa tus iniciales con color.
                    </p>
                  </div>
                  <input
                    ref={avatarFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleUploadAvatarFile}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    variant="primary"
                    size="sm"
                    icon="upload"
                    onClick={() => avatarFileInputRef.current?.click()}
                  >
                    Subir foto
                  </Button>

                  {draftAvatarUrl && (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon="delete_outline"
                      onClick={() => setDraftAvatarUrl('')}
                    >
                      Quitar foto
                    </Button>
                  )}

                  {initialAvatarRef.current &&
                    draftAvatarUrl !== initialAvatarRef.current && (
                      <Button
                        variant="ghost"
                        size="sm"
                        icon="restart_alt"
                        onClick={() => setDraftAvatarUrl(initialAvatarRef.current)}
                      >
                        Restaurar original
                      </Button>
                    )}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <span className="text-xs text-outline mr-1">
                    Color de iniciales:
                  </span>
                  {AVATAR_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setDraftAvatarColor(hex)}
                      className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${
                        draftAvatarColor === hex
                          ? 'scale-110 border-on-surface ring-2 ring-primary/50'
                          : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Color ${hex}`}
                    />
                  ))}
                </div>
              </div>

              {/* Banner Controls */}
              <div className="pt-5 border-t border-outline-variant/25 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-on-surface">
                      Banner de portada
                    </h3>
                    <p className="text-xs text-outline">
                      Sube una imagen propia o elige un degradado preconfigurado.
                    </p>
                  </div>
                  <input
                    ref={bannerFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleUploadBannerFile}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon="add_photo_alternate"
                      onClick={() => bannerFileInputRef.current?.click()}
                    >
                      Subir banner
                    </Button>
                    {draftBannerUrl && (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setDraftBannerUrl('')}
                      >
                        Quitar imagen
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {BANNER_PRESETS.map((preset) => {
                    const isSelected =
                      !draftBannerUrl &&
                      draftBannerGradient === preset.gradient;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setDraftBannerUrl('');
                          setDraftBannerGradient(preset.gradient);
                        }}
                        className={`group rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-primary ring-2 ring-primary/40'
                            : 'border-outline-variant/40 hover:border-outline-variant/80'
                        }`}
                      >
                        <div
                          className="h-11 w-full"
                          style={{ backgroundImage: preset.gradient }}
                        />
                        <div className="px-2 py-1.5 bg-surface-container-lowest text-[11px] font-medium text-on-surface-variant truncate">
                          {preset.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DATOS PERSONALES Y EQUIPO */}
          {activeTab === 'details' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  id="profile-edit-name"
                  label="Nombre completo"
                  required
                  value={draftUsername}
                  onChange={(e) => setDraftUsername(e.target.value)}
                  placeholder="Tu nombre"
                />

                <Input
                  id="profile-edit-email"
                  label="Correo electrónico"
                  type="email"
                  required
                  value={draftEmail}
                  onChange={(e) => setDraftEmail(e.target.value)}
                  placeholder="nombre@empresa.com"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  id="profile-edit-role"
                  label="Rol / Título en el equipo"
                  value={draftTeamRole}
                  onChange={(e) => setDraftTeamRole(e.target.value)}
                  placeholder="ej. Líder de Sesión"
                />

                <Input
                  id="profile-edit-team"
                  label="Zona de trabajo / Equipo"
                  value={draftTeamName}
                  onChange={(e) => setDraftTeamName(e.target.value)}
                  placeholder="ej. Core Product Lab"
                />
              </div>
            </div>
          )}

          {/* TAB 3: CONTRASEÑA */}
          {activeTab === 'password' && (
            <div className="space-y-4">
              <p className="text-xs text-outline">
                Deja estos campos vacíos si solo deseas actualizar tu apariencia o datos personales.
              </p>

              <Input
                id="profile-current-pwd"
                label="Contraseña actual"
                type={showCurrentPwd ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Ingresa tu contraseña actual"
                autoComplete="current-password"
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowCurrentPwd((v) => !v)}
                    className="p-1.5 text-outline hover:text-on-surface cursor-pointer"
                    aria-label="Mostrar u ocultar contraseña actual"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {showCurrentPwd ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                }
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  id="profile-new-pwd"
                  label="Nueva contraseña"
                  type={showNewPwd ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  autoComplete="new-password"
                  rightSlot={
                    <button
                      type="button"
                      onClick={() => setShowNewPwd((v) => !v)}
                      className="p-1.5 text-outline hover:text-on-surface cursor-pointer"
                      aria-label="Mostrar u ocultar nueva contraseña"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {showNewPwd ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  }
                />

                <Input
                  id="profile-confirm-pwd"
                  label="Confirmar nueva contraseña"
                  type={showConfirmPwd ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite la nueva contraseña"
                  autoComplete="new-password"
                  rightSlot={
                    <button
                      type="button"
                      onClick={() => setShowConfirmPwd((v) => !v)}
                      className="p-1.5 text-outline hover:text-on-surface cursor-pointer"
                      aria-label="Mostrar u ocultar confirmación"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {showConfirmPwd ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  }
                />
              </div>
            </div>
          )}

          {/* Modal Footer */}
          <div className="pt-4 border-t border-outline-variant/25 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5">
            <Button
              variant="secondary"
              onClick={() => setIsEditModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" icon="save">
              Guardar cambios
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
