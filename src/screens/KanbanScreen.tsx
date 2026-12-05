import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { KanbanTask, ScreenId, TeamMember } from '../types';
import { TaskWSConnectionState } from '../services/taskWebSocketService';
import { TaskDetailDrawer } from '../components/kanban/TaskDetailDrawer';
import {
  resolveSubtaskItems,
  syncTaskWithSubtasks,
} from '../utils/kanbanSubtasks';

interface KanbanScreenProps {
  onNavigate: (screen: ScreenId) => void;
  tasks: KanbanTask[];
  teamMembers?: TeamMember[];
  onAddTask: (task: Omit<KanbanTask, 'id'>) => void;
  onUpdateTaskColumn: (taskId: string, column: KanbanTask['column']) => void;
  onReorderTasks?: (
    taskId: string,
    targetColumn: KanbanTask['column'],
    targetIndex?: number
  ) => void;
  onUpdateTask?: (task: KanbanTask) => void;
  onAssignTask?: (taskId: string, assignee: KanbanTask['assignee']) => void;
  searchQuery?: string;
  advancedFilters?: {
    kanbanTag: string;
    kanbanPriority: string;
    kanbanAssignee: string;
  };
  isFocusMode?: boolean;
  onToggleFocusMode?: () => void;
  wsStatus?: TaskWSConnectionState;
  connectedPeersCount?: number;
  onSimulateRemoteWSEvent?: () => void;
}

type HistoryAction = {
  taskId: string;
  fromCol: KanbanTask['column'];
  toCol: KanbanTask['column'];
};

