import { KanbanTask, SubtaskItem } from '../types';

const DEFAULT_SUBTASK_TITLES: Record<string, string[]> = {
  'NEX-501': [
    'Generar code_verifier y code_challenge SHA-256',
    'Validar state y redirect_uri en callback',
    'Persistir refresh token rotatorio cifrado',
    'Agregar pruebas de expiración JWT',
    'Documentar flujo en guía de seguridad',
  ],
  'NEX-504': [
    'Ilustración vacía para tablero Kanban',
    'Estado vacío para Agenda y Búsqueda',
    'Estados de error y carga skeleton',
  ],
  'NEX-488': [
    'Implementar interpolación lerp a 60Hz',
    'Suavizar jitter en paquetes WebRTC',
    'Reducir tamaño de payload de cursores',
    'Validar en sesiones de 10+ cursores',
  ],
};

export function resolveSubtaskItems(task: KanbanTask): SubtaskItem[] {
  if (task.subtaskItems && task.subtaskItems.length > 0) {
    return task.subtaskItems;
  }

  const total = Math.max(0, task.subtasks?.total ?? 0);
  const completed = Math.min(total, Math.max(0, task.subtasks?.completed ?? 0));
  if (total === 0) return [];

  const presetTitles = DEFAULT_SUBTASK_TITLES[task.code] || [];
  return Array.from({ length: total }, (_, idx) => ({
    id: `${task.id}-st-${idx + 1}`,
    title:
      presetTitles[idx] ||
      `Paso ${idx + 1}: Verificar entregable de ${task.code}`,
    completed: idx < completed,
  }));
}

export function syncTaskWithSubtasks(
  task: KanbanTask,
  items: SubtaskItem[]
): KanbanTask {
  const completedCount = items.filter((i) => i.completed).length;
  return {
    ...task,
    subtaskItems: items,
    subtasks: {
      completed: completedCount,
      total: items.length,
    },
  };
}
