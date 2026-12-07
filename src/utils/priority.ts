import { KanbanTask } from '../types';

export type TaskPriority = KanbanTask['priority'];

export interface PriorityMeta {
  label: TaskPriority;
  icon: string;
  badgeClass: string;
  dotClass: string;
  textClass: string;
  order: number;
}

const PRIORITY_MAP: Record<TaskPriority, PriorityMeta> = {
  Urgente: {
    label: 'Urgente',
    icon: 'priority_high',
    badgeClass: 'bg-priority-urgent-bg text-priority-urgent border-priority-urgent-border',
    dotClass: 'bg-priority-urgent',
    textClass: 'text-priority-urgent',
    order: 0,
  },
  Alta: {
    label: 'Alta',
    icon: 'keyboard_double_arrow_up',
    badgeClass: 'bg-priority-high-bg text-priority-high border-priority-high-border',
    dotClass: 'bg-priority-high',
    textClass: 'text-priority-high',
    order: 1,
  },
  Media: {
    label: 'Media',
    icon: 'drag_handle',
    badgeClass: 'bg-priority-medium-bg text-priority-medium border-priority-medium-border',
    dotClass: 'bg-priority-medium',
    textClass: 'text-priority-medium',
    order: 2,
  },
  Normal: {
    label: 'Normal',
    icon: 'keyboard_arrow_down',
    badgeClass: 'bg-priority-normal-bg text-priority-normal border-priority-normal-border',
    dotClass: 'bg-priority-normal',
    textClass: 'text-priority-normal',
    order: 3,
  },
};

export function getPriorityMeta(priority?: string): PriorityMeta {
  if (priority === 'Urgente' || priority === 'Alta' || priority === 'Media' || priority === 'Normal') {
    return PRIORITY_MAP[priority];
  }
  return PRIORITY_MAP.Normal;
}

export const PRIORITY_OPTIONS: TaskPriority[] = ['Urgente', 'Alta', 'Media', 'Normal'];