export const KanbanScreen: React.FC<KanbanScreenProps> = ({
  onNavigate,
  tasks,
  teamMembers = [],
  onAddTask,
  onUpdateTaskColumn,
  onReorderTasks,
  onUpdateTask,
  onAssignTask,
  searchQuery = '',
  advancedFilters,
  isFocusMode = false,
  onToggleFocusMode,
  wsStatus = 'OPEN',
  connectedPeersCount = 1,
  onSimulateRemoteWSEvent,
}) => {
  const [filterText, setFilterText] = useState(searchQuery);
  const [selectedTag, setSelectedTag] = useState<string | null>(
    advancedFilters?.kanbanTag && advancedFilters.kanbanTag !== 'Todos'
      ? advancedFilters.kanbanTag
      : null
  );
  const [selectedPriority, setSelectedPriority] = useState<string | null>(
    advancedFilters?.kanbanPriority &&
      advancedFilters.kanbanPriority !== 'Todas'
      ? advancedFilters.kanbanPriority
      : null
  );
  const [selectedAssignee, setSelectedAssignee] = useState<string | null>(
    advancedFilters?.kanbanAssignee &&
      advancedFilters.kanbanAssignee !== 'Todos'
      ? advancedFilters.kanbanAssignee
      : null
  );

  useEffect(() => {
    setFilterText(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    if (advancedFilters) {
      setSelectedTag(
        advancedFilters.kanbanTag !== 'Todos' ? advancedFilters.kanbanTag : null
      );
      setSelectedPriority(
        advancedFilters.kanbanPriority !== 'Todas'
          ? advancedFilters.kanbanPriority
          : null
      );
      setSelectedAssignee(
        advancedFilters.kanbanAssignee !== 'Todos'
          ? advancedFilters.kanbanAssignee
          : null
      );
    }
  }, [advancedFilters]);

  const [viewMode, setViewMode] = useState<
    'board' | 'list' | 'timeline' | 'calendar'
  >('board');
  const [listGroupBy, setListGroupBy] = useState<
    'none' | 'column' | 'priority' | 'assignee'
  >('column');

  // Filter dropdown states
  const [openFilterMenu, setOpenFilterMenu] = useState<
    'tag' | 'priority' | 'assignee' | null
  >(null);

  // Add Task Modal + Inline Column Quick Add
  const [showAddModal, setShowAddModal] = useState(false);
  const [targetColumn, setTargetColumn] =
    useState<KanbanTask['column']>('todo');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] =
    useState<KanbanTask['priority']>('Alta');
  const [newTaskTag, setNewTaskTag] = useState('Frontend');

  const [inlineAddCol, setInlineAddCol] = useState<KanbanTask['column'] | null>(
    null
  );
  const [inlineTaskTitle, setInlineTaskTitle] = useState('');
  const [inlineSubtaskDraft, setInlineSubtaskDraft] = useState('');

  // WIP limits per column (null = disabled/no limit)
  const [wipLimits, setWipLimits] = useState<
    Record<KanbanTask['column'], number | null>
  >({
    todo: null,
    in_progress: 3,
    review: 3,
    done: null,
  });
  const [editingWipCol, setEditingWipCol] =
    useState<KanbanTask['column'] | null>(null);

  // Card menus & popovers
  const [activeTaskMenu, setActiveTaskMenu] = useState<string | null>(null);
  const [activeAssigneeMenuTaskId, setActiveAssigneeMenuTaskId] = useState<
    string | null
  >(null);
  const [editingTagsTaskId, setEditingTagsTaskId] = useState<string | null>(
    null
  );
  const [openSubtasksTaskId, setOpenSubtasksTaskId] = useState<string | null>(
    null
  );
  const [newTagInput, setNewTagInput] = useState('');
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  // Drag & Drop state (supports cross-column AND vertical index indicator)
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dropSlot, setDropSlot] = useState<{
    column: KanbanTask['column'];
    index: number;
  } | null>(null);

  // Right-side Drawer state
  const [selectedTaskForDetail, setSelectedTaskForDetail] =
    useState<KanbanTask | null>(null);
  const [detailTab, setDetailTab] = useState<'all' | 'files' | 'comments'>(
    'all'
  );

  // Undo / Redo Stacks
  const [history, setHistory] = useState<HistoryAction[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryAction[]>([]);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Keep detail drawer synced with real-time WebSocket / parent updates
  useEffect(() => {
    if (selectedTaskForDetail) {
      const latest = tasks.find((t) => t.id === selectedTaskForDetail.id);
      if (latest && latest !== selectedTaskForDetail) {
        setSelectedTaskForDetail(latest);
      }
    }
  }, [tasks, selectedTaskForDetail]);

  const columns: {
    id: KanbanTask['column'];
    label: string;
    color: string;
    badgeBg: string;
  }[] = [
    {
      id: 'todo',
      label: 'Por Hacer',
      color: 'bg-outline',
      badgeBg: 'bg-surface-container-highest text-outline',
    },
    {
      id: 'in_progress',
      label: 'En Proceso',
      color: 'bg-primary-container',
      badgeBg: 'bg-primary-container text-on-primary-container',
    },
    {
      id: 'review',
      label: 'En Review',
      color: 'bg-secondary',
      badgeBg: 'bg-secondary-container text-on-secondary-container',
    },
    {
      id: 'done',
      label: 'Completado',
      color: 'bg-tertiary',
      badgeBg: 'bg-tertiary-container text-on-tertiary-container',
    },
  ];

  const colOrder: KanbanTask['column'][] = [
    'todo',
    'in_progress',
    'review',
    'done',
  ];

  const colLabels: Record<KanbanTask['column'], string> = {
    todo: 'Por Hacer',
    in_progress: 'En Proceso',
    review: 'En Review',
    done: 'Completado',
  };

  const getPrevColumn = (
    current: KanbanTask['column']
  ): KanbanTask['column'] | null => {
    const idx = colOrder.indexOf(current);
    return idx > 0 ? colOrder[idx - 1] : null;
  };

  const getNextColumn = (
    current: KanbanTask['column']
  ): KanbanTask['column'] | null => {
    const idx = colOrder.indexOf(current);
    return idx < colOrder.length - 1 ? colOrder[idx + 1] : null;
  };

  const showNotification = (msg: string) => {
    setFeedbackToast(msg);
    setTimeout(() => {
      setFeedbackToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  // Keyboard Productivity Shortcuts: N / C (new task), / (search), Esc (close drawer/popovers)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if (e.key === 'Escape') {
        setSelectedTaskForDetail(null);
        setShowAddModal(false);
        setInlineAddCol(null);
        setOpenSubtasksTaskId(null);
        setEditingTagsTaskId(null);
        setActiveTaskMenu(null);
        setActiveAssigneeMenuTaskId(null);
        setOpenFilterMenu(null);
        setEditingWipCol(null);
        return;
      }

      if (isEditing) return;

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        (e.key.toLowerCase() === 'n' || e.key.toLowerCase() === 'c') &&
        !e.metaKey &&
        !e.ctrlKey
      ) {
        e.preventDefault();
        setTargetColumn('todo');
        setShowAddModal(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleMoveTask = (
    taskId: string,
    targetCol: KanbanTask['column'],
    targetIndex?: number
  ) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    if (task.column !== targetCol) {
      setHistory((prev) => [
        ...prev,
        { taskId, fromCol: task.column, toCol: targetCol },
      ]);
      setRedoStack([]);
    }

    if (onReorderTasks) {
      onReorderTasks(taskId, targetCol, targetIndex);
    } else {
      onUpdateTaskColumn(taskId, targetCol);
    }

    if (selectedTaskForDetail && selectedTaskForDetail.id === taskId) {
      setSelectedTaskForDetail({ ...selectedTaskForDetail, column: targetCol });
    }

    if (task.column !== targetCol) {
      const isReturning =
        colOrder.indexOf(targetCol) < colOrder.indexOf(task.column);
      showNotification(
        isReturning
          ? `↩ Tarea ${task.code} regresada a "${colLabels[targetCol]}"`
          : `↪ Tarea ${task.code} avanzada a "${colLabels[targetCol]}"`
      );
    }
  };

  const handleUndo = () => {
    if (history.length === 0) {
      showNotification('No hay movimientos recientes para deshacer');
      return;
    }
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, last]);
    onUpdateTaskColumn(last.taskId, last.fromCol);
    const task = tasks.find((t) => t.id === last.taskId);
    showNotification(
      `↺ Deshecho: ${task ? task.code : 'Tarea'} devuelta a "${
        colLabels[last.fromCol]
      }"`
    );
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setHistory((prev) => [...prev, next]);
    onUpdateTaskColumn(next.taskId, next.toCol);
    const task = tasks.find((t) => t.id === next.taskId);
    showNotification(
      `↻ Rehecho: ${task ? task.code : 'Tarea'} movida a "${
        colLabels[next.toCol]
      }"`
    );
  };

  // Toggle subtask directly from card popover
  const handleToggleCardSubtask = (task: KanbanTask, subId: string) => {
    const items = resolveSubtaskItems(task).map((item) =>
      item.id === subId ? { ...item, completed: !item.completed } : item
    );
    const updated = syncTaskWithSubtasks(task, items);
    if (onUpdateTask) onUpdateTask(updated);
    if (selectedTaskForDetail?.id === task.id) {
      setSelectedTaskForDetail(updated);
    }
  };

  const handleQuickAddCardSubtask = (task: KanbanTask, title: string) => {
    const clean = title.trim();
    if (!clean) return;
    const items = [
      ...resolveSubtaskItems(task),
      { id: `st-${Date.now()}`, title: clean, completed: false },
    ];
    const updated = syncTaskWithSubtasks(task, items);
    if (onUpdateTask) onUpdateTask(updated);
    setInlineSubtaskDraft('');
    showNotification(`Subtarea añadida a ${task.code}`);
  };

  const handleAddTagToTask = (task: KanbanTask, tagToAdd: string) => {
    if (!tagToAdd.trim()) return;
    const cleanTag = tagToAdd.trim();
    if (task.tags.includes(cleanTag)) return;

    const updatedTask: KanbanTask = {
      ...task,
      tags: [...task.tags, cleanTag],
    };

    if (onUpdateTask) onUpdateTask(updatedTask);
    if (selectedTaskForDetail?.id === task.id) {
      setSelectedTaskForDetail(updatedTask);
    }
    setNewTagInput('');
    showNotification(`Etiqueta "${cleanTag}" añadida a ${task.code}`);
  };

  const handleRemoveTagFromTask = (task: KanbanTask, tagToRemove: string) => {
    const updatedTags = task.tags.filter((t) => t !== tagToRemove);
    const updatedTask: KanbanTask = {
      ...task,
      tags: updatedTags.length > 0 ? updatedTags : ['General'],
    };

    if (onUpdateTask) onUpdateTask(updatedTask);
    if (selectedTaskForDetail?.id === task.id) {
      setSelectedTaskForDetail(updatedTask);
    }
  };

  const allAvailableTags = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => t.tags.forEach((tag) => set.add(tag)));
    return Array.from(set);
  }, [tasks]);

  const filteredTasks = useMemo(
    () =>
      tasks.filter((t) => {
        if (
          filterText &&
          !t.title.toLowerCase().includes(filterText.toLowerCase()) &&
          !t.code.toLowerCase().includes(filterText.toLowerCase())
        ) {
          return false;
        }
        if (selectedTag && !t.tags.includes(selectedTag)) return false;
        if (selectedPriority && t.priority !== selectedPriority) return false;
        if (selectedAssignee && t.assignee.name !== selectedAssignee)
          return false;
        return true;
      }),
    [tasks, filterText, selectedTag, selectedPriority, selectedAssignee]
  );

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const randomNum = Math.floor(100 + Math.random() * 900);
    onAddTask({
      code: `NEX-${randomNum}`,
      title: newTaskTitle.trim(),
      description: 'Tarea creada desde el tablero Kanban.',
      column: targetColumn,
      priority: newTaskPriority,
      tags: [newTaskTag],
      subtasks: { completed: 0, total: 2 },
      dueDate: '31 Oct',
      commentsCount: 0,
      comments: [],
      attachmentsCount: 0,
      attachments: [],
      assignee: {
        name: 'Juan Martínez',
        avatarLetter: 'J',
        avatarColor: '#3B82F6',
      },
    });
    setNewTaskTitle('');
    setShowAddModal(false);
    showNotification(`Tarea creada en "${colLabels[targetColumn]}"`);
  };

  const handleInlineCreateSubmit = (
    e: React.FormEvent,
    colId: KanbanTask['column']
  ) => {
    e.preventDefault();
    if (!inlineTaskTitle.trim()) return;
    const randomNum = Math.floor(100 + Math.random() * 900);
    onAddTask({
      code: `NEX-${randomNum}`,
      title: inlineTaskTitle.trim(),
      description: 'Tarea rápida añadida desde columna.',
      column: colId,
      priority: 'Media',
      tags: ['Sprint 42'],
      subtasks: { completed: 0, total: 2 },
      dueDate: '31 Oct',
      commentsCount: 0,
      comments: [],
      attachmentsCount: 0,
      attachments: [],
      assignee: {
        name: 'Juan Martínez',
        avatarLetter: 'J',
        avatarColor: '#3B82F6',
      },
    });
    setInlineTaskTitle('');
    setInlineAddCol(null);
    showNotification(`Tarea rápida creada en "${colLabels[colId]}"`);
  };

  // List view grouped sections
  const listGroups = useMemo(() => {
    if (listGroupBy === 'none') {
      return [{ key: 'all', label: 'Todas las Tareas del Sprint', tasks: filteredTasks }];
    }
    if (listGroupBy === 'column') {
      return columns.map((c) => ({
        key: c.id,
        label: c.label,
        dot: c.color,
        tasks: filteredTasks.filter((t) => t.column === c.id),
      }));
    }
    if (listGroupBy === 'priority') {
      const order: KanbanTask['priority'][] = ['Urgente', 'Alta', 'Media', 'Normal'];
      return order.map((p) => ({
        key: p,
        label: p === 'Normal' ? 'Baja / Normal' : p,
        tasks: filteredTasks.filter((t) => t.priority === p),
      }));
    }
    const assignees = Array.from(new Set(filteredTasks.map((t) => t.assignee.name)));
    return assignees.map((name) => ({
      key: name,
      label: name,
      tasks: filteredTasks.filter((t) => t.assignee.name === name),
    }));
  }, [filteredTasks, listGroupBy]);

  return (
    <div
      className="flex flex-col w-full pb-24"
      onClick={() => {
        setOpenFilterMenu(null);
        setActiveTaskMenu(null);
        setActiveAssigneeMenuTaskId(null);
        setEditingWipCol(null);
      }}
    >
      {/* Toast Notification */}
      {feedbackToast && (
        <div className="fixed top-20 right-8 z-50 px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface shadow-2xl flex items-center gap-2 border border-primary/40 animate-fade-in font-label-md text-label-md">
          <span className="material-symbols-outlined text-[18px] text-primary">
            sync_alt
          </span>
          <span>{feedbackToast}</span>
        </div>
      )}

      {/* Sub-header Operativo / Context Bar (Sprint 42 + Discrete View Switcher) */}
      <div className="px-3.5 sm:px-space-lg py-space-md bg-surface-container-low flex flex-col xl:flex-row xl:items-center justify-between gap-space-md shadow-sm border-b border-outline-variant/15">
        <div className="flex flex-wrap items-center gap-2 sm:gap-space-md">
          <div className="flex items-center gap-space-xs">
            <span className="p-1 rounded-md bg-primary-container text-on-primary-container">
              <span className="material-symbols-outlined text-[18px]">
                view_kanban
              </span>
            </span>
            <span className="font-headline-md text-title-md text-on-surface tracking-tight font-semibold">
              Tablero de Ejecución
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 px-3 sm:px-space-md py-1 rounded-2xl sm:rounded-full bg-surface-container-high text-on-surface border border-outline-variant/15">
            <span className="font-label-sm text-label-sm font-semibold tracking-wide text-primary">
              Sprint 42
            </span>
            <span className="text-outline font-code-sm text-code-sm">•</span>
            <span className="font-body-md text-body-md text-on-surface-variant tabular-nums">
              {tasks.length} Tareas Activas
            </span>
            <span className="text-outline font-code-sm text-code-sm">•</span>
            <div className="flex items-center gap-1.5">
              <div className="w-14 h-1.5 rounded-full bg-surface-container-lowest overflow-hidden">
                <div
                  className="h-full bg-tertiary rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.round(
                      (tasks.filter((t) => t.column === 'done').length /
                        (tasks.length || 1)) *
                        100
                    )}%`,
                  }}
                />
              </div>
              <span className="font-label-sm text-label-sm font-bold text-tertiary tabular-nums">
                {Math.round(
                  (tasks.filter((t) => t.column === 'done').length /
                    (tasks.length || 1)) *
                    100
                )}
                %
              </span>
            </div>
          </div>
        </div>

        {/* Switcher de Vistas discreto */}
        <div className="flex items-center p-1 rounded-xl bg-surface-container-lowest self-start xl:self-auto shadow-inner border border-outline-variant/20 max-w-full overflow-x-auto">
          <button
            className={`flex items-center gap-1.5 px-space-md py-1 rounded-lg font-label-md text-label-md font-semibold transition-all whitespace-nowrap shrink-0 ${
              viewMode === 'board'
                ? 'bg-surface-container-high text-primary shadow-sm'
                : 'text-outline hover:text-on-surface'
            }`}
            type="button"
            onClick={() => setViewMode('board')}
          >
            <span className="material-symbols-outlined text-[16px]">
              view_column
            </span>
            <span>Tablero</span>
          </button>
          <button
            className={`flex items-center gap-1.5 px-space-md py-1 rounded-lg font-label-md text-label-md transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'list'
                ? 'bg-surface-container-high text-primary font-semibold shadow-sm'
                : 'text-outline hover:text-on-surface'
            }`}
            type="button"
            onClick={() => setViewMode('list')}
          >
            <span className="material-symbols-outlined text-[16px]">
              format_list_bulleted
            </span>
            <span>Lista</span>
          </button>
          <button
            className={`flex items-center gap-1.5 px-space-md py-1 rounded-lg font-label-md text-label-md transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'timeline'
                ? 'bg-surface-container-high text-primary font-semibold shadow-sm'
                : 'text-outline hover:text-on-surface'
            }`}
            type="button"
            onClick={() => setViewMode('timeline')}
          >
            <span className="material-symbols-outlined text-[16px]">
              timeline
            </span>
            <span>Cronograma</span>
          </button>
          <button
            className="flex items-center gap-1.5 px-space-md py-1 rounded-lg text-outline hover:text-on-surface transition-colors font-label-md text-label-md whitespace-nowrap shrink-0"
            type="button"
            onClick={() => onNavigate('agenda')}
          >
            <span className="material-symbols-outlined text-[16px]">
              calendar_month
            </span>
            <span>Calendario</span>
          </button>
        </div>

        {/* Modo Focus Toggle Button */}
        <button
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-xl font-label-md text-label-md font-semibold transition-all shadow-sm whitespace-nowrap shrink-0 ${
            isFocusMode
              ? 'bg-primary text-on-primary shadow-md ring-2 ring-primary/40'
              : 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest border border-outline-variant/20'
          }`}
          type="button"
          onClick={onToggleFocusMode}
          title="Alternar Modo Focus para maximizar espacio de trabajo"
        >
          <span className="material-symbols-outlined text-[16px]">
            fullscreen
          </span>
          <span>{isFocusMode ? 'Salir Focus' : 'Modo Focus'}</span>
        </button>
      </div>

      {/* Barra de Filtros, Búsqueda y Acción Rápida */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="px-3.5 sm:px-space-lg py-space-sm bg-surface-container flex flex-wrap items-center justify-between gap-space-md border-b border-outline-variant/10"
      >
        <div className="flex flex-wrap items-center gap-space-xs">
          {/* Filtro Etiqueta (Dropdown Real) */}
          <div className="relative">
            <button
              onClick={() =>
                setOpenFilterMenu(openFilterMenu === 'tag' ? null : 'tag')
              }
              className={`flex items-center gap-1.5 px-space-sm py-1.5 rounded-lg transition-colors font-label-md text-label-md whitespace-nowrap shrink-0 ${
                selectedTag
                  ? 'bg-primary-container text-on-primary-container font-semibold'
                  : 'bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface'
              }`}
              type="button"
            >
              <span className="material-symbols-outlined text-outline text-[16px]">
                label
              </span>
              <span>Etiqueta {selectedTag && `(${selectedTag})`}</span>
              <span className="material-symbols-outlined text-outline text-[14px]">
                expand_more
              </span>
            </button>

            {openFilterMenu === 'tag' && (
              <div className="absolute left-0 top-full mt-1.5 w-48 rounded-xl bg-surface-container-high/95 backdrop-blur-xl shadow-2xl border border-outline-variant/25 p-1.5 z-40 text-xs space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTag(null);
                    setOpenFilterMenu(null);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg ${
                    !selectedTag
                      ? 'bg-primary-container text-on-primary-container font-semibold'
                      : 'text-on-surface hover:bg-surface-container'
                  }`}
                >
                  Todas las etiquetas
                </button>
                {allAvailableTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setSelectedTag(tag);
                      setOpenFilterMenu(null);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg ${
                      selectedTag === tag
                        ? 'bg-primary-container text-on-primary-container font-semibold'
                        : 'text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Filtro Prioridad (Dropdown Real) */}
          <div className="relative">
            <button
              onClick={() =>
                setOpenFilterMenu(
                  openFilterMenu === 'priority' ? null : 'priority'
                )
              }
              className={`flex items-center gap-1.5 px-space-sm py-1.5 rounded-lg transition-colors font-label-md text-label-md whitespace-nowrap shrink-0 ${
                selectedPriority
                  ? 'bg-error-container text-error font-semibold'
                  : 'bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface'
              }`}
              type="button"
            >
              <span className="material-symbols-outlined text-outline text-[16px]">
                flag
              </span>
              <span>
                Prioridad {selectedPriority && `(${selectedPriority})`}
              </span>
              <span className="material-symbols-outlined text-outline text-[14px]">
                expand_more
              </span>
            </button>

            {openFilterMenu === 'priority' && (
              <div className="absolute left-0 top-full mt-1.5 w-44 rounded-xl bg-surface-container-high/95 backdrop-blur-xl shadow-2xl border border-outline-variant/25 p-1.5 z-40 text-xs space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPriority(null);
                    setOpenFilterMenu(null);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg ${
                    !selectedPriority
                      ? 'bg-primary-container text-on-primary-container font-semibold'
                      : 'text-on-surface hover:bg-surface-container'
                  }`}
                >
                  Todas
                </button>
                {(['Urgente', 'Alta', 'Media', 'Normal'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setSelectedPriority(p);
                      setOpenFilterMenu(null);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg ${
                      selectedPriority === p
                        ? 'bg-error-container text-error font-semibold'
                        : 'text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    {p === 'Normal' ? 'Baja / Normal' : p}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Input de búsqueda con shortcut "/" */}
          <div className="relative flex items-center w-full sm:w-auto sm:ml-1">
            <span className="material-symbols-outlined absolute left-2.5 text-outline text-[16px]">
              filter_alt
            </span>
            <input
              ref={searchInputRef}
              className="bg-surface-container-lowest text-on-surface placeholder:text-outline text-label-md font-label-md pl-8 pr-8 py-1.5 rounded-lg outline-none focus:ring-1 focus:ring-primary w-full sm:w-52 transition-all border border-outline-variant/20"
              placeholder="Filtrar tickets... (/)"
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
            {filterText && (
              <button
                type="button"
                onClick={() => setFilterText('')}
                className="absolute right-2 text-outline hover:text-on-surface text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {(selectedTag || selectedPriority || selectedAssignee || filterText) && (
            <button
              type="button"
              onClick={() => {
                setSelectedTag(null);
                setSelectedPriority(null);
                setSelectedAssignee(null);
                setFilterText('');
              }}
              className="px-2 py-1 text-[11px] text-outline hover:text-primary font-medium"
            >
              Limpiar filtros
            </button>
          )}
        </div>

        {/* CTA Nueva Tarea & WebSocket Sync Controls */}
        <div className="flex items-center gap-space-xs flex-wrap">
          {viewMode === 'list' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-container-lowest border border-outline-variant/20 text-xs">
              <span className="text-outline text-[11px]">Agrupar:</span>
              <select
                value={listGroupBy}
                onChange={(e) =>
                  setListGroupBy(e.target.value as typeof listGroupBy)
                }
                className="bg-transparent text-on-surface font-semibold outline-none cursor-pointer"
              >
                <option value="column" className="bg-surface-container">
                  Estado
                </option>
                <option value="priority" className="bg-surface-container">
                  Prioridad
                </option>
                <option value="assignee" className="bg-surface-container">
                  Asignado
                </option>
                <option value="none" className="bg-surface-container">
                  Sin agrupar
                </option>
              </select>
            </div>
          )}

          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/20 text-xs"
            title="Estado de sincronización WebSocket en tiempo real entre usuarios conectados"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                wsStatus === 'OPEN' ? 'bg-tertiary animate-pulse' : 'bg-amber-400'
              }`}
            />
            <span className="font-mono text-[11px] text-on-surface-variant font-medium tabular-nums">
              {wsStatus === 'OPEN' ? 'WS Live' : 'Conectando...'} (
              {connectedPeersCount})
            </span>
          </div>

          {onSimulateRemoteWSEvent && (
            <button
              type="button"
              onClick={() => {
                onSimulateRemoteWSEvent();
                showNotification('⚡ Evento WebSocket remoto simulado');
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-primary font-label-md text-xs font-semibold transition-all border border-primary/30 active:scale-95 whitespace-nowrap shrink-0"
              title="Simula que otro usuario conectado mueve una tarea o cambia un asignado vía WebSockets"
            >
              <span className="material-symbols-outlined text-[16px]">
                sync
              </span>
              <span>Simular Sync WS</span>
            </button>
          )}

          <button
            className="flex items-center gap-1.5 px-space-md py-1.5 rounded-lg bg-primary-container hover:bg-primary text-on-primary-container hover:text-on-primary font-label-md text-label-md font-semibold transition-all shadow-md active:scale-95 whitespace-nowrap shrink-0"
            type="button"
            onClick={() => {
              setTargetColumn('todo');
              setShowAddModal(true);
            }}
            title="Crear nueva tarea (atajo N o C)"
          >
            <span className="material-symbols-outlined text-[18px]">
              add_task
            </span>
            <span>Nueva Tarea</span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* VISTA TABLERO (BOARD VIEW)                                            */}
      {/* ===================================================================== */}
      {viewMode === 'board' ? (
        <div className="p-3.5 sm:p-space-lg w-full">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-space-lg items-start">
            {columns.map((col) => {
              const colTasks = filteredTasks.filter((t) => t.column === col.id);
              const wipLimit = wipLimits[col.id];
              const isWipExceeded =
                typeof wipLimit === 'number' && colTasks.length > wipLimit;
              const isOverCol = dropSlot?.column === col.id;

              return (
                <div
                  key={col.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!dropSlot || dropSlot.column !== col.id) {
                      setDropSlot({
                        column: col.id,
                        index: colTasks.length,
                      });
                    }
                  }}
                  onDragLeave={(e) => {
                    const related = e.relatedTarget as Node | null;
                    if (!e.currentTarget.contains(related)) {
                      setDropSlot((prev) =>
                        prev?.column === col.id ? null : prev
                      );
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const taskId =
                      e.dataTransfer.getData('text/plain') || draggedTaskId;
                    const targetIdx =
                      dropSlot?.column === col.id
                        ? dropSlot.index
                        : colTasks.length;
                    setDropSlot(null);
                    setDraggedTaskId(null);
                    if (taskId) {
                      handleMoveTask(taskId, col.id, targetIdx);
                    }
                  }}
                  className={`flex flex-col bg-surface-container-low rounded-xl p-space-md gap-space-sm border transition-all duration-200 ${
                    isOverCol
                      ? 'border-primary ring-2 ring-primary/30 bg-surface-container'
                      : isWipExceeded
                      ? 'border-amber-400/50 bg-amber-500/[0.03]'
                      : 'border-outline-variant/15'
                  }`}
                >
                  {/* Encabezado Inteligente de Columna con Contador, Límite WIP y + */}
                  <div
                    className="flex items-center justify-between pb-1 relative"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${col.color}`} />
                      <span className="font-title-md text-title-md text-on-surface font-semibold truncate">
                        {col.label}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-label-sm text-label-sm font-bold tabular-nums ${
                          isWipExceeded
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                            : 'bg-surface-container-high text-outline'
                        }`}
                      >
                        {colTasks.length}
                      </span>

                      {/* WIP Limit Indicator */}
                      <button
                        type="button"
                        onClick={() =>
                          setEditingWipCol(
                            editingWipCol === col.id ? null : col.id
                          )
                        }
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition-colors ${
                          isWipExceeded
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40 font-bold'
                            : 'text-outline/70 hover:text-on-surface hover:bg-surface-container-high'
                        }`}
                        title="Configurar límite WIP recomendado"
                      >
                        {wipLimit ? `WIP ${wipLimit}` : 'WIP ∞'}
                      </button>
                    </div>

                    <button
                      className="p-1 rounded-lg hover:bg-surface-container-high text-outline hover:text-on-surface transition-colors shrink-0"
                      type="button"
                      onClick={() => {
                        setInlineAddCol(inlineAddCol === col.id ? null : col.id);
                        setInlineTaskTitle('');
                      }}
                      title={`Añadir tarjeta rápida en ${col.label}`}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        add
                      </span>
                    </button>

                    {/* WIP Limit Quick Popover */}
                    {editingWipCol === col.id && (
                      <div className="absolute left-0 top-full mt-1.5 w-52 rounded-xl bg-surface-container-high/95 backdrop-blur-xl shadow-2xl border border-outline-variant/30 p-2.5 z-40 text-xs space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-on-surface">
                          <span>Límite WIP ({col.label})</span>
                          <button
                            type="button"
                            onClick={() => setEditingWipCol(null)}
                            className="text-outline hover:text-on-surface"
                          >
                            ✕
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {[null, 2, 3, 4, 6].map((val) => (
                            <button
                              key={String(val)}
                              type="button"
                              onClick={() => {
                                setWipLimits((prev) => ({
                                  ...prev,
                                  [col.id]: val,
                                }));
                                setEditingWipCol(null);
                              }}
                              className={`flex-1 py-1 rounded-lg font-mono text-[11px] border ${
                                wipLimit === val
                                  ? 'bg-primary-container border-primary text-on-primary-container font-bold'
                                  : 'bg-surface-container border-outline-variant/20 text-on-surface-variant'
                              }`}
                            >
                              {val === null ? '∞' : val}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {isWipExceeded && (
                    <div className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-400/25 text-[11px] text-amber-200 flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[14px] text-amber-400">
                        warning
                      </span>
                      <span>
                        Límite WIP superado ({colTasks.length}/{wipLimit})
                      </span>
                    </div>
                  )}

                  {/* Inline Quick Add Form inside Column */}
                  {inlineAddCol === col.id && (
                    <form
                      onSubmit={(e) => handleInlineCreateSubmit(e, col.id)}
                      onClick={(e) => e.stopPropagation()}
                      className="p-2.5 rounded-xl bg-surface-container border border-primary/40 space-y-2 animate-fade-in"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={inlineTaskTitle}
                        onChange={(e) => setInlineTaskTitle(e.target.value)}
                        placeholder={`Nueva tarea en ${col.label}...`}
                        className="w-full bg-surface-container-lowest text-on-surface px-2.5 py-1.5 rounded-lg border border-outline-variant/25 focus:border-primary text-xs outline-none"
                      />
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInlineAddCol(null)}
                          className="px-2 py-1 text-[11px] text-outline hover:text-on-surface"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={!inlineTaskTitle.trim()}
                          className="px-2.5 py-1 rounded-lg bg-primary text-on-primary text-[11px] font-semibold disabled:opacity-40"
                        >
                          Crear
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Tarjetas Contenedor */}
                  <div className="flex flex-col gap-space-sm min-h-[160px]">
                    <AnimatePresence mode="popLayout">
                      {colTasks.length === 0 ? (
                        <motion.div
                          key="empty"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="h-28 rounded-xl border border-dashed border-outline-variant/30 flex flex-col items-center justify-center text-outline text-[12px] p-2 text-center select-none"
                        >
                          <span>Arrastra tareas aquí</span>
                          <span className="text-[10px] opacity-70">
                            o presiona "+" en la cabecera
                          </span>
                        </motion.div>
                      ) : (
                        colTasks.map((task, idx) => {
                          const prevCol = getPrevColumn(task.column);
                          const nextCol = getNextColumn(task.column);
                          const attachmentCount = task.attachments
                            ? task.attachments.length
                            : task.attachmentsCount || 0;
                          const commentCount = task.comments
                            ? task.comments.length
                            : task.commentsCount || 0;
                          const resolvedSubtasks = resolveSubtaskItems(task);
                          const subCompleted = resolvedSubtasks.filter(
                            (s) => s.completed
                          ).length;
                          const subTotal = resolvedSubtasks.length;
                          const subPct =
                            subTotal > 0
                              ? Math.round((subCompleted / subTotal) * 100)
                              : 0;

                          const showIndicatorBefore =
                            dropSlot?.column === col.id &&
                            dropSlot.index === idx;
                          const showIndicatorAfter =
                            dropSlot?.column === col.id &&
                            idx === colTasks.length - 1 &&
                            dropSlot.index === colTasks.length;

                          return (
                            <React.Fragment key={task.id}>
                              {showIndicatorBefore && (
                                <div className="h-1 rounded-full bg-gradient-to-r from-primary to-tertiary shadow-[0_0_10px_rgba(99,102,241,0.65)] transition-all" />
                              )}

                              <motion.div
                                layout
                                layoutId={task.id}
                                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.96, y: -10 }}
                                transition={{
                                  type: 'spring',
                                  damping: 26,
                                  stiffness: 300,
                                }}
                                draggable
                                onDragStart={(e) => {
                                  setDraggedTaskId(task.id);
                                  (e as any).dataTransfer.setData(
                                    'text/plain',
                                    task.id
                                  );
                                }}
                                onDragEnd={() => {
                                  setDraggedTaskId(null);
                                  setDropSlot(null);
                                }}
                                onDragOver={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  const rect =
                                    e.currentTarget.getBoundingClientRect();
                                  const isUpperHalf =
                                    e.clientY - rect.top < rect.height / 2;
                                  setDropSlot({
                                    column: col.id,
                                    index: isUpperHalf ? idx : idx + 1,
                                  });
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedTaskForDetail(task);
                                  setDetailTab('all');
                                }}
                                className={`p-space-md rounded-xl bg-surface-container hover:bg-surface-container-high transition-all duration-150 shadow-md flex flex-col gap-space-xs group relative border border-outline-variant/10 hover:border-primary/50 cursor-pointer ${
                                  draggedTaskId === task.id
                                    ? 'opacity-45 scale-[0.98]'
                                    : ''
                                } ${
                                  task.priority === 'Urgente' ? 'shadow-xl' : ''
                                }`}
                              >
                                {task.priority === 'Urgente' && (
                                  <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-error to-error-container rounded-t-xl" />
                                )}

                                {/* Header: Ticket Code + Priority Badge */}
                                <div className="flex items-center justify-between">
                                  <span
                                    className={`font-code-sm text-code-sm tracking-wider uppercase font-semibold ${
                                      task.column === 'done'
                                        ? 'text-outline line-through'
                                        : 'text-primary'
                                    }`}
                                  >
                                    {task.code}
                                  </span>

                                  {task.approvalBadge ? (
                                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-tertiary-container text-on-tertiary font-label-sm text-label-sm font-semibold">
                                      <span className="material-symbols-outlined text-[12px]">
                                        check_circle
                                      </span>
                                      {task.approvalBadge}
                                    </span>
                                  ) : task.priority === 'Urgente' ? (
                                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-error-container text-error font-label-sm text-label-sm font-bold">
                                      <span className="material-symbols-outlined text-[12px]">
                                        warning
                                      </span>{' '}
                                      Urgente
                                    </span>
                                  ) : task.priority === 'Alta' ? (
                                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-surface-container-highest text-error font-label-sm text-label-sm font-semibold">
                                      <span className="material-symbols-outlined text-[12px]">
                                        keyboard_double_arrow_up
                                      </span>{' '}
                                      Alta
                                    </span>
                                  ) : (
                                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-surface-container-highest text-secondary font-label-sm text-label-sm font-semibold">
                                      <span className="material-symbols-outlined text-[12px]">
                                        drag_handle
                                      </span>{' '}
                                      {task.priority}
                                    </span>
                                  )}
                                </div>

                                {/* Título claro */}
                                <h4
                                  className={`font-title-md text-body-lg font-semibold group-hover:text-primary transition-colors ${
                                    task.column === 'done'
                                      ? 'text-on-surface-variant line-through'
                                      : 'text-on-surface'
                                  }`}
                                >
                                  {task.title}
                                </h4>

                                {/* Etiquetas principales (+ etiqueta aparece limpio al hacer hover/focus) */}
                                <div
                                  className="flex flex-wrap items-center gap-1.5 my-0.5"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {task.tags.map((tag, tIdx) => (
                                    <span
                                      key={tIdx}
                                      className="px-2 py-0.5 rounded bg-surface-container-highest text-on-surface-variant font-label-sm text-label-sm flex items-center gap-1 group/tag"
                                    >
                                      {tag}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleRemoveTagFromTask(task, tag)
                                        }
                                        className="opacity-0 group-hover/tag:opacity-100 hover:text-error transition-opacity text-[11px]"
                                        title="Eliminar etiqueta"
                                      >
                                        ×
                                      </button>
                                    </span>
                                  ))}

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingTagsTaskId(
                                        editingTagsTaskId === task.id
                                          ? null
                                          : task.id
                                      );
                                    }}
                                    className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 px-1.5 py-0.5 rounded bg-surface-container-high hover:bg-primary-container hover:text-primary text-outline text-[11px] flex items-center gap-0.5 transition-all"
                                    title="Añadir etiqueta"
                                  >
                                    <span className="material-symbols-outlined text-[12px]">
                                      add
                                    </span>
                                    <span>etiqueta</span>
                                  </button>
                                </div>

                                {/* Mini popover de edición de etiquetas */}
                                {editingTagsTaskId === task.id && (
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="p-2.5 bg-surface-container-high rounded-xl border border-outline-variant/30 shadow-xl flex flex-col gap-2 my-1 animate-fade-in text-xs z-30"
                                  >
                                    <div className="flex items-center justify-between text-outline font-semibold text-[11px]">
                                      <span>Nueva Etiqueta ({task.code})</span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setEditingTagsTaskId(null)
                                        }
                                        className="hover:text-on-surface"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="text"
                                        autoFocus
                                        placeholder="Nombre de etiqueta..."
                                        value={newTagInput}
                                        onChange={(e) =>
                                          setNewTagInput(e.target.value)
                                        }
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleAddTagToTask(
                                              task,
                                              newTagInput
                                            );
                                          }
                                        }}
                                        className="flex-1 bg-surface-container-lowest text-on-surface px-2 py-1 rounded-lg border border-outline-variant/30 outline-none focus:border-primary text-xs"
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleAddTagToTask(task, newTagInput)
                                        }
                                        className="px-2.5 py-1 bg-primary text-on-primary rounded-lg font-semibold hover:bg-primary-fixed text-xs"
                                      >
                                        Añadir
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {/* Progreso de Subtareas + Desplegable Rápido Interactivo */}
                                {subTotal > 0 && (
                                  <div
                                    className="relative mt-1"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setOpenSubtasksTaskId(
                                          openSubtasksTaskId === task.id
                                            ? null
                                            : task.id
                                        )
                                      }
                                      className="w-full flex flex-col gap-1 text-left rounded-lg p-1 -m-1 hover:bg-surface-container-highest/50 transition-colors"
                                      title="Haz clic para marcar o desmarcar subtareas aquí mismo"
                                    >
                                      <div className="flex justify-between items-center text-outline font-label-sm text-label-sm">
                                        <span className="flex items-center gap-1">
                                          <span>Subtareas</span>
                                          <span className="material-symbols-outlined text-[13px] opacity-70">
                                            {openSubtasksTaskId === task.id
                                              ? 'expand_less'
                                              : 'expand_more'}
                                          </span>
                                        </span>
                                        <span className="font-code-sm text-code-sm tabular-nums">
                                          {subCompleted}/{subTotal} ({subPct}%)
                                        </span>
                                      </div>
                                      <div className="w-full h-1.5 rounded-full bg-surface-container-lowest overflow-hidden">
                                        <div
                                          className={`h-full rounded-full transition-all duration-300 ${
                                            subCompleted === subTotal
                                              ? 'bg-tertiary'
                                              : 'bg-primary-container'
                                          }`}
                                          style={{ width: `${subPct}%` }}
                                        />
                                      </div>
                                    </button>

                                    {/* Quick Inline Subtasks Checklist Popover */}
                                    {openSubtasksTaskId === task.id && (
                                      <div className="mt-2 p-2.5 rounded-xl bg-surface-container-high/95 backdrop-blur-xl border border-primary/30 shadow-2xl space-y-1.5 z-30 animate-fade-in">
                                        <div className="flex items-center justify-between text-[10px] font-mono uppercase text-outline pb-1 border-b border-outline-variant/15">
                                          <span>Checklist Rápido</span>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setOpenSubtasksTaskId(null)
                                            }
                                            className="hover:text-on-surface"
                                          >
                                            ✕
                                          </button>
                                        </div>
                                        <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
                                          {resolvedSubtasks.map((st) => (
                                            <button
                                              key={st.id}
                                              type="button"
                                              onClick={() =>
                                                handleToggleCardSubtask(
                                                  task,
                                                  st.id
                                                )
                                              }
                                              className="w-full flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-surface-container text-left transition-colors"
                                            >
                                              <span
                                                className={`w-3.5 h-3.5 rounded flex items-center justify-center border shrink-0 ${
                                                  st.completed
                                                    ? 'bg-tertiary border-tertiary text-on-tertiary'
                                                    : 'border-outline-variant/70'
                                                }`}
                                              >
                                                {st.completed && (
                                                  <span className="material-symbols-outlined text-[11px] font-bold">
                                                    check
                                                  </span>
                                                )}
                                              </span>
                                              <span
                                                className={`text-[11px] truncate ${
                                                  st.completed
                                                    ? 'line-through text-outline'
                                                    : 'text-on-surface'
                                                }`}
                                              >
                                                {st.title}
                                              </span>
                                            </button>
                                          ))}
                                        </div>
                                        <div className="flex gap-1 pt-1 border-t border-outline-variant/15">
                                          <input
                                            type="text"
                                            value={inlineSubtaskDraft}
                                            onChange={(e) =>
                                              setInlineSubtaskDraft(
                                                e.target.value
                                              )
                                            }
                                            onKeyDown={(e) => {
                                              if (e.key === 'Enter') {
                                                e.preventDefault();
                                                handleQuickAddCardSubtask(
                                                  task,
                                                  inlineSubtaskDraft
                                                );
                                              }
                                            }}
                                            placeholder="+ Nueva subtarea..."
                                            className="flex-1 bg-surface-container-lowest text-on-surface px-2 py-1 rounded text-[11px] border border-outline-variant/25 outline-none"
                                          />
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleQuickAddCardSubtask(
                                                task,
                                                inlineSubtaskDraft
                                              )
                                            }
                                            className="px-2 py-1 rounded bg-primary text-on-primary text-[10px] font-bold"
                                          >
                                            +
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Metadata Footer */}
                                <div className="flex items-center justify-between pt-2 mt-1 border-t border-outline-variant/10">
                                  <div className="flex items-center gap-2 text-outline font-label-sm text-label-sm flex-wrap">
                                    {task.dueDate && (
                                      <span
                                        className="flex items-center gap-1"
                                        title="Fecha límite"
                                      >
                                        <span className="material-symbols-outlined text-[14px]">
                                          event
                                        </span>{' '}
                                        {task.dueDate}
                                      </span>
                                    )}

                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedTaskForDetail(task);
                                        setDetailTab('comments');
                                      }}
                                      className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                                        commentCount > 0
                                          ? 'bg-secondary-container/40 text-secondary border border-secondary/30 hover:bg-secondary-container'
                                          : 'text-outline/60 hover:text-outline'
                                      }`}
                                      title={`${commentCount} comentarios`}
                                    >
                                      <span className="material-symbols-outlined text-[13px]">
                                        chat_bubble
                                      </span>
                                      <span className="tabular-nums">
                                        {commentCount}
                                      </span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedTaskForDetail(task);
                                        setDetailTab('files');
                                      }}
                                      className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                                        attachmentCount > 0
                                          ? 'bg-primary-container/40 text-primary border border-primary/30 hover:bg-primary-container'
                                          : 'text-outline/60 hover:text-outline'
                                      }`}
                                      title={`${attachmentCount} archivos adjuntos`}
                                    >
                                      <span className="material-symbols-outlined text-[13px]">
                                        attach_file
                                      </span>
                                      <span className="tabular-nums">
                                        {attachmentCount}
                                      </span>
                                    </button>
                                  </div>

                                  <div
                                    className="relative"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setActiveAssigneeMenuTaskId(
                                          activeAssigneeMenuTaskId === task.id
                                            ? null
                                            : task.id
                                        )
                                      }
                                      className="flex items-center gap-1 px-1 py-0.5 rounded-full hover:bg-surface-container-highest transition-colors cursor-pointer"
                                      title={`Asignado a ${task.assignee.name}`}
                                    >
                                      <div
                                        className="w-6 h-6 rounded-full text-white flex items-center justify-center font-label-sm text-label-sm font-bold shadow-sm ring-1 ring-white/10"
                                        style={{
                                          backgroundColor:
                                            task.assignee.avatarColor,
                                        }}
                                      >
                                        {task.assignee.avatarLetter}
                                      </div>
                                    </button>

                                    {activeAssigneeMenuTaskId === task.id && (
                                      <div className="absolute bottom-full right-0 mb-1.5 w-48 rounded-xl bg-surface-container-high/95 backdrop-blur-xl shadow-2xl border border-outline-variant/30 p-1.5 flex flex-col gap-0.5 z-40 text-xs animate-fade-in">
                                        <div className="px-2 py-1 text-outline font-label-sm text-[10px] uppercase font-semibold border-b border-outline-variant/15 mb-0.5">
                                          Reasignar tarea a:
                                        </div>
                                        {(teamMembers.length > 0
                                          ? teamMembers
                                          : [
                                              {
                                                id: '1',
                                                name: 'Juan Martínez',
                                                avatarLetter: 'J',
                                                avatarColor: '#3B82F6',
                                              },
                                              {
                                                id: '2',
                                                name: 'María Gómez',
                                                avatarLetter: 'M',
                                                avatarColor: '#EC4899',
                                              },
                                              {
                                                id: '3',
                                                name: 'Carlos Ramos',
                                                avatarLetter: 'C',
                                                avatarColor: '#10B981',
                                              },
                                              {
                                                id: '4',
                                                name: 'Sarah Chen',
                                                avatarLetter: 'S',
                                                avatarColor: '#F59E0B',
                                              },
                                            ]
                                        ).map((member) => {
                                          const isCurrent =
                                            task.assignee.name === member.name;
                                          return (
                                            <button
                                              key={member.id}
                                              type="button"
                                              onClick={() => {
                                                const nextAssignee = {
                                                  name: member.name,
                                                  avatarLetter:
                                                    member.avatarLetter.slice(
                                                      0,
                                                      1
                                                    ),
                                                  avatarColor:
                                                    member.avatarColor,
                                                };
                                                if (onAssignTask) {
                                                  onAssignTask(
                                                    task.id,
                                                    nextAssignee
                                                  );
                                                } else if (onUpdateTask) {
                                                  onUpdateTask({
                                                    ...task,
                                                    assignee: nextAssignee,
                                                  });
                                                }
                                                setActiveAssigneeMenuTaskId(
                                                  null
                                                );
                                                showNotification(
                                                  `👤 ${task.code} asignada a ${member.name}`
                                                );
                                              }}
                                              className={`px-2 py-1.5 rounded-lg text-left transition-colors flex items-center justify-between ${
                                                isCurrent
                                                  ? 'bg-primary-container text-on-primary-container font-semibold'
                                                  : 'text-on-surface hover:bg-surface-container'
                                              }`}
                                            >
                                              <div className="flex items-center gap-2 truncate">
                                                <span
                                                  className="w-5 h-5 rounded-full text-white flex items-center justify-center text-[10px] font-bold shrink-0"
                                                  style={{
                                                    backgroundColor:
                                                      member.avatarColor,
                                                  }}
                                                >
                                                  {member.avatarLetter.slice(
                                                    0,
                                                    1
                                                  )}
                                                </span>
                                                <span className="truncate">
                                                  {member.name}
                                                </span>
                                              </div>
                                              {isCurrent && (
                                                <span className="material-symbols-outlined text-[14px]">
                                                  check
                                                </span>
                                              )}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* CONTROLES BIDIRECCIONALES DISCRETOS (cobran protagonismo en hover / focus) */}
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-outline-variant/10 opacity-45 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity select-none"
                                >
                                  <button
                                    type="button"
                                    disabled={!prevCol}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (prevCol)
                                        handleMoveTask(task.id, prevCol);
                                    }}
                                    className={`flex items-center gap-1 text-[11px] font-semibold px-1.5 py-0.5 rounded transition-colors ${
                                      prevCol
                                        ? 'text-primary hover:bg-primary-container/30 cursor-pointer'
                                        : 'text-outline/30 cursor-not-allowed'
                                    }`}
                                    title={
                                      prevCol
                                        ? `Regresar a "${colLabels[prevCol]}"`
                                        : 'Primera columna'
                                    }
                                  >
                                    <span className="material-symbols-outlined text-[14px]">
                                      arrow_back
                                    </span>
                                    <span>Regresar</span>
                                  </button>

                                  <div className="relative">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveTaskMenu(
                                          activeTaskMenu === task.id
                                            ? null
                                            : task.id
                                        );
                                      }}
                                      className="px-2 py-0.5 rounded text-[10px] text-outline hover:text-on-surface hover:bg-surface-container-high font-mono flex items-center gap-0.5 transition-colors"
                                    >
                                      <span>Mover</span>
                                      <span className="material-symbols-outlined text-[12px]">
                                        unfold_more
                                      </span>
                                    </button>

                                    {activeTaskMenu === task.id && (
                                      <div
                                        onClick={(e) => e.stopPropagation()}
                                        className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 w-44 rounded-xl bg-surface-container-high/95 backdrop-blur-xl shadow-2xl border border-outline-variant/30 p-1 flex flex-col gap-0.5 z-40 text-[12px] animate-fade-in"
                                      >
                                        {columns.map((c) => (
                                          <button
                                            key={c.id}
                                            type="button"
                                            onClick={() => {
                                              handleMoveTask(task.id, c.id);
                                              setActiveTaskMenu(null);
                                            }}
                                            className={`px-2 py-1 rounded text-left transition-colors flex items-center justify-between ${
                                              task.column === c.id
                                                ? 'bg-primary-container text-on-primary-container font-semibold'
                                                : 'text-on-surface hover:bg-surface-container'
                                            }`}
                                          >
                                            <div className="flex items-center gap-1.5">
                                              <span
                                                className={`w-2 h-2 rounded-full ${c.color}`}
                                              />
                                              <span>{c.label}</span>
                                            </div>
                                            {task.column === c.id && (
                                              <span className="text-[10px] font-mono">
                                                actual
                                              </span>
                                            )}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </div>

                                  <button
                                    type="button"
                                    disabled={!nextCol}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (nextCol)
                                        handleMoveTask(task.id, nextCol);
                                    }}
                                    className={`flex items-center gap-1 text-[11px] font-semibold px-1.5 py-0.5 rounded transition-colors ${
                                      nextCol
                                        ? 'text-tertiary hover:bg-tertiary-container/30 cursor-pointer'
                                        : 'text-outline/30 cursor-not-allowed'
                                    }`}
                                    title={
                                      nextCol
                                        ? `Avanzar a "${colLabels[nextCol]}"`
                                        : 'Completado'
                                    }
                                  >
                                    <span>Avanzar</span>
                                    <span className="material-symbols-outlined text-[14px]">
                                      arrow_forward
                                    </span>
                                  </button>
                                </div>
                              </motion.div>

                              {showIndicatorAfter && (
                                <div className="h-1 rounded-full bg-gradient-to-r from-primary to-tertiary shadow-[0_0_10px_rgba(99,102,241,0.65)] transition-all" />
                              )}
                            </React.Fragment>
                          );
                        })
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Botón Agregar Tarea en columna */}
                  <button
                    className="w-full py-2 px-space-sm rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors font-label-md text-label-md flex items-center justify-center gap-1.5 border border-outline-variant/20 hover:border-primary/30"
                    type="button"
                    onClick={() => {
                      setTargetColumn(col.id);
                      setShowAddModal(true);
                    }}
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      add
                    </span>
                    <span>Agregar Tarea</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : viewMode === 'timeline' ? (
        /* VISTA CRONOGRAMA */
        <div className="p-3.5 sm:p-space-lg w-full max-w-6xl mx-auto">
          <div className="bg-surface-container-low rounded-xl border border-outline-variant/20 overflow-hidden shadow-lg">
            <div className="p-3.5 sm:p-4 border-b border-outline-variant/15 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-title-md text-title-md text-on-surface font-semibold">
                Cronograma del Sprint 42
              </h3>
              <span className="text-xs font-mono text-outline">
                {filteredTasks.length} tickets programados
              </span>
            </div>
            <div className="divide-y divide-outline-variant/10">
              {filteredTasks.map((task) => {
                const subPct =
                  task.subtasks.total > 0
                    ? Math.round(
                        (task.subtasks.completed / task.subtasks.total) * 100
                      )
                    : 0;
                return (
                  <div
                    key={task.id}
                    onClick={() => {
                      setSelectedTaskForDetail(task);
                      setDetailTab('all');
                    }}
                    className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 hover:bg-surface-container cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between sm:justify-start gap-2.5 min-w-0 sm:flex-none">
                      <span className="font-mono text-xs font-bold text-primary w-20 shrink-0">
                        {task.code}
                      </span>
                      <div className="flex-1 min-w-0 sm:w-56 sm:flex-none truncate text-sm font-medium text-on-surface">
                        {task.title}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 w-full sm:flex-1">
                      <div className="flex-1 h-2.5 rounded-full bg-surface-container-lowest overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-primary to-tertiary transition-all"
                          style={{ width: `${Math.max(12, subPct)}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono text-outline w-20 text-right shrink-0">
                        {task.dueDate || 'Sin fecha'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* VISTA LISTA AGRUPADA E INSTANTÁNEA */
        <div className="p-3.5 sm:p-space-lg w-full max-w-6xl mx-auto space-y-4">
          {listGroups.map((group) => (
            <div
              key={group.key}
              className="bg-surface-container-low rounded-xl shadow-lg border border-outline-variant/20 overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-outline-variant/15 flex items-center justify-between bg-surface-container/40">
                <div className="flex items-center gap-2">
                  {'dot' in group && group.dot && (
                    <span className={`w-2.5 h-2.5 rounded-full ${group.dot}`} />
                  )}
                  <h3 className="font-title-md text-sm text-on-surface font-semibold">
                    {group.label}
                  </h3>
                </div>
                <span className="text-outline font-mono text-xs tabular-nums">
                  {group.tasks.length} tareas
                </span>
              </div>

              {group.tasks.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-outline">
                  No hay tareas en este grupo con los filtros actuales.
                </div>
              ) : (
                <div className="divide-y divide-outline-variant/10">
                  {group.tasks.map((task) => {
                    const prevCol = getPrevColumn(task.column);
                    const nextCol = getNextColumn(task.column);
                    const attCount = task.attachments
                      ? task.attachments.length
                      : task.attachmentsCount || 0;
                    const comCount = task.comments
                      ? task.comments.length
                      : task.commentsCount || 0;

                    return (
                      <div
                        key={task.id}
                        onClick={() => {
                          setSelectedTaskForDetail(task);
                          setDetailTab('all');
                        }}
                        className="px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-surface-container transition-colors cursor-pointer group"
                      >
                        <div className="flex items-center gap-3 flex-wrap min-w-0">
                          <span className="font-mono text-xs font-bold text-primary shrink-0">
                            {task.code}
                          </span>
                          <span className="font-medium text-sm text-on-surface group-hover:text-primary transition-colors">
                            {task.title}
                          </span>
                          <span className="text-[11px] text-outline">
                            {task.priority}
                          </span>
                          {attCount > 0 && (
                            <span className="text-[11px] text-primary font-mono">
                              📎 {attCount}
                            </span>
                          )}
                          {comCount > 0 && (
                            <span className="text-[11px] text-secondary font-mono">
                              💬 {comCount}
                            </span>
                          )}
                        </div>

                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-2 shrink-0"
                        >
                          <button
                            type="button"
                            disabled={!prevCol}
                            onClick={() =>
                              prevCol && handleMoveTask(task.id, prevCol)
                            }
                            className="p-1.5 rounded-lg bg-surface-container-high hover:text-primary disabled:opacity-30 transition-colors"
                            title="Regresar"
                          >
                            <span className="material-symbols-outlined text-[15px]">
                              arrow_back
                            </span>
                          </button>
                          <select
                            value={task.column}
                            onChange={(e) =>
                              handleMoveTask(
                                task.id,
                                e.target.value as KanbanTask['column']
                              )
                            }
                            className="bg-surface-container-highest text-on-surface font-mono text-xs px-2.5 py-1.5 rounded-lg border border-outline-variant/25 outline-none"
                          >
                            {columns.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={!nextCol}
                            onClick={() =>
                              nextCol && handleMoveTask(task.id, nextCol)
                            }
                            className="p-1.5 rounded-lg bg-surface-container-high hover:text-tertiary disabled:opacity-30 transition-colors"
                            title="Avanzar"
                          >
                            <span className="material-symbols-outlined text-[15px]">
                              arrow_forward
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ===================================================================== */}
      {/* DRAWER LATERAL DERECHO ESTILO LINEAR / NOTION                         */}
      {/* ===================================================================== */}
      <TaskDetailDrawer
        task={selectedTaskForDetail}
        teamMembers={teamMembers}
        initialTab={detailTab}
        columns={columns}
        onClose={() => setSelectedTaskForDetail(null)}
        onUpdateTask={(updated) => {
          setSelectedTaskForDetail(updated);
          if (onUpdateTask) onUpdateTask(updated);
        }}
        onMoveTask={(taskId, targetCol) => handleMoveTask(taskId, targetCol)}
        onAssignTask={onAssignTask}
        onNotify={showNotification}
      />

      {/* Modal para Agregar Nueva Tarea */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-surface-container-lowest/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-surface-container-low rounded-xl p-space-lg shadow-2xl border border-outline-variant/30 flex flex-col gap-space-md animate-fade-in">
            <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center font-bold">
                  +
                </span>
                <h3 className="font-headline-md text-title-md text-on-surface font-semibold">
                  Nueva Tarea ({columns.find((c) => c.id === targetColumn)?.label})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-outline hover:text-on-surface p-1 rounded"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-space-md">
              <div className="space-y-1">
                <label className="font-label-sm text-label-sm uppercase text-outline">
                  Columna Destino
                </label>
                <select
                  value={targetColumn}
                  onChange={(e) =>
                    setTargetColumn(e.target.value as KanbanTask['column'])
                  }
                  className="w-full bg-surface-container-lowest text-on-surface px-space-sm py-2 rounded-lg border border-outline-variant/30 outline-none font-label-md text-label-md"
                >
                  {columns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-label-sm text-label-sm uppercase text-outline">
                  Título de la Tarea
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  placeholder="ej. Implementar cache LRU en cliente"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  className="w-full bg-surface-container-lowest text-on-surface px-space-md py-2 rounded-lg border border-outline-variant/30 focus:border-primary outline-none font-body-md text-body-md"
                />
              </div>

              <div className="grid grid-cols-2 gap-space-sm">
                <div className="space-y-1">
                  <label className="font-label-sm text-label-sm uppercase text-outline">
                    Prioridad
                  </label>
                  <select
                    value={newTaskPriority}
                    onChange={(e) =>
                      setNewTaskPriority(
                        e.target.value as KanbanTask['priority']
                      )
                    }
                    className="w-full bg-surface-container-lowest text-on-surface px-space-sm py-2 rounded-lg border border-outline-variant/30 outline-none font-label-md text-label-md"
                  >
                    <option value="Urgente">Urgente</option>
                    <option value="Alta">Alta</option>
                    <option value="Media">Media</option>
                    <option value="Normal">Normal</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-label-sm text-label-sm uppercase text-outline">
                    Etiqueta Principal
                  </label>
                  <select
                    value={newTaskTag}
                    onChange={(e) => setNewTaskTag(e.target.value)}
                    className="w-full bg-surface-container-lowest text-on-surface px-space-sm py-2 rounded-lg border border-outline-variant/30 outline-none font-label-md text-label-md"
                  >
                    <option value="Backend">Backend</option>
                    <option value="Frontend">Frontend</option>
                    <option value="Real-Time">Real-Time</option>
                    <option value="UI/UX">UI/UX</option>
                    <option value="Seguridad">Seguridad</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-space-md py-2 rounded-lg bg-surface-container-high text-on-surface hover:bg-surface-container-highest font-label-md text-label-md"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-space-md py-2 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold hover:bg-primary-fixed hover:text-on-primary-fixed shadow-md"
                >
                  Crear Tarea
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Barra de Acceso Rápido Flotante Inferior con Deshacer / Rehacer funcional */}
      <div className="fixed bottom-3 sm:bottom-6 left-1/2 transform -translate-x-1/2 z-30 flex items-center gap-space-xs p-1.5 rounded-full bg-surface-container-high/90 backdrop-blur-xl shadow-2xl border border-outline-variant/20 max-w-[calc(100vw-1.5rem)]">
        <div className="hidden sm:flex items-center gap-1.5 px-space-sm">
          <span className="w-2 h-2 rounded-full bg-tertiary" />
          <span className="font-code-sm text-code-sm text-on-surface whitespace-nowrap">
            Auto-sync Yjs: Conectado
          </span>
        </div>
        <div className="hidden sm:block w-px h-4 bg-outline-variant" />
        <button
          className={`p-2 rounded-full transition-colors ${
            history.length > 0
              ? 'hover:bg-surface-container text-primary cursor-pointer active:scale-95'
              : 'text-outline/40 cursor-not-allowed'
          }`}
          title="Deshacer último movimiento de tarea (⌘Z)"
          type="button"
          onClick={handleUndo}
        >
          <span className="material-symbols-outlined text-[18px]">undo</span>
        </button>
        <button
          className={`p-2 rounded-full transition-colors ${
            redoStack.length > 0
              ? 'hover:bg-surface-container text-primary cursor-pointer active:scale-95'
              : 'text-outline/40 cursor-not-allowed'
          }`}
          title="Rehacer movimiento"
          type="button"
          onClick={handleRedo}
        >
          <span className="material-symbols-outlined text-[18px]">redo</span>
        </button>
        <div className="w-px h-4 bg-outline-variant" />
        <button
          className="flex items-center gap-1.5 px-3 sm:px-space-md py-1.5 rounded-full bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary font-label-sm text-label-sm font-bold transition-all shadow-sm whitespace-nowrap shrink-0"
          type="button"
          onClick={() => {
            setTargetColumn('todo');
            setShowAddModal(true);
          }}
          title="Nueva Tarea Rápida (N o C)"
        >
          <span className="material-symbols-outlined text-[16px]">bolt</span>
          <span className="sm:hidden">Nueva</span>
          <span className="hidden sm:inline">Nueva Tarea Rápida</span>
        </button>
      </div>
    </div>
  );
};
