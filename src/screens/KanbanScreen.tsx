import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { KanbanTask, ScreenId, TeamMember } from '../types';
import { TaskWSConnectionState } from '../services/taskWebSocketService';
import { TaskDetailDrawer } from '../components/kanban/TaskDetailDrawer';
import {
  resolveSubtaskItems,
  syncTaskWithSubtasks,
} from '../utils/kanbanSubtasks';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  Select,
} from '../components/ui';
import { getPriorityMeta, PRIORITY_OPTIONS } from '../utils/priority';
import { formatShortDueDate } from '../utils/dates';
import { useToast } from '../contexts/ToastContext';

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
  onDeleteTask?: (taskId: string) => void;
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

type SortBy = 'manual' | 'priority' | 'dueDate' | 'code';

export const KanbanScreen: React.FC<KanbanScreenProps> = ({
  onNavigate,
  tasks,
  teamMembers = [],
  onAddTask,
  onUpdateTaskColumn,
  onReorderTasks,
  onUpdateTask,
  onAssignTask,
  onDeleteTask,
  searchQuery = '',
  advancedFilters,
  isFocusMode = false,
  onToggleFocusMode,
  wsStatus = 'OPEN',
  connectedPeersCount = 1,
  onSimulateRemoteWSEvent,
}) => {
  const { showToast } = useToast();

  const [filterText, setFilterText] = useState(searchQuery);
  const [selectedTag, setSelectedTag] = useState<string | null>(
    advancedFilters?.kanbanTag && advancedFilters.kanbanTag !== 'Todos'
      ? advancedFilters.kanbanTag
      : null
  );
  const [selectedPriority, setSelectedPriority] = useState<string | null>(
    advancedFilters?.kanbanPriority && advancedFilters.kanbanPriority !== 'Todas'
      ? advancedFilters.kanbanPriority
      : null
  );
  const [selectedAssignee, setSelectedAssignee] = useState<string | null>(
    advancedFilters?.kanbanAssignee && advancedFilters.kanbanAssignee !== 'Todos'
      ? advancedFilters.kanbanAssignee
      : null
  );
  const [sortBy, setSortBy] = useState<SortBy>('manual');

  useEffect(() => {
    setFilterText(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    if (advancedFilters) {
      setSelectedTag(advancedFilters.kanbanTag !== 'Todos' ? advancedFilters.kanbanTag : null);
      setSelectedPriority(
        advancedFilters.kanbanPriority !== 'Todas' ? advancedFilters.kanbanPriority : null
      );
      setSelectedAssignee(
        advancedFilters.kanbanAssignee !== 'Todos' ? advancedFilters.kanbanAssignee : null
      );
    }
  }, [advancedFilters]);

  const [viewMode, setViewMode] = useState<'board' | 'list' | 'timeline'>('board');
  const [listGroupBy, setListGroupBy] = useState<'none' | 'column' | 'priority' | 'assignee'>(
    'column'
  );
  const [mobileActiveCol, setMobileActiveCol] = useState<KanbanTask['column']>('todo');

  const [openFilterMenu, setOpenFilterMenu] = useState<
    'tag' | 'priority' | 'assignee' | null
  >(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [targetColumn, setTargetColumn] = useState<KanbanTask['column']>('todo');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<KanbanTask['priority']>('Alta');
  const [newTaskTag, setNewTaskTag] = useState('Frontend');

  const [inlineAddCol, setInlineAddCol] = useState<KanbanTask['column'] | null>(null);
  const [inlineTaskTitle, setInlineTaskTitle] = useState('');
  const [inlineSubtaskDraft, setInlineSubtaskDraft] = useState('');

  const [wipLimits, setWipLimits] = useState<Record<KanbanTask['column'], number | null>>({
    todo: null,
    in_progress: 3,
    review: 3,
    done: null,
  });
  const [editingWipCol, setEditingWipCol] = useState<KanbanTask['column'] | null>(null);

  const [activeTaskMenu, setActiveTaskMenu] = useState<string | null>(null);
  const [activeAssigneeMenuTaskId, setActiveAssigneeMenuTaskId] = useState<string | null>(null);
  const [editingTagsTaskId, setEditingTagsTaskId] = useState<string | null>(null);
  const [openSubtasksTaskId, setOpenSubtasksTaskId] = useState<string | null>(null);
  const [newTagInput, setNewTagInput] = useState('');

  const [taskToDelete, setTaskToDelete] = useState<KanbanTask | null>(null);

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dropSlot, setDropSlot] = useState<{
    column: KanbanTask['column'];
    index: number;
  } | null>(null);

  const [selectedTaskForDetail, setSelectedTaskForDetail] = useState<KanbanTask | null>(null);
  const [detailTab, setDetailTab] = useState<'all' | 'files' | 'comments'>('all');
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);

  const [history, setHistory] = useState<HistoryAction[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryAction[]>([]);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const boardScrollRef = useRef<HTMLDivElement | null>(null);
  const columnRefs = useRef<Record<KanbanTask['column'], HTMLDivElement | null>>({
    todo: null,
    in_progress: null,
    review: null,
    done: null,
  });

  useEffect(() => {
    if (selectedTaskForDetail) {
      const latest = tasks.find((t) => t.id === selectedTaskForDetail.id);
      if (latest && latest !== selectedTaskForDetail) {
        setSelectedTaskForDetail(latest);
      } else if (!latest) {
        setSelectedTaskForDetail(null);
      }
    }
  }, [tasks, selectedTaskForDetail]);

  const columns: {
    id: KanbanTask['column'];
    label: string;
    color: string;
    badgeBg: string;
  }[] = useMemo(
    () => [
      {
        id: 'todo',
        label: 'Por Hacer',
        color: 'bg-outline',
        badgeBg: 'bg-surface-container-highest text-on-surface-variant',
      },
      {
        id: 'in_progress',
        label: 'En Proceso',
        color: 'bg-primary',
        badgeBg: 'bg-primary-container text-on-primary-container',
      },
      {
        id: 'review',
        label: 'En Review',
        color: 'bg-info',
        badgeBg: 'bg-info-container text-on-info-container',
      },
      {
        id: 'done',
        label: 'Completado',
        color: 'bg-tertiary',
        badgeBg: 'bg-tertiary-container text-on-tertiary-container',
      },
    ],
    []
  );

  const colOrder: KanbanTask['column'][] = ['todo', 'in_progress', 'review', 'done'];
  const colLabels: Record<KanbanTask['column'], string> = {
    todo: 'Por Hacer',
    in_progress: 'En Proceso',
    review: 'En Review',
    done: 'Completado',
  };

  const getPrevColumn = (current: KanbanTask['column']): KanbanTask['column'] | null => {
    const idx = colOrder.indexOf(current);
    return idx > 0 ? colOrder[idx - 1] : null;
  };

  const getNextColumn = (current: KanbanTask['column']): KanbanTask['column'] | null => {
    const idx = colOrder.indexOf(current);
    return idx < colOrder.length - 1 ? colOrder[idx + 1] : null;
  };

  const showNotification = (msg: string) => {
    showToast({ message: msg, variant: 'info', durationMs: 2800 });
  };

  const allAvailableTags = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => t.tags.forEach((tag) => set.add(tag)));
    return Array.from(set);
  }, [tasks]);

  const allAssignees = useMemo(() => {
    const names = new Set<string>();
    tasks.forEach((t) => names.add(t.assignee.name));
    teamMembers.forEach((m) => names.add(m.name));
    return Array.from(names);
  }, [tasks, teamMembers]);

  const filteredTasks = useMemo(() => {
    const base = tasks.filter((t) => {
      if (
        filterText &&
        !t.title.toLowerCase().includes(filterText.toLowerCase()) &&
        !t.code.toLowerCase().includes(filterText.toLowerCase())
      ) {
        return false;
      }
      if (selectedTag && !t.tags.includes(selectedTag)) return false;
      if (selectedPriority && t.priority !== selectedPriority) return false;
      if (selectedAssignee && t.assignee.name !== selectedAssignee) return false;
      return true;
    });

    if (sortBy === 'manual') return base;
    return [...base].sort((a, b) => {
      if (sortBy === 'priority') {
        return getPriorityMeta(a.priority).order - getPriorityMeta(b.priority).order;
      }
      if (sortBy === 'code') {
        return a.code.localeCompare(b.code);
      }
      return (a.dueDate || 'zzz').localeCompare(b.dueDate || 'zzz');
    });
  }, [tasks, filterText, selectedTag, selectedPriority, selectedAssignee, sortBy]);

  const hasActiveFilters = Boolean(
    filterText || selectedTag || selectedPriority || selectedAssignee
  );

  const clearAllFilters = () => {
    setFilterText('');
    setSelectedTag(null);
    setSelectedPriority(null);
    setSelectedAssignee(null);
  };

  // Keyboard shortcuts: N/C new task, / search, Arrows card navigation, Enter open card, Esc close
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

      if (isEditing || showAddModal || selectedTaskForDetail || taskToDelete) return;

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if ((e.key.toLowerCase() === 'n' || e.key.toLowerCase() === 'c') && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setTargetColumn('todo');
        setShowAddModal(true);
        return;
      }

      if (viewMode === 'board' && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        const colsMap: Record<KanbanTask['column'], KanbanTask[]> = {
          todo: filteredTasks.filter((t) => t.column === 'todo'),
          in_progress: filteredTasks.filter((t) => t.column === 'in_progress'),
          review: filteredTasks.filter((t) => t.column === 'review'),
          done: filteredTasks.filter((t) => t.column === 'done'),
        };

        const currentTask = filteredTasks.find((t) => t.id === focusedTaskId);
        if (!currentTask) {
          const firstNonEmpty = colOrder.find((c) => colsMap[c].length > 0);
          if (firstNonEmpty) setFocusedTaskId(colsMap[firstNonEmpty][0].id);
          return;
        }

        const currentColIdx = colOrder.indexOf(currentTask.column);
        const currentList = colsMap[currentTask.column];
        const currentRowIdx = currentList.findIndex((t) => t.id === currentTask.id);

        if (e.key === 'ArrowDown' && currentRowIdx < currentList.length - 1) {
          setFocusedTaskId(currentList[currentRowIdx + 1].id);
        } else if (e.key === 'ArrowUp' && currentRowIdx > 0) {
          setFocusedTaskId(currentList[currentRowIdx - 1].id);
        } else if (e.key === 'ArrowRight') {
          for (let i = currentColIdx + 1; i < colOrder.length; i++) {
            const list = colsMap[colOrder[i]];
            if (list.length > 0) {
              setFocusedTaskId(list[Math.min(currentRowIdx, list.length - 1)].id);
              break;
            }
          }
        } else if (e.key === 'ArrowLeft') {
          for (let i = currentColIdx - 1; i >= 0; i--) {
            const list = colsMap[colOrder[i]];
            if (list.length > 0) {
              setFocusedTaskId(list[Math.min(currentRowIdx, list.length - 1)].id);
              break;
            }
          }
        }
        return;
      }

      if (e.key === 'Enter' && focusedTaskId) {
        const match = filteredTasks.find((t) => t.id === focusedTaskId);
        if (match) {
          e.preventDefault();
          setSelectedTaskForDetail(match);
          setDetailTab('all');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filteredTasks, focusedTaskId, selectedTaskForDetail, showAddModal, taskToDelete, viewMode]);

  const handleMoveTask = (
    taskId: string,
    targetCol: KanbanTask['column'],
    targetIndex?: number
  ) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    if (task.column !== targetCol) {
      setHistory((prev) => [...prev, { taskId, fromCol: task.column, toCol: targetCol }]);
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
      const isReturning = colOrder.indexOf(targetCol) < colOrder.indexOf(task.column);
      showNotification(
        isReturning
          ? `Tarea ${task.code} regresada a "${colLabels[targetCol]}"`
          : `Tarea ${task.code} avanzada a "${colLabels[targetCol]}"`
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
      `Deshecho: ${task ? task.code : 'Tarea'} devuelta a "${colLabels[last.fromCol]}"`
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
      `Rehecho: ${task ? task.code : 'Tarea'} movida a "${colLabels[next.toCol]}"`
    );
  };

  const handleToggleCardSubtask = (task: KanbanTask, subId: string) => {
    const items = resolveSubtaskItems(task).map((item) =>
      item.id === subId ? { ...item, completed: !item.completed } : item
    );
    const updated = syncTaskWithSubtasks(task, items);
    if (onUpdateTask) onUpdateTask(updated);
    if (selectedTaskForDetail?.id === task.id) setSelectedTaskForDetail(updated);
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
    const updatedTask: KanbanTask = { ...task, tags: [...task.tags, cleanTag] };
    if (onUpdateTask) onUpdateTask(updatedTask);
    if (selectedTaskForDetail?.id === task.id) setSelectedTaskForDetail(updatedTask);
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
    if (selectedTaskForDetail?.id === task.id) setSelectedTaskForDetail(updatedTask);
  };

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
      dueDate: formatShortDueDate(2),
      commentsCount: 0,
      comments: [],
      attachmentsCount: 0,
      attachments: [],
      assignee: {
        name: 'Juan Martínez',
        avatarLetter: 'J',
        avatarColor: '#4f46e5',
      },
    });
    setNewTaskTitle('');
    setShowAddModal(false);
    showNotification(`Tarea creada en "${colLabels[targetColumn]}"`);
  };

  const handleInlineCreateSubmit = (e: React.FormEvent, colId: KanbanTask['column']) => {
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
      dueDate: formatShortDueDate(1),
      commentsCount: 0,
      comments: [],
      attachmentsCount: 0,
      attachments: [],
      assignee: {
        name: 'Juan Martínez',
        avatarLetter: 'J',
        avatarColor: '#4f46e5',
      },
    });
    setInlineTaskTitle('');
    setInlineAddCol(null);
    showNotification(`Tarea rápida creada en "${colLabels[colId]}"`);
  };

  const scrollToMobileColumn = (colId: KanbanTask['column']) => {
    setMobileActiveCol(colId);
    const el = columnRefs.current[colId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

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
      return PRIORITY_OPTIONS.map((p) => ({
        key: p,
        label: p === 'Normal' ? 'Normal / Baja' : p,
        tasks: filteredTasks.filter((t) => t.priority === p),
      }));
    }
    const assignees = Array.from(new Set(filteredTasks.map((t) => t.assignee.name)));
    return assignees.map((name) => ({
      key: name,
      label: name,
      tasks: filteredTasks.filter((t) => t.assignee.name === name),
    }));
  }, [filteredTasks, listGroupBy, columns]);

  const donePct = Math.round(
    (tasks.filter((t) => t.column === 'done').length / Math.max(1, tasks.length)) * 100
  );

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
      {/* Sub-header Operativo */}
      <div className="px-3.5 sm:px-space-lg py-space-md bg-surface-container-low flex flex-col xl:flex-row xl:items-center justify-between gap-space-md shadow-sm border-b border-outline-variant/25">
        <div className="flex flex-wrap items-center gap-2 sm:gap-space-md">
          <div className="flex items-center gap-space-xs">
            <span className="p-1.5 rounded-lg bg-primary-container text-on-primary-container">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                view_kanban
              </span>
            </span>
            <h1 className="nx-h3 text-on-surface tracking-tight font-semibold">
              Tablero de Ejecución
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 px-3 py-1 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/25">
            <span className="text-xs font-semibold text-primary">Sprint 42</span>
            <span className="text-outline text-xs">•</span>
            <span className="text-xs text-on-surface-variant tabular-nums">
              {tasks.length} Tareas Activas
            </span>
            <span className="text-outline text-xs">•</span>
            <div className="flex items-center gap-1.5">
              <div className="w-14 h-1.5 rounded-full bg-surface-container-lowest overflow-hidden">
                <div
                  className="h-full bg-tertiary rounded-full transition-all duration-300"
                  style={{ width: `${donePct}%` }}
                />
              </div>
              <span className="text-xs font-bold text-tertiary tabular-nums">{donePct}%</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap justify-between xl:justify-end">
          <div className="flex items-center p-1 rounded-xl bg-surface-container-lowest border border-outline-variant/25 overflow-x-auto max-w-full">
            {(
              [
                { id: 'board', label: 'Tablero', icon: 'view_column' },
                { id: 'list', label: 'Lista', icon: 'format_list_bulleted' },
                { id: 'timeline', label: 'Cronograma', icon: 'timeline' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`min-h-[38px] sm:min-h-[32px] flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === tab.id
                    ? 'bg-surface-container-high text-primary shadow-sm'
                    : 'text-outline hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {tab.icon}
                </span>
                <span>{tab.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => onNavigate('agenda')}
              className="min-h-[38px] sm:min-h-[32px] flex items-center gap-1.5 px-3 py-1 rounded-lg text-outline hover:text-on-surface transition-colors text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                calendar_month
              </span>
              <span>Calendario</span>
            </button>
          </div>

          <Button
            variant={isFocusMode ? 'primary' : 'secondary'}
            size="sm"
            icon="fullscreen"
            onClick={onToggleFocusMode}
            title="Alternar Modo Focus"
          >
            {isFocusMode ? 'Salir Focus' : 'Modo Focus'}
          </Button>
        </div>
      </div>

      {/* Barra de Filtros Combinables, Ordenamiento y Acciones */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="px-3.5 sm:px-space-lg py-space-sm bg-surface-container flex flex-col gap-2.5 border-b border-outline-variant/20"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Filtro Etiqueta */}
            <div className="relative">
              <button
                onClick={() => setOpenFilterMenu(openFilterMenu === 'tag' ? null : 'tag')}
                className={`min-h-[40px] sm:min-h-[34px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedTag
                    ? 'bg-primary-container text-on-primary-container border-primary/40 font-semibold'
                    : 'bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant border-outline-variant/25'
                }`}
                type="button"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  label
                </span>
                <span>Etiqueta{selectedTag ? `: ${selectedTag}` : ''}</span>
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  expand_more
                </span>
              </button>

              {openFilterMenu === 'tag' && (
                <div className="absolute left-0 top-full mt-1.5 w-48 rounded-xl bg-surface-container-high shadow-2xl border border-outline-variant/35 p-1.5 z-40 text-xs space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTag(null);
                      setOpenFilterMenu(null);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg cursor-pointer ${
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
                      className={`w-full text-left px-2.5 py-2 rounded-lg cursor-pointer ${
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

            {/* Filtro Prioridad */}
            <div className="relative">
              <button
                onClick={() =>
                  setOpenFilterMenu(openFilterMenu === 'priority' ? null : 'priority')
                }
                className={`min-h-[40px] sm:min-h-[34px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedPriority
                    ? 'bg-danger-container text-on-danger-container border-danger/40 font-semibold'
                    : 'bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant border-outline-variant/25'
                }`}
                type="button"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  flag
                </span>
                <span>Prioridad{selectedPriority ? `: ${selectedPriority}` : ''}</span>
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  expand_more
                </span>
              </button>

              {openFilterMenu === 'priority' && (
                <div className="absolute left-0 top-full mt-1.5 w-44 rounded-xl bg-surface-container-high shadow-2xl border border-outline-variant/35 p-1.5 z-40 text-xs space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPriority(null);
                      setOpenFilterMenu(null);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg cursor-pointer ${
                      !selectedPriority
                        ? 'bg-primary-container text-on-primary-container font-semibold'
                        : 'text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    Todas
                  </button>
                  {PRIORITY_OPTIONS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setSelectedPriority(p);
                        setOpenFilterMenu(null);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg cursor-pointer ${
                        selectedPriority === p
                          ? 'bg-primary-container text-on-primary-container font-semibold'
                          : 'text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      {p === 'Normal' ? 'Normal / Baja' : p}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Filtro Asignado */}
            <div className="relative">
              <button
                onClick={() =>
                  setOpenFilterMenu(openFilterMenu === 'assignee' ? null : 'assignee')
                }
                className={`min-h-[40px] sm:min-h-[34px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedAssignee
                    ? 'bg-info-container text-on-info-container border-info/40 font-semibold'
                    : 'bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant border-outline-variant/25'
                }`}
                type="button"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  person
                </span>
                <span>{selectedAssignee ? selectedAssignee.split(' ')[0] : 'Asignado'}</span>
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  expand_more
                </span>
              </button>

              {openFilterMenu === 'assignee' && (
                <div className="absolute left-0 top-full mt-1.5 w-48 rounded-xl bg-surface-container-high shadow-2xl border border-outline-variant/35 p-1.5 z-40 text-xs space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAssignee(null);
                      setOpenFilterMenu(null);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg cursor-pointer ${
                      !selectedAssignee
                        ? 'bg-primary-container text-on-primary-container font-semibold'
                        : 'text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    Todo el equipo
                  </button>
                  {allAssignees.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        setSelectedAssignee(name);
                        setOpenFilterMenu(null);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg cursor-pointer ${
                        selectedAssignee === name
                          ? 'bg-primary-container text-on-primary-container font-semibold'
                          : 'text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Ordenar por */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-container-lowest border border-outline-variant/25 text-xs min-h-[40px] sm:min-h-[34px]">
              <span className="text-outline text-[11px]">Orden:</span>
              <select
                aria-label="Ordenar tareas"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortBy)}
                className="bg-transparent text-on-surface font-semibold outline-none cursor-pointer"
              >
                <option value="manual" className="bg-surface-container text-on-surface">
                  Manual
                </option>
                <option value="priority" className="bg-surface-container text-on-surface">
                  Prioridad
                </option>
                <option value="dueDate" className="bg-surface-container text-on-surface">
                  Fecha límite
                </option>
                <option value="code" className="bg-surface-container text-on-surface">
                  Código
                </option>
              </select>
            </div>

            {/* Búsqueda con shortcut "/" */}
            <div className="relative flex items-center w-full sm:w-52">
              <span
                className="material-symbols-outlined absolute left-2.5 text-outline text-[16px] pointer-events-none"
                aria-hidden="true"
              >
                filter_alt
              </span>
              <input
                ref={searchInputRef}
                aria-label="Filtrar tickets por título o código"
                className="min-h-[40px] sm:min-h-[34px] bg-surface-container-lowest text-on-surface placeholder:text-outline text-xs pl-8 pr-8 py-1.5 rounded-lg outline-none focus:ring-2 focus:ring-primary/50 w-full transition-all border border-outline-variant/30"
                placeholder="Filtrar tickets... (/)"
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
              />
              {filterText && (
                <button
                  type="button"
                  aria-label="Limpiar búsqueda"
                  onClick={() => setFilterText('')}
                  className="absolute right-2 text-outline hover:text-on-surface text-xs cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {viewMode === 'list' && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-container-lowest border border-outline-variant/25 text-xs min-h-[34px]">
                <span className="text-outline text-[11px]">Agrupar:</span>
                <select
                  aria-label="Agrupar lista"
                  value={listGroupBy}
                  onChange={(e) => setListGroupBy(e.target.value as typeof listGroupBy)}
                  className="bg-transparent text-on-surface font-semibold outline-none cursor-pointer"
                >
                  <option value="column" className="bg-surface-container text-on-surface">
                    Estado
                  </option>
                  <option value="priority" className="bg-surface-container text-on-surface">
                    Prioridad
                  </option>
                  <option value="assignee" className="bg-surface-container text-on-surface">
                    Asignado
                  </option>
                  <option value="none" className="bg-surface-container text-on-surface">
                    Sin agrupar
                  </option>
                </select>
              </div>
            )}

            <Badge variant={wsStatus === 'OPEN' ? 'success' : 'warning'} dot>
              <span className="nx-mono">
                {wsStatus === 'OPEN' ? 'WS Live' : 'Conectando...'} ({connectedPeersCount})
              </span>
            </Badge>

            {onSimulateRemoteWSEvent && (
              <Button
                variant="secondary"
                size="sm"
                icon="sync"
                onClick={() => {
                  onSimulateRemoteWSEvent();
                  showNotification('Evento WebSocket remoto simulado');
                }}
              >
                Simular Sync WS
              </Button>
            )}

            <Button
              variant="primary"
              size="sm"
              icon="add_task"
              onClick={() => {
                setTargetColumn('todo');
                setShowAddModal(true);
              }}
              title="Crear nueva tarea (atajo N o C)"
            >
              Nueva Tarea
            </Button>
          </div>
        </div>

        {/* Active Filter Chips */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[11px] font-semibold text-outline uppercase tracking-wider mr-1">
              Filtros activos:
            </span>
            {selectedTag && (
              <button
                type="button"
                onClick={() => setSelectedTag(null)}
                className="px-2 py-0.5 rounded-md bg-primary-container text-on-primary-container font-semibold flex items-center gap-1 cursor-pointer"
              >
                Etiqueta: {selectedTag} ✕
              </button>
            )}
            {selectedPriority && (
              <button
                type="button"
                onClick={() => setSelectedPriority(null)}
                className="px-2 py-0.5 rounded-md bg-danger-container text-on-danger-container font-semibold flex items-center gap-1 cursor-pointer"
              >
                Prioridad: {selectedPriority} ✕
              </button>
            )}
            {selectedAssignee && (
              <button
                type="button"
                onClick={() => setSelectedAssignee(null)}
                className="px-2 py-0.5 rounded-md bg-info-container text-on-info-container font-semibold flex items-center gap-1 cursor-pointer"
              >
                Asignado: {selectedAssignee} ✕
              </button>
            )}
            {filterText && (
              <button
                type="button"
                onClick={() => setFilterText('')}
                className="px-2 py-0.5 rounded-md bg-surface-container-highest text-on-surface font-semibold flex items-center gap-1 cursor-pointer"
              >
                Texto: "{filterText}" ✕
              </button>
            )}
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs text-primary hover:underline font-semibold ml-1 cursor-pointer"
            >
              Limpiar todo
            </button>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* VISTA TABLERO (MOBILE SNAP + DESKTOP GRID)                            */}
      {/* ===================================================================== */}
      {viewMode === 'board' ? (
        <div className="p-3.5 sm:p-space-lg w-full space-y-3">
          {/* Mobile Column Selector */}
          <div
            className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
            role="tablist"
            aria-label="Columnas del tablero"
          >
            {columns.map((c) => {
              const count = filteredTasks.filter((t) => t.column === c.id).length;
              const active = mobileActiveCol === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => scrollToMobileColumn(c.id)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary border-primary shadow-sm'
                      : 'bg-surface-container-low text-on-surface-variant border-outline-variant/25'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${active ? 'bg-on-primary' : c.color}`} />
                  <span>{c.label}</span>
                  <span className="nx-mono font-bold opacity-85">({count})</span>
                </button>
              );
            })}
          </div>

          <div
            ref={boardScrollRef}
            className="flex md:grid md:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-space-lg items-start overflow-x-auto snap-x snap-mandatory md:overflow-visible pb-2 md:pb-0 no-scrollbar"
          >
            {columns.map((col) => {
              const colTasks = filteredTasks.filter((t) => t.column === col.id);
              const wipLimit = wipLimits[col.id];
              const isWipExceeded = typeof wipLimit === 'number' && colTasks.length > wipLimit;
              const isOverCol = dropSlot?.column === col.id;

              return (
                <div
                  key={col.id}
                  ref={(el) => {
                    columnRefs.current[col.id] = el;
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!dropSlot || dropSlot.column !== col.id) {
                      setDropSlot({ column: col.id, index: colTasks.length });
                    }
                  }}
                  onDragLeave={(e) => {
                    const related = e.relatedTarget as Node | null;
                    if (!e.currentTarget.contains(related)) {
                      setDropSlot((prev) => (prev?.column === col.id ? null : prev));
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
                    const targetIdx =
                      dropSlot?.column === col.id ? dropSlot.index : colTasks.length;
                    setDropSlot(null);
                    setDraggedTaskId(null);
                    if (taskId) handleMoveTask(taskId, col.id, targetIdx);
                  }}
                  className={`min-w-[85vw] sm:min-w-[340px] md:min-w-0 snap-center shrink-0 flex flex-col bg-surface-container-low rounded-xl p-space-md gap-space-sm border transition-all duration-200 ${
                    isOverCol
                      ? 'border-primary ring-2 ring-primary/30 bg-surface-container'
                      : isWipExceeded
                      ? 'border-warning/60 bg-warning-container/15'
                      : 'border-outline-variant/25'
                  }`}
                >
                  {/* Column Header */}
                  <div
                    className="flex items-center justify-between pb-1 relative"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${col.color}`} />
                      <h2 className="text-sm text-on-surface font-semibold truncate">{col.label}</h2>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                          isWipExceeded
                            ? 'bg-warning-container text-on-warning-container border border-warning/40'
                            : 'bg-surface-container-high text-on-surface-variant'
                        }`}
                      >
                        {colTasks.length}
                      </span>

                      <button
                        type="button"
                        onClick={() => setEditingWipCol(editingWipCol === col.id ? null : col.id)}
                        className={`px-1.5 py-0.5 rounded text-[11px] nx-mono transition-colors cursor-pointer ${
                          isWipExceeded
                            ? 'bg-warning-container text-on-warning-container border border-warning/40 font-bold'
                            : 'text-outline hover:text-on-surface hover:bg-surface-container-high'
                        }`}
                        title="Configurar límite WIP recomendado"
                      >
                        {wipLimit ? `WIP ${wipLimit}` : 'WIP ∞'}
                      </button>
                    </div>

                    <button
                      className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-surface-container-high text-outline hover:text-on-surface transition-colors shrink-0 flex items-center justify-center cursor-pointer"
                      type="button"
                      aria-label={`Añadir tarjeta rápida en ${col.label}`}
                      onClick={() => {
                        setInlineAddCol(inlineAddCol === col.id ? null : col.id);
                        setInlineTaskTitle('');
                      }}
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        add
                      </span>
                    </button>

                    {editingWipCol === col.id && (
                      <div className="absolute left-0 top-full mt-1.5 w-52 rounded-xl bg-surface-container-high shadow-2xl border border-outline-variant/35 p-2.5 z-40 text-xs space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-on-surface">
                          <span>Límite WIP ({col.label})</span>
                          <button
                            type="button"
                            onClick={() => setEditingWipCol(null)}
                            className="text-outline hover:text-on-surface cursor-pointer"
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
                                setWipLimits((prev) => ({ ...prev, [col.id]: val }));
                                setEditingWipCol(null);
                              }}
                              className={`flex-1 py-1 rounded-lg nx-mono border cursor-pointer ${
                                wipLimit === val
                                  ? 'bg-primary-container border-primary text-on-primary-container font-bold'
                                  : 'bg-surface-container border-outline-variant/25 text-on-surface-variant'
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
                    <div className="px-2.5 py-1.5 rounded-lg bg-warning-container border border-warning/35 text-[11px] text-on-warning-container flex items-center gap-1.5 font-medium">
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        warning
                      </span>
                      <span>
                        Límite WIP superado ({colTasks.length}/{wipLimit})
                      </span>
                    </div>
                  )}

                  {inlineAddCol === col.id && (
                    <form
                      onSubmit={(e) => handleInlineCreateSubmit(e, col.id)}
                      onClick={(e) => e.stopPropagation()}
                      className="p-2.5 rounded-xl bg-surface-container border border-primary/40 space-y-2"
                    >
                      <Input
                        autoFocus
                        value={inlineTaskTitle}
                        onChange={(e) => setInlineTaskTitle(e.target.value)}
                        placeholder={`Nueva tarea en ${col.label}...`}
                      />
                      <div className="flex items-center justify-end gap-1.5">
                        <Button variant="ghost" size="sm" onClick={() => setInlineAddCol(null)}>
                          Cancelar
                        </Button>
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          disabled={!inlineTaskTitle.trim()}
                        >
                          Crear
                        </Button>
                      </div>
                    </form>
                  )}

                  {/* Column Cards */}
                  <div className="flex flex-col gap-space-sm min-h-[160px]">
                    <AnimatePresence mode="popLayout">
                      {colTasks.length === 0 ? (
                        <motion.div
                          key="empty"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                        >
                          <EmptyState
                            compact
                            illustration={hasActiveFilters ? 'search' : 'kanban'}
                            title={hasActiveFilters ? 'Sin coincidencias' : 'Columna vacía'}
                            description={
                              hasActiveFilters
                                ? 'Ninguna tarea coincide con los filtros.'
                                : 'Arrastra aquí una tarjeta o crea una nueva.'
                            }
                            actionLabel={hasActiveFilters ? 'Limpiar filtros' : 'Agregar tarea'}
                            actionIcon={hasActiveFilters ? 'filter_alt_off' : 'add'}
                            onAction={() => {
                              if (hasActiveFilters) clearAllFilters();
                              else {
                                setTargetColumn(col.id);
                                setShowAddModal(true);
                              }
                            }}
                          />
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
                          const subCompleted = resolvedSubtasks.filter((s) => s.completed).length;
                          const subTotal = resolvedSubtasks.length;
                          const subPct =
                            subTotal > 0 ? Math.round((subCompleted / subTotal) * 100) : 0;
                          const pMeta = getPriorityMeta(task.priority);
                          const isFocused = focusedTaskId === task.id;

                          const showIndicatorBefore =
                            dropSlot?.column === col.id && dropSlot.index === idx;
                          const showIndicatorAfter =
                            dropSlot?.column === col.id &&
                            idx === colTasks.length - 1 &&
                            dropSlot.index === colTasks.length;

                          return (
                            <React.Fragment key={task.id}>
                              {showIndicatorBefore && (
                                <div className="h-1 rounded-full bg-primary shadow-sm transition-all" />
                              )}

                              <motion.div
                                layout
                                layoutId={task.id}
                                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                transition={{ duration: 0.16 }}
                                draggable
                                tabIndex={0}
                                onFocus={() => setFocusedTaskId(task.id)}
                                onDragStart={(e) => {
                                  const nativeEvent = e as unknown as React.DragEvent<HTMLDivElement>;
                                  nativeEvent.dataTransfer?.setData('text/plain', task.id);
                                  setDraggedTaskId(task.id);
                                }}
                                onDragOver={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  const after = e.clientY > rect.top + rect.height / 2;
                                  setDropSlot({ column: col.id, index: after ? idx + 1 : idx });
                                }}
                                onDragEnd={() => {
                                  setDraggedTaskId(null);
                                  setDropSlot(null);
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedTaskForDetail(task);
                                  setDetailTab('all');
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setSelectedTaskForDetail(task);
                                    setDetailTab('all');
                                  }
                                }}
                                className={`relative p-3.5 rounded-xl bg-surface-container border transition-all cursor-pointer group flex flex-col gap-2 outline-none ${
                                  isFocused
                                    ? 'border-primary ring-2 ring-primary/40'
                                    : 'border-outline-variant/25 hover:border-primary/45 hover:bg-surface-container-high/70'
                                } ${draggedTaskId === task.id ? 'opacity-45 scale-[0.98]' : ''} ${
                                  task.priority === 'Urgente' ? 'shadow-md' : 'shadow-sm'
                                }`}
                              >
                                {task.priority === 'Urgente' && (
                                  <div className="absolute top-0 left-0 right-0 h-0.5 bg-danger rounded-t-xl" />
                                )}

                                {/* Header */}
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={`nx-mono tracking-wider uppercase font-semibold ${
                                      task.column === 'done'
                                        ? 'text-outline line-through'
                                        : 'text-primary'
                                    }`}
                                  >
                                    {task.code}
                                  </span>

                                  <div className="flex items-center gap-1.5">
                                    {task.approvalBadge ? (
                                      <Badge variant="success" icon="check_circle">
                                        {task.approvalBadge}
                                      </Badge>
                                    ) : (
                                      <span
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${pMeta.badgeClass}`}
                                      >
                                        <span
                                          className="material-symbols-outlined text-[12px]"
                                          aria-hidden="true"
                                        >
                                          {pMeta.icon}
                                        </span>
                                        {pMeta.label}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Title */}
                                <h3
                                  className={`text-sm font-semibold group-hover:text-primary transition-colors ${
                                    task.column === 'done'
                                      ? 'text-on-surface-variant line-through'
                                      : 'text-on-surface'
                                  }`}
                                >
                                  {task.title}
                                </h3>

                                {/* Tags */}
                                <div
                                  className="flex flex-wrap items-center gap-1.5 my-0.5"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {task.tags.map((tag, tIdx) => (
                                    <span
                                      key={tIdx}
                                      className="px-2 py-0.5 rounded-md bg-surface-container-highest text-on-surface-variant text-[11px] font-medium flex items-center gap-1 group/tag"
                                    >
                                      {tag}
                                      <button
                                        type="button"
                                        aria-label={`Eliminar etiqueta ${tag}`}
                                        onClick={() => handleRemoveTagFromTask(task, tag)}
                                        className="opacity-0 group-hover/tag:opacity-100 hover:text-danger transition-opacity text-xs cursor-pointer"
                                      >
                                        ×
                                      </button>
                                    </span>
                                  ))}

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingTagsTaskId(
                                        editingTagsTaskId === task.id ? null : task.id
                                      )
                                    }
                                    className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 px-1.5 py-0.5 rounded bg-surface-container-high hover:bg-primary-container hover:text-on-primary-container text-outline text-[11px] flex items-center gap-0.5 transition-all cursor-pointer"
                                    title="Añadir etiqueta"
                                  >
                                    <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                                      add
                                    </span>
                                    <span>etiqueta</span>
                                  </button>
                                </div>

                                {editingTagsTaskId === task.id && (
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="p-2.5 bg-surface-container-high rounded-xl border border-outline-variant/35 shadow-xl flex flex-col gap-2 my-1 text-xs z-30"
                                  >
                                    <div className="flex items-center justify-between text-outline font-semibold text-[11px]">
                                      <span>Nueva Etiqueta ({task.code})</span>
                                      <button
                                        type="button"
                                        onClick={() => setEditingTagsTaskId(null)}
                                        className="hover:text-on-surface cursor-pointer"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <Input
                                        autoFocus
                                        placeholder="Nombre de etiqueta..."
                                        value={newTagInput}
                                        onChange={(e) => setNewTagInput(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleAddTagToTask(task, newTagInput);
                                          }
                                        }}
                                      />
                                      <Button
                                        size="sm"
                                        variant="primary"
                                        onClick={() => handleAddTagToTask(task, newTagInput)}
                                      >
                                        Añadir
                                      </Button>
                                    </div>
                                  </div>
                                )}

                                {/* Subtasks Progress */}
                                {subTotal > 0 && (
                                  <div className="relative mt-1" onClick={(e) => e.stopPropagation()}>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setOpenSubtasksTaskId(
                                          openSubtasksTaskId === task.id ? null : task.id
                                        )
                                      }
                                      className="w-full flex flex-col gap-1 text-left rounded-lg p-1 -m-1 hover:bg-surface-container-highest/50 transition-colors cursor-pointer"
                                      title="Haz clic para marcar subtareas"
                                    >
                                      <div className="flex justify-between items-center text-outline text-[11px] font-medium">
                                        <span className="flex items-center gap-1">
                                          <span>Subtareas</span>
                                          <span className="material-symbols-outlined text-[13px] opacity-75">
                                            {openSubtasksTaskId === task.id
                                              ? 'expand_less'
                                              : 'expand_more'}
                                          </span>
                                        </span>
                                        <span className="nx-mono tabular-nums">
                                          {subCompleted}/{subTotal} ({subPct}%)
                                        </span>
                                      </div>
                                      <div className="w-full h-1.5 rounded-full bg-surface-container-lowest overflow-hidden">
                                        <div
                                          className={`h-full rounded-full transition-all duration-300 ${
                                            subCompleted === subTotal ? 'bg-tertiary' : 'bg-primary'
                                          }`}
                                          style={{ width: `${subPct}%` }}
                                        />
                                      </div>
                                    </button>

                                    {openSubtasksTaskId === task.id && (
                                      <div className="mt-2 p-2.5 rounded-xl bg-surface-container-high border border-primary/30 shadow-2xl space-y-1.5 z-30">
                                        <div className="flex items-center justify-between text-[11px] nx-mono uppercase text-outline pb-1 border-b border-outline-variant/20">
                                          <span>Checklist Rápido</span>
                                          <button
                                            type="button"
                                            onClick={() => setOpenSubtasksTaskId(null)}
                                            className="hover:text-on-surface cursor-pointer"
                                          >
                                            ✕
                                          </button>
                                        </div>
                                        <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
                                          {resolvedSubtasks.map((st) => (
                                            <button
                                              key={st.id}
                                              type="button"
                                              onClick={() => handleToggleCardSubtask(task, st.id)}
                                              className="w-full flex items-center gap-2 px-1.5 py-1.5 rounded-lg hover:bg-surface-container text-left transition-colors cursor-pointer"
                                            >
                                              <span
                                                className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                                                  st.completed
                                                    ? 'bg-tertiary border-tertiary text-on-tertiary'
                                                    : 'border-outline-variant/70'
                                                }`}
                                              >
                                                {st.completed && (
                                                  <span className="material-symbols-outlined text-[12px] font-bold">
                                                    check
                                                  </span>
                                                )}
                                              </span>
                                              <span
                                                className={`text-xs truncate ${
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
                                        <div className="flex gap-1 pt-1 border-t border-outline-variant/20">
                                          <input
                                            type="text"
                                            value={inlineSubtaskDraft}
                                            onChange={(e) => setInlineSubtaskDraft(e.target.value)}
                                            onKeyDown={(e) => {
                                              if (e.key === 'Enter') {
                                                e.preventDefault();
                                                handleQuickAddCardSubtask(task, inlineSubtaskDraft);
                                              }
                                            }}
                                            placeholder="+ Nueva subtarea..."
                                            className="flex-1 bg-surface-container-lowest text-on-surface px-2 py-1 rounded text-xs border border-outline-variant/30 outline-none"
                                          />
                                          <Button
                                            size="sm"
                                            variant="primary"
                                            onClick={() =>
                                              handleQuickAddCardSubtask(task, inlineSubtaskDraft)
                                            }
                                          >
                                            +
                                          </Button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Metadata Footer */}
                                <div className="flex items-center justify-between pt-2 mt-1 border-t border-outline-variant/15">
                                  <div className="flex items-center gap-2 text-outline text-[11px] font-medium flex-wrap">
                                    {task.dueDate && (
                                      <span className="flex items-center gap-1" title="Fecha límite">
                                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                          event
                                        </span>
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
                                      className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                                        commentCount > 0
                                          ? 'bg-secondary-container/70 text-on-secondary-container'
                                          : 'text-outline hover:text-on-surface'
                                      }`}
                                      title={`${commentCount} comentarios`}
                                    >
                                      <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                                        chat_bubble
                                      </span>
                                      <span className="tabular-nums">{commentCount}</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedTaskForDetail(task);
                                        setDetailTab('files');
                                      }}
                                      className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                                        attachmentCount > 0
                                          ? 'bg-primary-container/70 text-on-primary-container'
                                          : 'text-outline hover:text-on-surface'
                                      }`}
                                      title={`${attachmentCount} archivos adjuntos`}
                                    >
                                      <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                                        attach_file
                                      </span>
                                      <span className="tabular-nums">{attachmentCount}</span>
                                    </button>
                                  </div>

                                  <div className="relative" onClick={(e) => e.stopPropagation()}>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setActiveAssigneeMenuTaskId(
                                          activeAssigneeMenuTaskId === task.id ? null : task.id
                                        )
                                      }
                                      className="flex items-center gap-1 p-0.5 rounded-full hover:bg-surface-container-highest transition-colors cursor-pointer"
                                      title={`Asignado a ${task.assignee.name}`}
                                      aria-label={`Reasignar ${task.code}`}
                                    >
                                      <Avatar
                                        letter={task.assignee.avatarLetter}
                                        color={task.assignee.avatarColor}
                                        name={task.assignee.name}
                                        size="xs"
                                      />
                                    </button>

                                    {activeAssigneeMenuTaskId === task.id && (
                                      <div className="absolute bottom-full right-0 mb-1.5 w-48 rounded-xl bg-surface-container-high shadow-2xl border border-outline-variant/35 p-1.5 flex flex-col gap-0.5 z-40 text-xs">
                                        <div className="px-2 py-1 text-outline text-[11px] uppercase font-semibold border-b border-outline-variant/20 mb-0.5">
                                          Reasignar tarea a:
                                        </div>
                                        {(teamMembers.length > 0
                                          ? teamMembers
                                          : [
                                              { id: '1', name: 'Juan Martínez', avatarLetter: 'J', avatarColor: '#4f46e5' },
                                              { id: '2', name: 'María Gómez', avatarLetter: 'M', avatarColor: '#db2777' },
                                              { id: '3', name: 'Carlos Ramos', avatarLetter: 'C', avatarColor: '#059669' },
                                              { id: '4', name: 'Sarah Chen', avatarLetter: 'S', avatarColor: '#d97706' },
                                            ]
                                        ).map((member) => {
                                          const isCurrent = task.assignee.name === member.name;
                                          return (
                                            <button
                                              key={member.id}
                                              type="button"
                                              onClick={() => {
                                                const nextAssignee = {
                                                  name: member.name,
                                                  avatarLetter: member.avatarLetter.slice(0, 1),
                                                  avatarColor: member.avatarColor,
                                                };
                                                if (onAssignTask) onAssignTask(task.id, nextAssignee);
                                                else if (onUpdateTask)
                                                  onUpdateTask({ ...task, assignee: nextAssignee });
                                                setActiveAssigneeMenuTaskId(null);
                                                showNotification(
                                                  `${task.code} asignada a ${member.name}`
                                                );
                                              }}
                                              className={`px-2 py-1.5 rounded-lg text-left transition-colors flex items-center justify-between cursor-pointer ${
                                                isCurrent
                                                  ? 'bg-primary-container text-on-primary-container font-semibold'
                                                  : 'text-on-surface hover:bg-surface-container'
                                              }`}
                                            >
                                              <div className="flex items-center gap-2 truncate">
                                                <Avatar
                                                  letter={member.avatarLetter.slice(0, 1)}
                                                  color={member.avatarColor}
                                                  name={member.name}
                                                  size="xs"
                                                />
                                                <span className="truncate">{member.name}</span>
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

                                {/* Footer Controls */}
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="flex items-center justify-between mt-1 pt-1.5 border-t border-outline-variant/15 opacity-60 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity select-none"
                                >
                                  <button
                                    type="button"
                                    disabled={!prevCol}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (prevCol) handleMoveTask(task.id, prevCol);
                                    }}
                                    className={`flex items-center gap-1 text-[11px] font-semibold px-1.5 py-1 rounded transition-colors ${
                                      prevCol
                                        ? 'text-primary hover:bg-primary-container/40 cursor-pointer'
                                        : 'text-outline/35 cursor-not-allowed'
                                    }`}
                                    title={prevCol ? `Regresar a "${colLabels[prevCol]}"` : 'Primera columna'}
                                  >
                                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                      arrow_back
                                    </span>
                                    <span>Regresar</span>
                                  </button>

                                  <div className="relative flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveTaskMenu(activeTaskMenu === task.id ? null : task.id);
                                      }}
                                      className="px-2 py-1 rounded text-[11px] text-outline hover:text-on-surface hover:bg-surface-container-high nx-mono flex items-center gap-0.5 transition-colors cursor-pointer"
                                    >
                                      <span>Mover</span>
                                      <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                                        unfold_more
                                      </span>
                                    </button>

                                    {activeTaskMenu === task.id && (
                                      <div
                                        onClick={(e) => e.stopPropagation()}
                                        className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 w-44 rounded-xl bg-surface-container-high shadow-2xl border border-outline-variant/35 p-1 flex flex-col gap-0.5 z-40 text-xs"
                                      >
                                        {columns.map((c) => (
                                          <button
                                            key={c.id}
                                            type="button"
                                            onClick={() => {
                                              handleMoveTask(task.id, c.id);
                                              setActiveTaskMenu(null);
                                            }}
                                            className={`px-2 py-1.5 rounded-lg text-left transition-colors flex items-center justify-between cursor-pointer ${
                                              task.column === c.id
                                                ? 'bg-primary-container text-on-primary-container font-semibold'
                                                : 'text-on-surface hover:bg-surface-container'
                                            }`}
                                          >
                                            <div className="flex items-center gap-1.5">
                                              <span className={`w-2 h-2 rounded-full ${c.color}`} />
                                              <span>{c.label}</span>
                                            </div>
                                            {task.column === c.id && (
                                              <span className="text-[11px] nx-mono">actual</span>
                                            )}
                                          </button>
                                        ))}
                                        {onDeleteTask && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setTaskToDelete(task);
                                              setActiveTaskMenu(null);
                                            }}
                                            className="mt-1 pt-1.5 border-t border-outline-variant/20 px-2 py-1.5 rounded-lg text-left text-danger hover:bg-danger-container/50 font-semibold flex items-center gap-1.5 cursor-pointer"
                                          >
                                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                              delete
                                            </span>
                                            <span>Eliminar tarea</span>
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>

                                  <button
                                    type="button"
                                    disabled={!nextCol}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (nextCol) handleMoveTask(task.id, nextCol);
                                    }}
                                    className={`flex items-center gap-1 text-[11px] font-semibold px-1.5 py-1 rounded transition-colors ${
                                      nextCol
                                        ? 'text-tertiary hover:bg-tertiary-container/40 cursor-pointer'
                                        : 'text-outline/35 cursor-not-allowed'
                                    }`}
                                    title={nextCol ? `Avanzar a "${colLabels[nextCol]}"` : 'Completado'}
                                  >
                                    <span>Avanzar</span>
                                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                      arrow_forward
                                    </span>
                                  </button>
                                </div>
                              </motion.div>

                              {showIndicatorAfter && (
                                <div className="h-1 rounded-full bg-primary shadow-sm transition-all" />
                              )}
                            </React.Fragment>
                          );
                        })
                      )}
                    </AnimatePresence>
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    icon="add"
                    onClick={() => {
                      setTargetColumn(col.id);
                      setShowAddModal(true);
                    }}
                    className="w-full"
                  >
                    Agregar Tarea
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      ) : viewMode === 'timeline' ? (
        /* VISTA CRONOGRAMA */
        <div className="p-3.5 sm:p-space-lg w-full max-w-6xl mx-auto">
          <div className="bg-surface-container-low rounded-xl border border-outline-variant/25 overflow-hidden shadow-sm">
            <div className="p-4 border-b border-outline-variant/20 flex flex-wrap items-center justify-between gap-2">
              <h2 className="nx-h3 text-on-surface font-semibold">Cronograma del Sprint 42</h2>
              <Badge variant="default">{filteredTasks.length} tickets programados</Badge>
            </div>
            {filteredTasks.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  illustration="search"
                  title="Sin tareas programadas"
                  description="Ajusta los filtros activos o crea una nueva tarea en el sprint."
                  actionLabel={hasActiveFilters ? 'Limpiar filtros' : 'Nueva Tarea'}
                  onAction={() => (hasActiveFilters ? clearAllFilters() : setShowAddModal(true))}
                />
              </div>
            ) : (
              <div className="divide-y divide-outline-variant/15">
                {filteredTasks.map((task) => {
                  const subPct =
                    task.subtasks.total > 0
                      ? Math.round((task.subtasks.completed / task.subtasks.total) * 100)
                      : 0;
                  const pMeta = getPriorityMeta(task.priority);
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => {
                        setSelectedTaskForDetail(task);
                        setDetailTab('all');
                      }}
                      className="w-full text-left p-4 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4 hover:bg-surface-container cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between sm:justify-start gap-2.5 min-w-0 sm:flex-none">
                        <span className="nx-mono font-bold text-primary w-20 shrink-0">
                          {task.code}
                        </span>
                        <div className="flex-1 min-w-0 sm:w-56 sm:flex-none truncate text-sm font-medium text-on-surface">
                          {task.title}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold w-fit ${pMeta.badgeClass}`}
                      >
                        {pMeta.label}
                      </span>
                      <div className="flex items-center gap-3 w-full sm:flex-1">
                        <div className="flex-1 h-2.5 rounded-full bg-surface-container-lowest overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{ width: `${Math.max(12, subPct)}%` }}
                          />
                        </div>
                        <span className="text-xs nx-mono text-outline w-24 text-right shrink-0">
                          {task.dueDate || 'Sin fecha'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* VISTA LISTA AGRUPADA */
        <div className="p-3.5 sm:p-space-lg w-full max-w-6xl mx-auto space-y-4">
          {listGroups.map((group) => (
            <div
              key={group.key}
              className="bg-surface-container-low rounded-xl shadow-sm border border-outline-variant/25 overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-outline-variant/20 flex items-center justify-between bg-surface-container/40">
                <div className="flex items-center gap-2">
                  {'dot' in group && group.dot && (
                    <span className={`w-2.5 h-2.5 rounded-full ${group.dot}`} />
                  )}
                  <h2 className="text-sm text-on-surface font-semibold">{group.label}</h2>
                </div>
                <span className="text-outline nx-mono tabular-nums">{group.tasks.length} tareas</span>
              </div>

              {group.tasks.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    compact
                    illustration="kanban"
                    title="Grupo vacío"
                    description="No hay tareas en este grupo con los filtros actuales."
                  />
                </div>
              ) : (
                <div className="divide-y divide-outline-variant/15">
                  {group.tasks.map((task) => {
                    const prevCol = getPrevColumn(task.column);
                    const nextCol = getNextColumn(task.column);
                    const attCount = task.attachments
                      ? task.attachments.length
                      : task.attachmentsCount || 0;
                    const comCount = task.comments
                      ? task.comments.length
                      : task.commentsCount || 0;
                    const pMeta = getPriorityMeta(task.priority);

                    return (
                      <div
                        key={task.id}
                        className="px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-surface-container transition-colors group"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTaskForDetail(task);
                            setDetailTab('all');
                          }}
                          className="text-left flex items-center gap-3 flex-wrap min-w-0 flex-1 cursor-pointer"
                        >
                          <span className="nx-mono font-bold text-primary shrink-0">
                            {task.code}
                          </span>
                          <span className="font-medium text-sm text-on-surface group-hover:text-primary transition-colors">
                            {task.title}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${pMeta.badgeClass}`}
                          >
                            {pMeta.label}
                          </span>
                          {attCount > 0 && (
                            <span className="text-[11px] text-primary nx-mono">📎 {attCount}</span>
                          )}
                          {comCount > 0 && (
                            <span className="text-[11px] text-secondary nx-mono">💬 {comCount}</span>
                          )}
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={!prevCol}
                            onClick={() => prevCol && handleMoveTask(task.id, prevCol)}
                            aria-label="Regresar tarea"
                            className="min-w-[36px] min-h-[36px] rounded-lg bg-surface-container-high hover:text-primary disabled:opacity-30 transition-colors flex items-center justify-center cursor-pointer"
                            title="Regresar"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              arrow_back
                            </span>
                          </button>
                          <select
                            aria-label={`Cambiar columna de ${task.code}`}
                            value={task.column}
                            onChange={(e) =>
                              handleMoveTask(task.id, e.target.value as KanbanTask['column'])
                            }
                            className="min-h-[36px] bg-surface-container-highest text-on-surface text-xs px-2.5 py-1.5 rounded-lg border border-outline-variant/25 outline-none"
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
                            onClick={() => nextCol && handleMoveTask(task.id, nextCol)}
                            aria-label="Avanzar tarea"
                            className="min-w-[36px] min-h-[36px] rounded-lg bg-surface-container-high hover:text-tertiary disabled:opacity-30 transition-colors flex items-center justify-center cursor-pointer"
                            title="Avanzar"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              arrow_forward
                            </span>
                          </button>
                          {onDeleteTask && (
                            <button
                              type="button"
                              onClick={() => setTaskToDelete(task)}
                              aria-label={`Eliminar ${task.code}`}
                              className="min-w-[36px] min-h-[36px] rounded-lg bg-danger-container/50 text-danger hover:bg-danger-container transition-colors flex items-center justify-center cursor-pointer"
                              title="Eliminar tarea"
                            >
                              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                                delete
                              </span>
                            </button>
                          )}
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

      {/* Detail Drawer */}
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
        onDeleteTask={onDeleteTask}
        onNotify={showNotification}
      />

      {/* Modal: Nueva Tarea */}
      <Modal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title={`Nueva Tarea (${columns.find((c) => c.id === targetColumn)?.label})`}
        subtitle="Atajo rápido: presiona N o C desde el tablero"
        icon="add_task"
        maxWidthClass="sm:max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowAddModal(false)}>
              Cancelar
            </Button>
            <Button type="submit" form="kanban-create-task-form" variant="primary">
              Crear Tarea
            </Button>
          </>
        }
      >
        <form id="kanban-create-task-form" onSubmit={handleCreateTask} className="space-y-4">
          <Select
            label="Columna Destino"
            value={targetColumn}
            onChange={(e) => setTargetColumn(e.target.value as KanbanTask['column'])}
            options={columns.map((c) => ({ value: c.id, label: c.label }))}
          />

          <Input
            label="Título de la Tarea"
            autoFocus
            required
            placeholder="ej. Implementar cache LRU en cliente"
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Prioridad"
              value={newTaskPriority}
              onChange={(e) => setNewTaskPriority(e.target.value as KanbanTask['priority'])}
              options={PRIORITY_OPTIONS.map((p) => ({ value: p, label: p }))}
            />

            <Select
              label="Etiqueta Principal"
              value={newTaskTag}
              onChange={(e) => setNewTaskTag(e.target.value)}
              options={[
                { value: 'Backend', label: 'Backend' },
                { value: 'Frontend', label: 'Frontend' },
                { value: 'Real-Time', label: 'Real-Time' },
                { value: 'UI/UX', label: 'UI/UX' },
                { value: 'Seguridad', label: 'Seguridad' },
              ]}
            />
          </div>
        </form>
      </Modal>

      {/* Confirmación de Eliminación */}
      <ConfirmDialog
        open={Boolean(taskToDelete)}
        onClose={() => setTaskToDelete(null)}
        onConfirm={() => {
          if (taskToDelete && onDeleteTask) {
            onDeleteTask(taskToDelete.id);
          }
          setTaskToDelete(null);
        }}
        title={taskToDelete ? `¿Eliminar ${taskToDelete.code}?` : '¿Eliminar tarea?'}
        description={
          taskToDelete
            ? `Se eliminará "${taskToDelete.title}" del tablero. Podrás deshacer esta acción durante 5 segundos.`
            : ''
        }
        confirmLabel="Eliminar tarea"
        variant="danger"
      />

      {/* Floating Bottom Toolbar */}
      <div className="fixed bottom-3 sm:bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 p-1.5 rounded-full bg-surface-container-high/95 backdrop-blur-xl shadow-2xl border border-outline-variant/30 max-w-[calc(100vw-1.5rem)]">
        <div className="hidden sm:flex items-center gap-1.5 px-3">
          <span className="w-2 h-2 rounded-full bg-tertiary" />
          <span className="text-xs text-on-surface whitespace-nowrap font-medium">
            Auto-sync Yjs: Conectado
          </span>
        </div>
        <div className="hidden sm:block w-px h-4 bg-outline-variant/40" />
        <button
          className={`min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] rounded-full transition-colors flex items-center justify-center ${
            history.length > 0
              ? 'hover:bg-surface-container text-primary cursor-pointer'
              : 'text-outline/40 cursor-not-allowed'
          }`}
          title="Deshacer último movimiento de tarea"
          aria-label="Deshacer movimiento"
          type="button"
          onClick={handleUndo}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            undo
          </span>
        </button>
        <button
          className={`min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] rounded-full transition-colors flex items-center justify-center ${
            redoStack.length > 0
              ? 'hover:bg-surface-container text-primary cursor-pointer'
              : 'text-outline/40 cursor-not-allowed'
          }`}
          title="Rehacer movimiento"
          aria-label="Rehacer movimiento"
          type="button"
          onClick={handleRedo}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            redo
          </span>
        </button>
        <div className="w-px h-4 bg-outline-variant/40" />
        <Button
          variant="primary"
          size="sm"
          icon="bolt"
          onClick={() => {
            setTargetColumn('todo');
            setShowAddModal(true);
          }}
          className="rounded-full"
        >
          <span className="sm:hidden">Nueva</span>
          <span className="hidden sm:inline">Nueva Tarea Rápida</span>
        </Button>
      </div>
    </div>
  );
};
