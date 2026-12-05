import { PresenceStatus, TeamMember } from '../types';

export interface PresenceMeta {
  id: PresenceStatus;
  label: string;
  shortLabel: string;
  description: string;
  icon: string;
  dotClass: string;
  ringClass: string;
  textClass: string;
  badgeClass: string;
}

export const PRESENCE_OPTIONS: PresenceMeta[] = [
  {
    id: 'available',
    label: 'Disponible',
    shortLabel: 'Disponible',
    description: 'Activo y listo para colaborar',
    icon: 'check_circle',
    dotClass: 'bg-emerald-400',
    ringClass: 'ring-emerald-400/40',
    textClass: 'text-emerald-300',
    badgeClass: 'bg-emerald-500/12 text-emerald-300 border-emerald-500/30',
  },
  {
    id: 'focus',
    label: 'En sesión / Focus',
    shortLabel: 'En Focus',
    description: 'Concentrado en una sesión activa',
    icon: 'bolt',
    dotClass: 'bg-primary',
    ringClass: 'ring-primary/40',
    textClass: 'text-primary',
    badgeClass: 'bg-primary/15 text-primary border-primary/30',
  },
  {
    id: 'dnd',
    label: 'No molestar',
    shortLabel: 'No molestar',
    description: 'Notificaciones silenciadas',
    icon: 'do_not_disturb_on',
    dotClass: 'bg-rose-500',
    ringClass: 'ring-rose-500/40',
    textClass: 'text-rose-300',
    badgeClass: 'bg-rose-500/12 text-rose-300 border-rose-500/30',
  },
  {
    id: 'away',
    label: 'Ausente',
    shortLabel: 'Ausente',
    description: 'Lejos del teclado temporalmente',
    icon: 'schedule',
    dotClass: 'bg-amber-400',
    ringClass: 'ring-amber-400/40',
    textClass: 'text-amber-300',
    badgeClass: 'bg-amber-500/12 text-amber-300 border-amber-500/30',
  },
  {
    id: 'offline',
    label: 'Desconectado',
    shortLabel: 'Desconectado',
    description: 'Aparecer sin conexión',
    icon: 'radio_button_unchecked',
    dotClass: 'bg-slate-500',
    ringClass: 'ring-slate-500/30',
    textClass: 'text-slate-400',
    badgeClass: 'bg-white/[0.05] text-slate-400 border-white/10',
  },
];

export const getPresenceMeta = (status?: PresenceStatus): PresenceMeta => {
  return (
    PRESENCE_OPTIONS.find((opt) => opt.id === status) || PRESENCE_OPTIONS[0]
  );
};

export const inferMemberPresenceStatus = (member: TeamMember): PresenceStatus => {
  if (member.presenceStatus) return member.presenceStatus;
  if (member.statusType === 'session_leader') return 'focus';
  if (member.statusType === 'active') return 'available';
  return 'away';
};
