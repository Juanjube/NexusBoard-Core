import React, { useEffect, useState } from 'react';
import { ScreenId, TeamMember } from '../types';
import { getPresenceMeta, inferMemberPresenceStatus } from '../utils/presence';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Input,
  Select,
} from '../components/ui';
import { useToast } from '../contexts/ToastContext';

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
  const { showToast } = useToast();
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamMember['role']>('editor');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteJustSent, setInviteJustSent] = useState(false);

  const [linkAccess, setLinkAccess] = useState<LinkAccessMode>('view');
  const [copiedLink, setCopiedLink] = useState(false);

  const [liveCoworkEnabled, setLiveCoworkEnabled] = useState(true);
  const [approvalRequired, setApprovalRequired] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [memberToRemove, setMemberToRemove] = useState<TeamMember | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !memberToRemove) {
        onNavigate('dashboard');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onNavigate, memberToRemove]);

  const handleCopyLink = () => {
    const projectUrl = 'https://nexusboard.app/c/core-project-882';
    navigator.clipboard?.writeText(projectUrl).catch(() => {});
    setCopiedLink(true);
    showToast('Enlace del proyecto copiado al portapapeles.', 'info');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleSendInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inviteEmail.trim();
    if (!trimmed) {
      setInviteError('Ingresa un correo electrónico válido para enviar la invitación.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      setInviteError('El formato del correo electrónico no es válido.');
      return;
    }

    const alreadyExists = teamMembers.some(
      (m) => m.email.toLowerCase() === trimmed.toLowerCase()
    );
    if (alreadyExists) {
      setInviteError(`${trimmed} ya forma parte de este proyecto.`);
      return;
    }

    onInviteMember?.(trimmed, inviteRole);
    setInviteEmail('');
    setInviteError(null);
    setInviteJustSent(true);

    setTimeout(() => {
      setInviteJustSent(false);
    }, 2200);
  };

  const confirmRemoveMember = () => {
    if (!memberToRemove) return;
    if (memberToRemove.role === 'owner' || memberToRemove.isCurrentUser) {
      setMemberToRemove(null);
      return;
    }
    onRemoveMember?.(memberToRemove.id);
    setMemberToRemove(null);
  };

  const handleSaveAndClose = () => {
    setSaveSuccess(true);
    showToast('Permisos y ajustes de equipo guardados.', 'success');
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
      {/* Dynamic Spatial Canvas Background */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none opacity-40 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(var(--nx-outline)_1px,transparent_1px)] [background-size:24px_24px] opacity-25" />
        <div className="absolute -top-32 left-1/4 w-96 h-96 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute bottom-10 right-1/4 w-[32rem] h-[32rem] rounded-full bg-tertiary-container/25 blur-[100px]" />

        <div className="hidden md:flex relative w-full h-full p-space-xl items-center justify-between">
          <div className="w-80 rounded-xl bg-surface-container-high/70 p-space-md shadow-xl flex flex-col gap-space-sm transform -rotate-1 border border-outline-variant/40">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-primary">Microservicio IA</span>
              <span className="w-2 h-2 rounded-full bg-tertiary" />
            </div>
            <p className="font-title-md text-title-md text-on-surface">Motor Neuronal v2</p>
            <div className="h-16 w-full rounded-lg bg-surface-container-lowest/90 p-2 flex items-center gap-2">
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
              stroke="var(--nx-outline-variant)"
              strokeDasharray="6,6"
              strokeWidth="2"
            />
          </svg>

          <div className="w-80 rounded-xl bg-surface-container-high/70 p-space-md shadow-xl flex flex-col gap-space-sm transform rotate-2 border border-outline-variant/40">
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

      {/* Accessible Backdrop Scrim */}
      <button
        type="button"
        aria-label="Cerrar gestión de equipo"
        onClick={() => onNavigate('dashboard')}
        className="fixed inset-0 top-16 left-0 lg:left-64 bg-surface-container-lowest/75 backdrop-blur-md z-20 transition-opacity duration-200 cursor-default"
      />

      {/* Modal Centered Presentation Layer */}
      <div className="relative z-30 w-full min-h-[calc(100vh-4rem)] flex items-center justify-center sm:py-6">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-project-title"
          className="w-full h-full sm:h-auto sm:max-w-2xl sm:mx-4 sm:max-h-[90vh] flex flex-col bg-surface-container-low sm:rounded-2xl shadow-2xl border-0 sm:border sm:border-outline-variant/40 overflow-hidden"
        >
          {/* Header */}
          <header className="px-4 sm:px-6 py-4 bg-surface-container/60 border-b border-outline-variant/30 flex items-start sm:items-center justify-between gap-3 shrink-0">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-primary-container text-on-primary-container border border-primary/25 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">group_add</span>
              </div>
              <div className="min-w-0 flex flex-col">
                <div className="flex flex-wrap items-center gap-2">
                  <h1
                    id="share-project-title"
                    className="nx-h3 text-on-surface tracking-tight truncate"
                  >
                    Compartir Proyecto: NexusBoard Core
                  </h1>
                  <Badge variant="primary">
                    <span className="font-mono tabular-nums">v2.4-RC</span>
                  </Badge>
                </div>
                <p className="nx-caption text-outline mt-0.5 leading-snug">
                  Gestiona privilegios, invitaciones rápidas y cowork en vivo
                </p>
              </div>
            </div>

            <button
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] rounded-xl text-outline hover:text-on-surface hover:bg-surface-container-high flex items-center justify-center transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
              title="Cerrar modal (Esc)"
              aria-label="Cerrar modal"
              type="button"
              onClick={() => onNavigate('dashboard')}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
            </button>
          </header>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
            {/* Section A: Invitar Colaboradores + Enlace */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="invite-email-input"
                  className="text-xs font-semibold text-on-surface-variant flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">mail</span>
                  <span>Invitar colaboradores</span>
                </label>
                {inviteError && (
                  <span className="text-xs font-medium text-danger flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">error</span>
                    <span className="truncate max-w-[240px] sm:max-w-xs">{inviteError}</span>
                  </span>
                )}
              </div>

              <form onSubmit={handleSendInvite} className="space-y-2.5">
                <div className="flex flex-col sm:flex-row items-stretch gap-2">
                  <div className="flex-1 min-w-0">
                    <Input
                      id="invite-email-input"
                      type="email"
                      leftIcon="alternate_email"
                      placeholder="nombre@empresa.com"
                      value={inviteEmail}
                      onChange={(e) => {
                        setInviteEmail(e.target.value);
                        if (inviteError) setInviteError(null);
                      }}
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <div className="sm:w-36">
                      <Select
                        aria-label="Rol para la invitación"
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value as TeamMember['role'])}
                        options={[
                          { value: 'editor', label: 'Editor' },
                          { value: 'viewer', label: 'Lector / Viewer' },
                          { value: 'admin', label: 'Admin' },
                        ]}
                      />
                    </div>

                    <Button
                      type="submit"
                      variant={inviteJustSent ? 'secondary' : 'primary'}
                      icon={inviteJustSent ? 'check' : 'send'}
                    >
                      {inviteJustSent ? 'Invitado' : 'Enviar Invitación'}
                    </Button>
                  </div>
                </div>
              </form>

              {/* Project Link Share Row */}
              <div className="p-2.5 sm:p-3 rounded-xl bg-surface-container border border-outline-variant/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0 flex-1 px-1">
                  <span className="material-symbols-outlined text-primary text-[18px] shrink-0" aria-hidden="true">
                    link
                  </span>
                  <span className="font-mono text-xs text-on-surface-variant truncate select-all">
                    https://nexusboard.app/c/core-project-882
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-outline text-[15px] pointer-events-none" aria-hidden="true">
                      {getLinkAccessIcon(linkAccess)}
                    </span>
                    <select
                      aria-label="Nivel de acceso del enlace del proyecto"
                      value={linkAccess}
                      onChange={(e) => setLinkAccess(e.target.value as LinkAccessMode)}
                      className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] appearance-none bg-surface-container-lowest hover:bg-surface-container-high text-on-surface text-xs font-medium pl-8 pr-7 py-2 rounded-lg cursor-pointer outline-none border border-outline-variant/40 focus-visible:border-primary transition-colors"
                    >
                      <option value="restricted">Restringido a miembros</option>
                      <option value="view">Enlace: Lectura</option>
                      <option value="edit">Enlace: Edición</option>
                    </select>
                    <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-outline text-[15px] pointer-events-none" aria-hidden="true">
                      expand_more
                    </span>
                  </div>

                  <Button
                    id="copy-btn"
                    variant="secondary"
                    size="sm"
                    icon={copiedLink ? 'check' : 'content_copy'}
                    onClick={handleCopyLink}
                  >
                    {copiedLink ? 'Copiado' : 'Copiar Enlace'}
                  </Button>
                </div>
              </div>
            </section>

            {/* Section B: Lista de Miembros */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-on-surface-variant flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-tertiary" aria-hidden="true">
                    supervised_user_circle
                  </span>
                  <span>Miembros del Equipo</span>
                  <span className="text-outline font-mono tabular-nums">
                    ({teamMembers.length})
                  </span>
                </h2>
                <span className="hidden sm:inline text-xs text-outline">
                  Permisos y presencia en vivo
                </span>
              </div>

              {teamMembers.length === 0 ? (
                <EmptyState
                  illustration="team"
                  compact
                  title="Sin miembros en el proyecto"
                  description="Invita colaboradores mediante su correo electrónico para comenzar a trabajar en tiempo real."
                />
              ) : (
                <div className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest divide-y divide-outline-variant/20 max-h-[280px] overflow-y-auto">
                  {teamMembers.map((member) => {
                    const presenceMeta = getPresenceMeta(inferMemberPresenceStatus(member));
                    const isOwner = member.role === 'owner';
                    const canEditOrRemove = !isOwner && !member.isCurrentUser;

                    return (
                      <div
                        key={member.id}
                        className="p-3 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-container/60 transition-colors"
                      >
                        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                          <Avatar
                            name={member.name}
                            letter={member.avatarLetter}
                            color={member.avatarColor}
                            size="md"
                            presence={inferMemberPresenceStatus(member)}
                          />

                          <div className="flex flex-col min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <span className="text-sm font-semibold text-on-surface truncate">
                                {member.name}
                              </span>
                              {member.isCurrentUser && (
                                <Badge variant="primary">Tú</Badge>
                              )}
                              {isOwner && (
                                <Badge variant="default" className="sm:hidden">
                                  Propietario
                                </Badge>
                              )}
                            </div>

                            <span className="text-xs text-outline truncate">
                              {member.email}
                            </span>

                            {member.statusMessage && (
                              <span className="mt-0.5 text-[11px] text-on-surface-variant italic truncate flex items-center gap-1">
                                <span className="material-symbols-outlined text-[12px] text-primary shrink-0" aria-hidden="true">
                                  chat_bubble
                                </span>
                                <span className="truncate">“{member.statusMessage}”</span>
                              </span>
                            )}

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

                        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pl-12 sm:pl-0">
                          <span
                            className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] font-medium whitespace-nowrap shrink-0 ${presenceMeta.badgeClass}`}
                            title={member.statusMessage || member.statusText}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${presenceMeta.dotClass} shrink-0`} />
                            <span>{member.statusText}</span>
                          </span>

                          {isOwner ? (
                            <span className="min-h-[40px] px-3 py-2 rounded-lg bg-surface-container text-on-surface-variant text-xs font-medium border border-outline-variant/30 inline-flex items-center whitespace-nowrap shrink-0">
                              Propietario / Owner
                            </span>
                          ) : (
                            <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
                              <div className="flex-1 sm:w-36">
                                <Select
                                  aria-label={`Permiso de ${member.name}`}
                                  value={member.role}
                                  onChange={(e) =>
                                    onUpdateMemberRole?.(
                                      member.id,
                                      e.target.value as TeamMember['role']
                                    )
                                  }
                                  options={[
                                    { value: 'editor', label: 'Editor' },
                                    { value: 'viewer', label: 'Lector / Viewer' },
                                    { value: 'admin', label: 'Admin' },
                                  ]}
                                />
                              </div>

                              {canEditOrRemove && onRemoveMember && (
                                <button
                                  type="button"
                                  onClick={() => setMemberToRemove(member)}
                                  className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] rounded-lg text-outline hover:text-danger hover:bg-danger-container border border-transparent hover:border-danger/30 flex items-center justify-center transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/50"
                                  title={`Eliminar a ${member.name} del proyecto`}
                                  aria-label={`Eliminar a ${member.name} del proyecto`}
                                >
                                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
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
              )}
            </section>

            {/* Section C: Ajustes de Colaboración en Vivo */}
            <section className="rounded-xl bg-surface-container/60 border border-outline-variant/30 divide-y divide-outline-variant/20">
              <div className="px-4 py-2.5 flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant">
                <span className="material-symbols-outlined text-[16px] text-tertiary" aria-hidden="true">bolt</span>
                <span>Ajustes de Colaboración en Vivo</span>
              </div>

              <label className="px-4 py-3 flex items-center justify-between gap-4 cursor-pointer group min-h-[44px]">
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
                  <div className="w-11 h-6 bg-surface-container-highest border border-outline-variant/50 rounded-full peer peer-checked:after:translate-x-5 peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-tertiary peer-focus-visible:ring-2 peer-focus-visible:ring-primary/50" />
                </div>
              </label>

              <label className="px-4 py-3 flex items-center justify-between gap-4 cursor-pointer group min-h-[44px]">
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
                  <div className="w-11 h-6 bg-surface-container-highest border border-outline-variant/50 rounded-full peer peer-checked:after:translate-x-5 peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary/50" />
                </div>
              </label>
            </section>
          </div>

          {/* Footer */}
          <footer className="px-4 sm:px-6 py-3.5 bg-surface-container/70 border-t border-outline-variant/30 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 shrink-0">
            <div className="flex items-center justify-center sm:justify-start gap-2 text-xs text-on-surface-variant">
              <span className="material-symbols-outlined text-[17px] text-tertiary shrink-0" aria-hidden="true">
                verified_user
              </span>
              <span className="font-medium">Encriptación P2P activa</span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <Button variant="secondary" onClick={() => onNavigate('dashboard')}>
                Cancelar
              </Button>
              <Button
                variant="primary"
                icon={saveSuccess ? 'check_circle' : 'save'}
                onClick={handleSaveAndClose}
              >
                {saveSuccess ? 'Cambios Guardados' : 'Guardar Cambios'}
              </Button>
            </div>
          </footer>
        </div>
      </div>

      {/* Confirm Member Removal Dialog */}
      <ConfirmDialog
        open={Boolean(memberToRemove)}
        onClose={() => setMemberToRemove(null)}
        onConfirm={confirmRemoveMember}
        title="Revocar acceso del equipo"
        description={
          memberToRemove
            ? `¿Seguro que deseas remover a ${memberToRemove.name} (${memberToRemove.email}) de este proyecto? Podrás deshacer esta acción durante 5 segundos.`
            : ''
        }
        confirmLabel="Remover miembro"
        cancelLabel="Cancelar"
        variant="danger"
      />
    </div>
  );
};
