import React, { useEffect, useRef, useState } from 'react';
import { PresenceStatus, ScreenId, UserProfile, Workspace } from '../types';
import { PRESENCE_OPTIONS, getPresenceMeta } from '../utils/presence';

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
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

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
      if (e.key === 'Escape') {
        if (isEditModalOpen) setIsEditModalOpen(false);
        if (isPresenceMenuOpen) setIsPresenceMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEditModalOpen, isPresenceMenuOpen]);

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
  };

  const handleSaveStatusMessage = (value?: string) => {
    const nextMessage = (value !== undefined ? value : statusMessageDraft).trim();
    setStatusMessageDraft(nextMessage);
    onUpdateUser({
      ...user,
      presenceStatus: user.presenceStatus || 'available',
      statusMessage: nextMessage,
    });
  };

  const handleClearStatusMessage = () => {
    setStatusMessageDraft('');
    onUpdateUser({
      ...user,
      presenceStatus: user.presenceStatus || 'available',
      statusMessage: '',
    });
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
    setSavedMessage(
      hasPwdInput
        ? 'Perfil y contraseña actualizados correctamente en toda la interfaz.'
        : 'Perfil actualizado y sincronizado correctamente en toda la interfaz.'
    );
    setTimeout(() => {
      setSavedMessage(null);
    }, 4000);
  };

  const activeBannerGradient = user.bannerGradient || BANNER_PRESETS[0].gradient;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6 pb-20 animate-fade-in">
      {/* Clean Page Header (No duplicate action buttons or logout) */}
      <div className="pb-5 border-b border-white/10">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-on-surface">
          Mi Perfil & Equipo
        </h1>
        <p className="text-sm text-outline mt-1">
          Tu identidad en el espacio de trabajo, disponibilidad en vivo y métricas de productividad.
        </p>
      </div>

      {/* Confirmation Feedback Banner */}
      {savedMessage && (
        <div className="px-4 py-3 rounded-xl bg-tertiary/10 border border-tertiary/30 text-tertiary text-xs font-medium flex items-center gap-2.5 animate-fade-in">
          <span className="material-symbols-outlined text-[18px] shrink-0">
            check_circle
          </span>
          <span>{savedMessage}</span>
        </div>
      )}

      {/* Main Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Clean Profile Card (GitHub + Linear style) */}
        <div className="lg:col-span-5">
          <section className="bg-surface-container-low border border-white/10 rounded-2xl shadow-xl overflow-hidden">
            {/* Clean Banner (No overlaid buttons) */}
            <div
              className="relative h-28 sm:h-32 w-full bg-[#131b2e] overflow-hidden"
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
              <div className="absolute inset-0 bg-gradient-to-t from-[#0b1326]/65 via-transparent to-transparent pointer-events-none" />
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
                      className="w-24 h-24 rounded-full object-cover ring-4 ring-[#131b2e] shadow-xl bg-[#0b1326]"
                    />
                  ) : (
                    <div
                      className="w-24 h-24 rounded-full flex items-center justify-center text-white text-2xl font-bold ring-4 ring-[#131b2e] shadow-xl"
                      style={{ backgroundColor: user.avatarColor }}
                    >
                      {user.avatarLetter}
                    </div>
                  )}

                  {/* Visual-only status dot (not duplicated as a second interactive trigger) */}
                  <span
                    className={`absolute bottom-1 right-1 w-4 h-4 rounded-full ${userPresence.dotClass} ring-4 ring-[#131b2e]`}
                    title={userPresence.label}
                  />
                </div>

                {/* Pencil button right beside the avatar to open Edit Profile Modal */}
                <button
                  type="button"
                  onClick={() => openEditModal('appearance')}
                  className="mb-1 w-9 h-9 rounded-full bg-primary-container hover:bg-primary text-on-primary-container hover:text-on-primary border-2 border-[#131b2e] shadow-lg flex items-center justify-center transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  title="Editar perfil"
                  aria-label="Editar perfil"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    edit
                  </span>
                </button>
              </div>

              {/* Identity: ONLY Name, Role / Title, Workspace / Team */}
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-on-surface truncate">
                  {user.username}
                </h2>
                <p className="text-sm font-medium text-primary truncate">
                  {user.teamRole}
                </p>
                <div className="flex items-center gap-1.5 text-xs text-outline pt-0.5 min-w-0">
                  <span className="material-symbols-outlined text-[15px] text-tertiary shrink-0">
                    workspaces
                  </span>
                  <span className="truncate">{user.teamName}</span>
                </div>
              </div>

              {/* Single Interactive Presence Selector (no duplicate status badges elsewhere in card) */}
              <div className="mt-4 pt-4 border-t border-white/10 space-y-2.5">
                <div className="flex items-stretch gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPresenceMenuOpen((prev) => !prev)}
                    aria-expanded={isPresenceMenuOpen}
                    className={`flex-1 min-w-0 min-h-[42px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-all ${
                      isPresenceMenuOpen
                        ? 'bg-[#0b1224] border-primary/50 ring-2 ring-primary/20'
                        : 'bg-[#0b1224]/80 hover:bg-[#0e172d] border-white/10 hover:border-white/20'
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
                          <span className="text-[11px] text-outline/80 block truncate">
                            Añadir nota de estado o cambiar disponibilidad...
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="material-symbols-outlined text-[18px] text-outline shrink-0">
                      {isPresenceMenuOpen ? 'expand_less' : 'expand_more'}
                    </span>
                  </button>

                  {user.statusMessage && (
                    <button
                      type="button"
                      onClick={handleClearStatusMessage}
                      className="min-h-[42px] px-2.5 rounded-xl bg-white/[0.04] hover:bg-rose-500/15 text-outline hover:text-rose-300 border border-white/10 hover:border-rose-500/30 flex items-center justify-center transition-colors shrink-0"
                      title="Limpiar mensaje de estado"
                      aria-label="Limpiar mensaje de estado"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        close
                      </span>
                    </button>
                  )}
                </div>

                {/* Expandable Slack/Discord-Style Presence & Status Note Selector */}
                {isPresenceMenuOpen && (
                  <div className="rounded-xl bg-[#090f1f] border border-white/15 shadow-2xl p-3.5 space-y-3.5 animate-fade-in">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-on-surface flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px] text-primary">
                          sensors
                        </span>
                        <span>Estado de disponibilidad</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsPresenceMenuOpen(false)}
                        className="text-[11px] text-outline hover:text-on-surface px-1.5 py-0.5 rounded"
                      >
                        Cerrar
                      </button>
                    </div>

                    {/* 5 Presence Options */}
                    <div className="space-y-1">
                      {PRESENCE_OPTIONS.map((opt) => {
                        const isSelected =
                          (user.presenceStatus || 'available') === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSelectPresence(opt.id)}
                            className={`w-full min-h-[40px] px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-2.5 transition-all ${
                              isSelected
                                ? 'bg-white/[0.08] border-primary/50 shadow-sm'
                                : 'bg-transparent border-transparent hover:bg-white/[0.04] hover:border-white/10'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-2.5 h-2.5 rounded-full ${opt.dotClass} shrink-0`}
                              />
                              <span
                                className={`material-symbols-outlined text-[16px] shrink-0 ${opt.textClass}`}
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
                              <span className="material-symbols-outlined text-[16px] text-primary shrink-0">
                                check
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Optional Custom Status Message */}
                    <div className="pt-3 border-t border-white/10 space-y-2.5">
                      <label
                        htmlFor="profile-status-note-input"
                        className="text-xs font-semibold text-on-surface-variant flex items-center justify-between gap-2"
                      >
                        <span>Mensaje de estado opcional</span>
                        <span className="text-[10px] font-mono text-outline tabular-nums">
                          {statusMessageDraft.length}/60
                        </span>
                      </label>

                      <div className="flex flex-col sm:flex-row items-stretch gap-2">
                        <input
                          id="profile-status-note-input"
                          type="text"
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
                          className="flex-1 min-w-0 min-h-[40px] bg-[#060a15] text-on-surface placeholder:text-outline/60 px-3 py-2 rounded-lg border border-white/10 focus:border-primary/60 focus:ring-2 focus:ring-primary/20 outline-none text-xs"
                        />

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleSaveStatusMessage()}
                            className="flex-1 sm:flex-none min-h-[40px] px-3 py-2 rounded-lg bg-primary-container hover:bg-primary text-on-primary-container hover:text-on-primary text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            Guardar
                          </button>

                          {(statusMessageDraft.trim().length > 0 ||
                            Boolean(user.statusMessage)) && (
                            <button
                              type="button"
                              onClick={handleClearStatusMessage}
                              className="min-h-[40px] px-3 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-on-surface-variant hover:text-on-surface border border-white/10 text-xs font-medium transition-colors whitespace-nowrap"
                            >
                              Limpiar
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Quick Status Note Presets */}
                      <div className="flex flex-wrap gap-1.5">
                        {STATUS_NOTE_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => handleSaveStatusMessage(preset)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                              user.statusMessage === preset
                                ? 'bg-primary/15 text-primary border-primary/40 font-medium'
                                : 'bg-white/[0.03] hover:bg-white/[0.07] text-outline hover:text-on-surface border-white/10'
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
          {/* Top: 4 Equal-Height Productivity Stat Cards */}
          <section className="bg-surface-container-low border border-white/10 rounded-2xl p-5 sm:p-6 shadow-lg space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-primary">
                  monitoring
                </span>
                <span>Estadísticas de Productividad</span>
              </h3>
              <span className="text-xs text-outline">Sprint 42 · En curso</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 items-stretch">
              <div className="h-full min-h-[108px] bg-[#0b1224] p-4 rounded-xl border border-white/[0.08] flex flex-col justify-between gap-2 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-outline truncate">
                    Tareas Completadas
                  </span>
                  <span className="material-symbols-outlined text-[16px] text-tertiary shrink-0">
                    task_alt
                  </span>
                </div>
                <span className="text-2xl sm:text-3xl font-bold text-on-surface tabular-nums">
                  {user.stats.tasksCompleted}
                </span>
              </div>

              <div className="h-full min-h-[108px] bg-[#0b1224] p-4 rounded-xl border border-white/[0.08] flex flex-col justify-between gap-2 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-outline truncate">
                    Pizarrones / Boards
                  </span>
                  <span className="material-symbols-outlined text-[16px] text-primary shrink-0">
                    dashboard
                  </span>
                </div>
                <span className="text-2xl sm:text-3xl font-bold text-on-surface tabular-nums">
                  {user.stats.boardsCreated}
                </span>
              </div>

              <div className="h-full min-h-[108px] bg-[#0b1224] p-4 rounded-xl border border-white/[0.08] flex flex-col justify-between gap-2 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-outline truncate">
                    Eventos de Agenda
                  </span>
                  <span className="material-symbols-outlined text-[16px] text-sky-400 shrink-0">
                    event
                  </span>
                </div>
                <span className="text-2xl sm:text-3xl font-bold text-on-surface tabular-nums">
                  {user.stats.upcomingEvents}
                </span>
              </div>

              <div className="h-full min-h-[108px] bg-[#0b1224] p-4 rounded-xl border border-white/[0.08] flex flex-col justify-between gap-2 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-outline truncate">
                    Horas de Focus
                  </span>
                  <span className="material-symbols-outlined text-[16px] text-amber-400 shrink-0">
                    schedule
                  </span>
                </div>
                <span className="text-2xl sm:text-3xl font-bold text-on-surface tabular-nums">
                  {user.stats.focusHours}
                </span>
              </div>
            </div>
          </section>

          {/* Bottom: Compact Workspace & Account Block (No repeated fields from Profile Card) */}
          <section className="bg-surface-container-low border border-white/10 rounded-2xl overflow-hidden shadow-lg">
            <div className="px-5 sm:px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-white/[0.02]">
              <h3 className="text-sm font-semibold text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-primary">
                  badge
                </span>
                <span>Espacio de Trabajo y Cuenta</span>
              </h3>
              <button
                type="button"
                onClick={() => openEditModal('details')}
                className="min-h-[34px] px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-on-surface flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <span className="material-symbols-outlined text-[15px] text-primary">
                  edit
                </span>
                <span>Editar datos</span>
              </button>
            </div>

            <div className="divide-y divide-white/[0.07] text-xs sm:text-sm">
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
                  className="text-left sm:text-right font-medium text-primary hover:underline tabular-nums flex items-center gap-1"
                >
                  <span>{teamMembersCount} integrantes activos</span>
                  <span className="material-symbols-outlined text-[14px]">
                    arrow_forward
                  </span>
                </button>
              </div>
              <div className="px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
                <span className="text-outline">Credenciales y acceso</span>
                <button
                  type="button"
                  onClick={() => openEditModal('password')}
                  className="text-left sm:text-right text-xs font-semibold text-tertiary hover:underline"
                >
                  Cambiar contraseña
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Module Footer: Editar perfil & Configuración */}
      <div className="pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-outline">
          Para administrar seguridad, verificación 2FA o cerrar sesión, visita Configuración.
        </p>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => openEditModal('appearance')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-primary-container hover:bg-primary text-on-primary-container hover:text-on-primary text-xs font-semibold transition-all flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[16px]">edit</span>
            <span>Editar perfil</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-surface-container-low hover:bg-surface-container-high text-on-surface text-xs font-semibold transition-colors border border-white/10 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[16px]">settings</span>
            <span>Configuración</span>
          </button>
        </div>
      </div>

      {/* ================= COMPLETE EDIT PROFILE MODAL ================= */}
      {isEditModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#050914]/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setIsEditModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-profile-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="max-w-2xl w-full max-h-[90vh] overflow-y-auto bg-[#0f1628]/98 backdrop-blur-2xl rounded-2xl border border-white/10 shadow-[0_24px_70px_-12px_rgba(0,0,0,0.85)] flex flex-col"
          >
            {/* Modal Header */}
            <div className="sticky top-0 z-10 px-4 sm:px-6 py-4 bg-[#0f1628]/95 backdrop-blur-xl border-b border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-primary-container/20 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]">
                    manage_accounts
                  </span>
                </div>
                <div className="min-w-0">
                  <h2
                    id="edit-profile-modal-title"
                    className="text-base sm:text-lg font-semibold text-on-surface truncate"
                  >
                    Editar Perfil
                  </h2>
                  <p className="text-xs text-outline truncate">
                    Personaliza tu foto, banner, datos de equipo y contraseña
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl text-outline hover:text-on-surface hover:bg-white/[0.06] flex items-center justify-center transition-colors shrink-0"
                aria-label="Cerrar modal de edición"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            {/* Sub-Navigation Tabs */}
            <div className="px-4 sm:px-6 pt-2 border-b border-white/10 bg-white/[0.015] flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
              {(
                [
                  { id: 'appearance', label: 'Foto y Banner', icon: 'palette' },
                  { id: 'details', label: 'Datos y Equipo', icon: 'badge' },
                  { id: 'password', label: 'Contraseña', icon: 'lock' },
                ] as const
              ).map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setModalError(null);
                    }}
                    className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'border-primary text-on-surface'
                        : 'border-transparent text-outline hover:text-on-surface'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[16px] ${
                        isActive ? 'text-primary' : 'text-outline'
                      }`}
                    >
                      {tab.icon}
                    </span>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSaveProfileModal} className="p-4 sm:p-6 space-y-6">
              {modalError && (
                <div className="px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] shrink-0">
                    error
                  </span>
                  <span>{modalError}</span>
                </div>
              )}

              {/* TAB 1: FOTO Y BANNER */}
              {activeTab === 'appearance' && (
                <div className="space-y-6">
                  {/* Live Combined Preview */}
                  <div className="rounded-xl border border-white/10 bg-[#080d1a] overflow-hidden">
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
                      <div className="absolute inset-0 bg-gradient-to-t from-[#080d1a]/75 via-transparent to-transparent" />
                      <span className="absolute top-2.5 right-3 text-[10px] font-mono text-white/80 bg-black/40 px-2 py-0.5 rounded">
                        Vista previa en vivo
                      </span>
                    </div>
                    <div className="px-4 pb-4 -mt-9 relative flex items-end gap-3">
                      {draftAvatarUrl ? (
                        <img
                          src={draftAvatarUrl}
                          alt="Vista previa de avatar"
                          referrerPolicy="no-referrer"
                          className="w-16 h-16 rounded-full object-cover ring-4 ring-[#080d1a] bg-[#0b1326] shrink-0"
                        />
                      ) : (
                        <div
                          className="w-16 h-16 rounded-full flex items-center justify-center text-white text-lg font-bold ring-4 ring-[#080d1a] shrink-0"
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
                      <button
                        type="button"
                        onClick={() => avatarFileInputRef.current?.click()}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-primary-container/20 hover:bg-primary-container/30 text-primary border border-primary/30 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          upload
                        </span>
                        <span>Subir foto</span>
                      </button>

                      {draftAvatarUrl && (
                        <button
                          type="button"
                          onClick={() => setDraftAvatarUrl('')}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-on-surface-variant border border-white/10 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            delete_outline
                          </span>
                          <span>Quitar foto</span>
                        </button>
                      )}

                      {initialAvatarRef.current &&
                        draftAvatarUrl !== initialAvatarRef.current && (
                          <button
                            type="button"
                            onClick={() => setDraftAvatarUrl(initialAvatarRef.current)}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-on-surface-variant border border-white/10 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              restart_alt
                            </span>
                            <span>Restaurar original</span>
                          </button>
                        )}
                    </div>

                    {/* Initials Color Swatches when no photo or as fallback badge */}
                    <div className="flex items-center gap-2 pt-1">
                      <span className="text-xs text-outline mr-1">
                        Color de iniciales:
                      </span>
                      {AVATAR_COLORS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setDraftAvatarColor(hex)}
                          className={`w-6 h-6 rounded-full border-2 transition-transform ${
                            draftAvatarColor === hex
                              ? 'scale-110 border-white ring-2 ring-primary/50'
                              : 'border-transparent hover:scale-105'
                          }`}
                          style={{ backgroundColor: hex }}
                          aria-label={`Color ${hex}`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Banner Controls */}
                  <div className="pt-5 border-t border-white/10 space-y-3">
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
                        <button
                          type="button"
                          onClick={() => bannerFileInputRef.current?.click()}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-on-surface border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                        >
                          <span className="material-symbols-outlined text-[16px] text-primary">
                            add_photo_alternate
                          </span>
                          <span>Subir banner</span>
                        </button>
                        {draftBannerUrl && (
                          <button
                            type="button"
                            onClick={() => setDraftBannerUrl('')}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 text-xs font-medium whitespace-nowrap shrink-0"
                          >
                            Quitar imagen
                          </button>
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
                            className={`group rounded-xl overflow-hidden border text-left transition-all ${
                              isSelected
                                ? 'border-primary ring-2 ring-primary/40'
                                : 'border-white/10 hover:border-white/25'
                            }`}
                          >
                            <div
                              className="h-11 w-full"
                              style={{ backgroundImage: preset.gradient }}
                            />
                            <div className="px-2 py-1.5 bg-[#080d1a] text-[10px] font-medium text-on-surface-variant truncate">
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
                    <div className="space-y-1.5">
                      <label
                        htmlFor="profile-edit-name"
                        className="text-xs font-semibold text-on-surface-variant block"
                      >
                        Nombre completo
                      </label>
                      <input
                        id="profile-edit-name"
                        type="text"
                        required
                        value={draftUsername}
                        onChange={(e) => setDraftUsername(e.target.value)}
                        placeholder="Tu nombre"
                        className="w-full min-h-[42px] bg-[#070c19] text-on-surface px-3.5 py-2 rounded-xl border border-white/10 focus:border-primary/60 focus:ring-2 focus:ring-primary/20 outline-none text-sm"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="profile-edit-email"
                        className="text-xs font-semibold text-on-surface-variant block"
                      >
                        Correo electrónico
                      </label>
                      <input
                        id="profile-edit-email"
                        type="email"
                        required
                        value={draftEmail}
                        onChange={(e) => setDraftEmail(e.target.value)}
                        placeholder="nombre@empresa.com"
                        className="w-full min-h-[42px] bg-[#070c19] text-on-surface px-3.5 py-2 rounded-xl border border-white/10 focus:border-primary/60 focus:ring-2 focus:ring-primary/20 outline-none text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="profile-edit-role"
                        className="text-xs font-semibold text-on-surface-variant block"
                      >
                        Rol / Título en el equipo
                      </label>
                      <input
                        id="profile-edit-role"
                        type="text"
                        value={draftTeamRole}
                        onChange={(e) => setDraftTeamRole(e.target.value)}
                        placeholder="ej. Líder de Sesión"
                        className="w-full min-h-[42px] bg-[#070c19] text-on-surface px-3.5 py-2 rounded-xl border border-white/10 focus:border-primary/60 focus:ring-2 focus:ring-primary/20 outline-none text-sm"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="profile-edit-team"
                        className="text-xs font-semibold text-on-surface-variant block"
                      >
                        Zona de trabajo / Equipo
                      </label>
                      <input
                        id="profile-edit-team"
                        type="text"
                        value={draftTeamName}
                        onChange={(e) => setDraftTeamName(e.target.value)}
                        placeholder="ej. Core Product Lab"
                        className="w-full min-h-[42px] bg-[#070c19] text-on-surface px-3.5 py-2 rounded-xl border border-white/10 focus:border-primary/60 focus:ring-2 focus:ring-primary/20 outline-none text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: CONTRASEÑA */}
              {activeTab === 'password' && (
                <div className="space-y-4">
                  <p className="text-xs text-outline">
                    Deja estos campos vacíos si solo deseas actualizar tu apariencia o datos personales.
                  </p>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-current-pwd"
                      className="text-xs font-semibold text-on-surface-variant block"
                    >
                      Contraseña actual
                    </label>
                    <div className="relative">
                      <input
                        id="profile-current-pwd"
                        type={showCurrentPwd ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Ingresa tu contraseña actual"
                        autoComplete="current-password"
                        className="w-full min-h-[42px] bg-[#070c19] text-on-surface px-3.5 pr-11 py-2 rounded-xl border border-white/10 focus:border-primary/60 focus:ring-2 focus:ring-primary/20 outline-none text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPwd((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-outline hover:text-on-surface"
                        aria-label="Mostrar u ocultar contraseña actual"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {showCurrentPwd ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="profile-new-pwd"
                        className="text-xs font-semibold text-on-surface-variant block"
                      >
                        Nueva contraseña
                      </label>
                      <div className="relative">
                        <input
                          id="profile-new-pwd"
                          type={showNewPwd ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Mínimo 8 caracteres"
                          autoComplete="new-password"
                          className="w-full min-h-[42px] bg-[#070c19] text-on-surface px-3.5 pr-11 py-2 rounded-xl border border-white/10 focus:border-primary/60 focus:ring-2 focus:ring-primary/20 outline-none text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPwd((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-outline hover:text-on-surface"
                          aria-label="Mostrar u ocultar nueva contraseña"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {showNewPwd ? 'visibility_off' : 'visibility'}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="profile-confirm-pwd"
                        className="text-xs font-semibold text-on-surface-variant block"
                      >
                        Confirmar nueva contraseña
                      </label>
                      <div className="relative">
                        <input
                          id="profile-confirm-pwd"
                          type={showConfirmPwd ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Repite la nueva contraseña"
                          autoComplete="new-password"
                          className="w-full min-h-[42px] bg-[#070c19] text-on-surface px-3.5 pr-11 py-2 rounded-xl border border-white/10 focus:border-primary/60 focus:ring-2 focus:ring-primary/20 outline-none text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPwd((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-outline hover:text-on-surface"
                          aria-label="Mostrar u ocultar confirmación"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {showConfirmPwd ? 'visibility_off' : 'visibility'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Modal Footer */}
              <div className="pt-4 border-t border-white/10 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-on-surface text-xs font-medium border border-white/10 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-primary-container hover:bg-primary text-on-primary-container hover:text-on-primary text-xs font-semibold flex items-center justify-center gap-1.5 shadow-[0_0_18px_rgba(128,131,255,0.35)] transition-all active:scale-[0.98]"
                >
                  <span className="material-symbols-outlined text-[17px]">
                    save
                  </span>
                  <span>Guardar cambios</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
