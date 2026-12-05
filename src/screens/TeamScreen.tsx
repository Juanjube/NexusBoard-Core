import React, { useEffect, useState } from 'react';
import { ScreenId, TeamMember } from '../types';
import { getPresenceMeta, inferMemberPresenceStatus } from '../utils/presence';

type LinkAccessMode = 'restricted' | 'view' | 'edit';

interface TeamScreenProps {
  onNavigate: (screen: ScreenId) => void;
  teamMembers: TeamMember[];
  onInviteMember?: (email: string, role: TeamMember['role']) => void;
  onUpdateMemberRole?: (id: string, role: TeamMember['role']) => void;
  onRemoveMember?: (id: string) => void;
}

export const TeamScreen: React.FC<TeamScreenProps> = ({
  onNavigate,
  teamMembers,
  onInviteMember,
  onUpdateMemberRole,
  onRemoveMember,
}) => {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamMember['role']>('editor');
  const [inviteFeedback, setInviteFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [inviteJustSent, setInviteJustSent] = useState(false);

  const [linkAccess, setLinkAccess] = useState<LinkAccessMode>('view');
  const [copiedLink, setCopiedLink] = useState(false);

  const [liveCoworkEnabled, setLiveCoworkEnabled] = useState(true);
  const [approvalRequired, setApprovalRequired] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [removedMemberName, setRemovedMemberName] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onNavigate('dashboard');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onNavigate]);

  const handleCopyLink = () => {
    const projectUrl = 'https://nexusboard.app/c/core-project-882';
    navigator.clipboard?.writeText(projectUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleSendInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inviteEmail.trim();
    if (!trimmed) {
      setInviteFeedback({
        type: 'error',
        message: 'Ingresa un correo electrónico válido para enviar la invitación.',
      });
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      setInviteFeedback({
        type: 'error',
        message: 'El formato del correo electrónico no es válido.',
      });
      return;
    }

    const alreadyExists = teamMembers.some(
      (m) => m.email.toLowerCase() === trimmed.toLowerCase()
    );
    if (alreadyExists) {
      setInviteFeedback({
        type: 'error',
        message: `${trimmed} ya forma parte de este proyecto.`,
      });
      return;
    }

    onInviteMember?.(trimmed, inviteRole);
    setInviteEmail('');
    setInviteJustSent(true);
    setInviteFeedback({
      type: 'success',
      message: `Invitación enviada a ${trimmed}`,
    });

    setTimeout(() => {
      setInviteJustSent(false);
    }, 2200);
    setTimeout(() => {
      setInviteFeedback((prev) => (prev?.type === 'success' ? null : prev));
    }, 4000);
  };

  const handleRemove = (member: TeamMember) => {
    if (member.role === 'owner' || member.isCurrentUser) return;
    onRemoveMember?.(member.id);
    setRemovedMemberName(member.name);
    setTimeout(() => {
      setRemovedMemberName((prev) => (prev === member.name ? null : prev));
    }, 3000);
  };

  const handleSaveAndClose = () => {
    setSaveSuccess(true);
    setTimeout(() => {
      onNavigate('dashboard');
    }, 420);
  };

  const getLinkAccessIcon = (mode: LinkAccessMode) => {
    if (mode === 'restricted') return 'lock';
    if (mode === 'edit') return 'edit';
    return 'visibility';
  };

  return (
    <div className="flex flex-col w-full relative min-h-[calc(100vh-4rem)] overflow-x-hidden">
      {/* Dynamic Spatial Canvas Background (Underlay simulating active NexusBoard Cowork Space) */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none opacity-40 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(#908fa0_1px,transparent_1px)] [background-size:24px_24px] opacity-25" />
        <div className="absolute -top-32 left-1/4 w-96 h-96 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute bottom-10 right-1/4 w-[32rem] h-[32rem] rounded-full bg-tertiary-container/15 blur-[100px]" />

        <div className="hidden md:flex relative w-full h-full p-space-xl items-center justify-between">
          <div className="w-80 rounded-xl bg-surface-container-high/60 p-space-md shadow-2xl flex flex-col gap-space-sm transform -rotate-1 border border-white/10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-primary">Microservicio IA</span>
              <span className="w-2 h-2 rounded-full bg-tertiary" />
            </div>
            <p className="font-title-md text-title-md text-on-surface">Motor Neuronal v2</p>
            <div className="h-16 w-full rounded-lg bg-surface-container-lowest/80 p-2 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">memory</span>
              <div className="flex flex-col">
                <span className="text-[11px] text-on-surface-variant">Latencia de Inferencia</span>
                <span className="font-mono tabular-nums text-sm font-semibold text-tertiary">14.2 ms</span>
              </div>
            </div>
          </div>

          <svg className="absolute inset-0 w-full h-full pointer-events-none" xmlns="http://www.w3.org/2000/svg">
            <path
              d="M 320 280 C 480 280, 520 420, 720 420"
              fill="none"
              opacity="0.4"
              stroke="#464554"
              strokeDasharray="6,6"
              strokeWidth="2"
            />
          </svg>

          <div className="w-80 rounded-xl bg-surface-container-high/60 p-space-md shadow-2xl flex flex-col gap-space-sm transform rotate-2 border border-white/10">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-tertiary text-[18px]">account_tree</span>
              <span className="font-title-md text-title-md text-on-surface">Flujo de Despliegue</span>
            </div>
            <p className="font-body-md text-body-md text-outline">
              Cluster de sincronización multiusuario con soporte CRDT.
            </p>
            <div className="w-full bg-surface-container-lowest rounded-full h-1.5 overflow-hidden">
              <div className="bg-primary h-full w-3/4" />
            </div>
          </div>
        </div>
      </div>

      {/* Deep Frosted Backdrop Scrim */}
      <div
        onClick={() => onNavigate('dashboard')}
        className="fixed inset-0 top-16 left-0 lg:left-64 bg-[#060a14]/75 backdrop-blur-md z-20 transition-opacity duration-200"
      />

      {/* Modal Centered Presentation Layer */}
      <div className="relative z-30 w-full min-h-[calc(100vh-4rem)] flex items-center justify-center py-4 sm:py-6">
        {/* Floating Card: Compartir Proyecto & Gestión de Equipo */}
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-project-title"
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-2xl mx-4 max-h-[90vh] flex flex-col bg-[#0f1628]/95 backdrop-blur-2xl rounded-2xl shadow-[0_24px_70px_-12px_rgba(0,0,0,0.85),0_0_0_1px_rgba(255,255,255,0.08)] border border-white/10 overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        >
          {/* ================= 1. MODAL HEADER ================= */}
          <header className="px-4 sm:px-6 py-4 bg-white/[0.02] border-b border-white/10 flex items-start sm:items-center justify-between gap-3 shrink-0">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-primary-container/20 border border-primary/25 flex items-center justify-center text-primary shrink-0 shadow-inner">
                <span className="material-symbols-outlined text-[20px]">group_add</span>
              </div>
              <div className="min-w-0 flex flex-col">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="share-project-title"
                    className="text-base sm:text-lg font-semibold text-on-surface tracking-tight truncate"
                  >
                    Compartir Proyecto: NexusBoard Core
                  </h2>
                  <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-primary font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap shrink-0">
                    v2.4-RC
                  </span>
                </div>
                <p className="text-xs text-outline mt-0.5 leading-snug">
                  Gestiona privilegios, invitaciones rápidas y cowork en vivo
                </p>
              </div>
            </div>

            <button
              className="min-h-[40px] min-w-[40px] rounded-xl text-outline hover:text-on-surface hover:bg-white/[0.06] flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
              title="Cerrar modal (Esc)"
              aria-label="Cerrar modal"
              type="button"
              onClick={() => onNavigate('dashboard')}
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </header>

          {/* ================= 2. SCROLLABLE MODAL BODY ================= */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
            {/* Section A: Invitar Colaboradores + Enlace del Proyecto */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="invite-email-input"
                  className="text-xs font-semibold text-on-surface-variant flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[16px] text-primary">mail</span>
                  <span>Invitar colaboradores</span>
                </label>
                {inviteFeedback && (
                  <span
                    className={`text-xs font-medium flex items-center gap-1 ${
                      inviteFeedback.type === 'success' ? 'text-tertiary' : 'text-error'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px]">
                      {inviteFeedback.type === 'success' ? 'check_circle' : 'error'}
                    </span>
                    <span className="truncate max-w-[240px] sm:max-w-xs">{inviteFeedback.message}</span>
                  </span>
                )}
              </div>

              <form onSubmit={handleSendInvite} className="space-y-2.5">
                <div className="flex flex-col sm:flex-row items-stretch gap-2">
                  {/* Email Input */}
                  <div className="flex-1 min-w-0 min-h-[40px] flex items-center gap-2 px-3 rounded-xl bg-[#070c19] border border-white/10 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/20 transition-all">
                    <span className="material-symbols-outlined text-outline text-[18px] shrink-0">
                      alternate_email
                    </span>
                    <input
                      id="invite-email-input"
                      className="w-full min-w-0 bg-transparent text-on-surface placeholder:text-outline/60 text-sm outline-none border-none focus:ring-0 py-2"
                      placeholder="nombre@empresa.com"
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => {
                        setInviteEmail(e.target.value);
                        if (inviteFeedback?.type === 'error') {
                          setInviteFeedback(null);
                        }
                      }}
                    />
                  </div>

                  {/* Role + Submit Row (stacks neatly on mobile, inline on sm+) */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <div className="relative sm:w-40">
                      <select
                        aria-label="Rol para la invitación"
                        className="w-full min-h-[40px] appearance-none bg-[#171f33] hover:bg-[#1e2842] text-on-surface text-xs font-medium pl-3 pr-8 py-2 rounded-xl cursor-pointer outline-none border border-white/10 focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-primary/25 transition-colors"
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value as TeamMember['role'])}
                      >
                        <option value="editor">Editor</option>
                        <option value="viewer">Lector / Viewer</option>
                        <option value="admin">Admin</option>
                      </select>
                      <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-outline text-[16px] pointer-events-none">
                        expand_more
                      </span>
                    </div>

                    <button
                      type="submit"
                      className={`min-h-[40px] px-4 py-2 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 ${
                        inviteJustSent
                          ? 'bg-tertiary/20 text-tertiary border border-tertiary/40 shadow-[0_0_16px_rgba(78,222,163,0.2)]'
                          : 'bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary shadow-[0_0_18px_rgba(128,131,255,0.3)]'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        {inviteJustSent ? 'check' : 'send'}
                      </span>
                      <span>{inviteJustSent ? 'Invitado ✓' : 'Enviar Invitación'}</span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Project Link Share Row */}
              <div className="p-2.5 sm:p-3 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0 flex-1 px-1">
                  <span className="material-symbols-outlined text-primary text-[18px] shrink-0">
                    link
                  </span>
                  <span className="font-mono text-xs text-on-surface-variant truncate select-all">
                    https://nexusboard.app/c/core-project-882
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-outline text-[15px] pointer-events-none">
                      {getLinkAccessIcon(linkAccess)}
                    </span>
                    <select
                      aria-label="Nivel de acceso del enlace del proyecto"
                      value={linkAccess}
                      onChange={(e) => setLinkAccess(e.target.value as LinkAccessMode)}
                      className="w-full sm:w-auto min-h-[40px] appearance-none bg-[#171f33] hover:bg-[#1e2842] text-on-surface text-xs font-medium pl-8 pr-7 py-2 rounded-lg cursor-pointer outline-none border border-white/10 focus-visible:border-primary/60 transition-colors"
                    >
                      <option value="restricted">Restringido a miembros</option>
                      <option value="view">Enlace: Lectura</option>
                      <option value="edit">Enlace: Edición</option>
                    </select>
                    <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-outline text-[15px] pointer-events-none">
                      expand_more
                    </span>
                  </div>

                  <button
                    id="copy-btn"
                    type="button"
                    onClick={handleCopyLink}
                    className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tertiary/50 ${
                      copiedLink
                        ? 'bg-tertiary/15 text-tertiary border-tertiary/35'
                        : 'bg-[#1b243b] hover:bg-[#24304e] text-on-surface border-white/10'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[16px] ${
                        copiedLink ? 'text-tertiary' : 'text-primary'
                      }`}
                    >
                      {copiedLink ? 'check' : 'content_copy'}
                    </span>
                    <span>{copiedLink ? 'Copiado ✓' : 'Copiar Enlace'}</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Section B: Lista de Miembros del Equipo */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-on-surface-variant flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-tertiary">
                    supervised_user_circle
                  </span>
                  <span>Miembros del Equipo</span>
                  <span className="text-outline font-mono tabular-nums">
                    ({teamMembers.length})
                  </span>
                </h3>
                {removedMemberName ? (
                  <span className="text-xs text-outline">
                    Se revocó el acceso a <strong className="text-on-surface">{removedMemberName}</strong>
                  </span>
                ) : (
                  <span className="hidden sm:inline text-xs text-outline">
                    Permisos y presencia en vivo
                  </span>
                )}
              </div>

              <div className="rounded-xl border border-white/10 bg-[#0a1020]/75 divide-y divide-white/[0.07] max-h-[260px] sm:max-h-[280px] overflow-y-auto">
                {teamMembers.map((member) => {
                  const presenceMeta = getPresenceMeta(inferMemberPresenceStatus(member));
                  const isOwner = member.role === 'owner';
                  const canEditOrRemove = !isOwner && !member.isCurrentUser;

                  return (
                    <div
                      key={member.id}
                      className="p-3 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.025] transition-colors"
                    >
                      {/* Left: Avatar + Name + Badges + Email */}
                      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                        <div className="relative shrink-0 mt-0.5 sm:mt-0">
                          <div
                            className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-xs shadow-sm ring-1 ring-white/15"
                            style={{ backgroundColor: member.avatarColor }}
                          >
                            {member.avatarLetter}
                          </div>
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ${presenceMeta.dotClass} ring-2 ring-[#0a1020]`}
                            title={presenceMeta.label}
                          />
                        </div>

                        <div className="flex flex-col min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="text-sm font-semibold text-on-surface truncate">
                              {member.name}
                            </span>
                            {member.isCurrentUser && (
                              <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary border border-primary/25 text-[10px] font-semibold leading-none whitespace-nowrap shrink-0">
                                Tú
                              </span>
                            )}
                            {isOwner && (
                              <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-on-surface-variant border border-white/10 text-[10px] font-medium leading-none whitespace-nowrap shrink-0 sm:hidden">
                                Propietario / Owner
                              </span>
                            )}
                          </div>

                          <span className="text-xs text-outline truncate">
                            {member.email}
                          </span>

                          {member.statusMessage && (
                            <span className="mt-0.5 text-[11px] text-on-surface-variant italic truncate flex items-center gap-1">
                              <span className="material-symbols-outlined text-[12px] text-primary shrink-0">
                                chat_bubble
                              </span>
                              <span className="truncate">“{member.statusMessage}”</span>
                            </span>
                          )}

                          {/* Live presence badge on mobile (under email) */}
                          <div className="mt-1.5 sm:hidden flex items-center">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-medium ${presenceMeta.badgeClass}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${presenceMeta.dotClass} shrink-0`} />
                              <span className="truncate">{member.statusText}</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Live Presence Badge (sm+) + Role Control + Remove */}
                      <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pl-12 sm:pl-0">
                        <span
                          className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] font-medium whitespace-nowrap shrink-0 ${presenceMeta.badgeClass}`}
                          title={member.statusMessage || member.statusText}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${presenceMeta.dotClass} shrink-0`} />
                          <span>{member.statusText}</span>
                        </span>

                        {isOwner ? (
                          <span className="min-h-[40px] px-3 py-2 rounded-lg bg-white/[0.04] text-on-surface-variant text-xs font-medium border border-white/10 inline-flex items-center whitespace-nowrap shrink-0">
                            Propietario / Owner
                          </span>
                        ) : (
                          <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
                            <div className="relative flex-1 sm:flex-none">
                              <select
                                aria-label={`Permiso de ${member.name}`}
                                className="w-full sm:w-36 min-h-[40px] appearance-none bg-[#171f33] hover:bg-[#1e2842] text-on-surface text-xs font-medium pl-3 pr-7 py-2 rounded-lg cursor-pointer outline-none border border-white/10 focus-visible:border-primary/60 transition-colors"
                                value={member.role}
                                onChange={(e) =>
                                  onUpdateMemberRole?.(
                                    member.id,
                                    e.target.value as TeamMember['role']
                                  )
                                }
                              >
                                <option value="editor">Editor</option>
                                <option value="viewer">Lector / Viewer</option>
                                <option value="admin">Admin</option>
                              </select>
                              <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-outline text-[15px] pointer-events-none">
                                expand_more
                              </span>
                            </div>

                            {canEditOrRemove && onRemoveMember && (
                              <button
                                type="button"
                                onClick={() => handleRemove(member)}
                                className="min-h-[40px] min-w-[40px] rounded-lg text-outline hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/25 flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/50"
                                title={`Eliminar a ${member.name} del proyecto`}
                                aria-label={`Eliminar a ${member.name} del proyecto`}
                              >
                                <span className="material-symbols-outlined text-[18px]">
                                  person_remove
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Section C: Ajustes de Colaboración en Vivo */}
            <section className="rounded-xl bg-white/[0.02] border border-white/10 divide-y divide-white/[0.07]">
              <div className="px-4 py-2.5 flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant">
                <span className="material-symbols-outlined text-[16px] text-tertiary">bolt</span>
                <span>Ajustes de Colaboración en Vivo</span>
              </div>

              <label className="px-4 py-3 flex items-center justify-between gap-4 cursor-pointer group min-h-[40px]">
                <div className="flex flex-col min-w-0">
                  <span className="text-xs sm:text-sm font-medium text-on-surface group-hover:text-primary transition-colors">
                    Permitir colaboración pública en vivo (Modo Cowork)
                  </span>
                  <span className="text-xs text-outline leading-snug">
                    Los usuarios con el enlace pueden ver cursores y cambios en tiempo real.
                  </span>
                </div>
                <div className="relative shrink-0">
                  <input
                    checked={liveCoworkEnabled}
                    onChange={(e) => setLiveCoworkEnabled(e.target.checked)}
                    className="sr-only peer"
                    type="checkbox"
                  />
                  <div className="w-11 h-6 bg-[#1b243b] border border-white/10 rounded-full peer peer-checked:after:translate-x-5 peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-tertiary-container peer-focus-visible:ring-2 peer-focus-visible:ring-primary/50" />
                </div>
              </label>

              <label className="px-4 py-3 flex items-center justify-between gap-4 cursor-pointer group min-h-[40px]">
                <div className="flex flex-col min-w-0">
                  <span className="text-xs sm:text-sm font-medium text-on-surface group-hover:text-primary transition-colors">
                    Requerir aprobación de acceso para nuevos miembros
                  </span>
                  <span className="text-xs text-outline leading-snug">
                    Cualquier nuevo integrante permanecerá en sala de espera hasta confirmación del propietario.
                  </span>
                </div>
                <div className="relative shrink-0">
                  <input
                    checked={approvalRequired}
                    onChange={(e) => setApprovalRequired(e.target.checked)}
                    className="sr-only peer"
                    type="checkbox"
                  />
                  <div className="w-11 h-6 bg-[#1b243b] border border-white/10 rounded-full peer peer-checked:after:translate-x-5 peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-container peer-focus-visible:ring-2 peer-focus-visible:ring-primary/50" />
                </div>
              </label>
            </section>
          </div>

          {/* ================= 3. MODAL FOOTER & P2P SECURITY ================= */}
          <footer className="px-4 sm:px-6 py-3.5 bg-white/[0.025] border-t border-white/10 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 shrink-0">
            <div className="flex items-center justify-center sm:justify-start gap-2 text-xs text-on-surface-variant">
              <span className="material-symbols-outlined text-[17px] text-tertiary shrink-0">
                verified_user
              </span>
              <span className="font-medium">Encriptación P2P activa</span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <button
                className="min-h-[40px] px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-on-surface text-xs font-medium transition-colors border border-white/10 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
                type="button"
                onClick={() => onNavigate('dashboard')}
              >
                Cancelar
              </button>
              <button
                className={`min-h-[40px] px-5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 ${
                  saveSuccess
                    ? 'bg-tertiary text-on-tertiary shadow-[0_0_20px_rgba(78,222,163,0.4)]'
                    : 'bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary shadow-[0_0_20px_rgba(128,131,255,0.35)]'
                }`}
                type="button"
                onClick={handleSaveAndClose}
              >
                <span className="material-symbols-outlined text-[17px]">
                  {saveSuccess ? 'check_circle' : 'save'}
                </span>
                <span>{saveSuccess ? 'Cambios Guardados' : 'Guardar Cambios'}</span>
              </button>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
};
