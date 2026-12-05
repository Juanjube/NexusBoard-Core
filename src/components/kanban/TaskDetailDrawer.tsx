import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  KanbanTask,
  SubtaskItem,
  TaskAttachment,
  TaskComment,
  TeamMember,
} from '../../types';
import {
  resolveSubtaskItems,
  syncTaskWithSubtasks,
} from '../../utils/kanbanSubtasks';

interface TaskDetailDrawerProps {
  task: KanbanTask | null;
  teamMembers: TeamMember[];
  initialTab?: 'all' | 'files' | 'comments';
  columns: {
    id: KanbanTask['column'];
    label: string;
    color: string;
    badgeBg: string;
  }[];
  onClose: () => void;
  onUpdateTask: (updated: KanbanTask) => void;
  onMoveTask: (taskId: string, targetCol: KanbanTask['column']) => void;
  onAssignTask?: (taskId: string, assignee: KanbanTask['assignee']) => void;
  onNotify: (msg: string) => void;
}

export const TaskDetailDrawer: React.FC<TaskDetailDrawerProps> = ({
  task,
  teamMembers,
  initialTab = 'all',
  columns,
  onClose,
  onUpdateTask,
  onMoveTask,
  onAssignTask,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'files' | 'comments'>(
    initialTab
  );
  const [titleDraft, setTitleDraft] = useState('');
  const [descDraft, setDescDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [dueDateDraft, setDueDateDraft] = useState('');
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newTagInput, setNewTagInput] = useState('');
  const [showTagInput, setShowTagInput] = useState(false);

  // Attachment form state
  const [showAddAttachmentForm, setShowAddAttachmentForm] = useState(false);
  const [newAttName, setNewAttName] = useState('');
  const [newAttType, setNewAttType] = useState<TaskAttachment['type']>('pdf');

  // Comment input
  const [newCommentInput, setNewCommentInput] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, task?.id]);

  useEffect(() => {
    if (task) {
      setTitleDraft(task.title);
      setDescDraft(task.description || '');
      setNotesDraft(task.technicalNotes || '');
      setDueDateDraft(task.dueDate || '');
      setShowAddAttachmentForm(false);
      setShowTagInput(false);
    }
  }, [task?.id]);

  if (!task) return null;

  const subtaskItems = resolveSubtaskItems(task);
  const completedCount = subtaskItems.filter((s) => s.completed).length;
  const totalCount = subtaskItems.length;
  const progressPct =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const colOrder: KanbanTask['column'][] = [
    'todo',
    'in_progress',
    'review',
    'done',
  ];
  const currentIdx = colOrder.indexOf(task.column);
  const prevCol = currentIdx > 0 ? colOrder[currentIdx - 1] : null;
  const nextCol =
    currentIdx < colOrder.length - 1 ? colOrder[currentIdx + 1] : null;

  const appendActivity = (
    baseTask: KanbanTask,
    text: string
  ): KanbanTask => {
    const nextLog = [
      {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        actor: 'Juan Martínez',
        text,
        time: 'Justo ahora',
      },
      ...(baseTask.activityLog || []),
    ].slice(0, 15);
    return { ...baseTask, activityLog: nextLog };
  };

  const handleSaveTitle = () => {
    const clean = titleDraft.trim();
    if (!clean || clean === task.title) {
      setTitleDraft(task.title);
      return;
    }
    onUpdateTask(
      appendActivity({ ...task, title: clean }, `Actualizó el título a "${clean}"`)
    );
    onNotify(`Título actualizado en ${task.code}`);
  };

  const handleSaveDescription = () => {
    if (descDraft === (task.description || '')) return;
    onUpdateTask(
      appendActivity(
        { ...task, description: descDraft },
        'Actualizó la descripción del ticket'
      )
    );
  };

  const handleSaveNotes = () => {
    if (notesDraft === (task.technicalNotes || '')) return;
    onUpdateTask(
      appendActivity(
        { ...task, technicalNotes: notesDraft },
        'Guardó notas técnicas'
      )
    );
    onNotify(`Notas técnicas guardadas en ${task.code}`);
  };

  const handleSaveDueDate = () => {
    const clean = dueDateDraft.trim();
    if (clean === (task.dueDate || '')) return;
    onUpdateTask({ ...task, dueDate: clean || undefined });
  };

  const handleToggleSubtask = (subId: string) => {
    const updatedItems: SubtaskItem[] = subtaskItems.map((item) =>
      item.id === subId ? { ...item, completed: !item.completed } : item
    );
    const toggled = updatedItems.find((i) => i.id === subId);
    const synced = syncTaskWithSubtasks(task, updatedItems);
    onUpdateTask(
      appendActivity(
        synced,
        `${toggled?.completed ? 'Completó' : 'Reabrió'} subtarea: "${
          toggled?.title || ''
        }"`
      )
    );
  };

  const handleAddSubtask = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSubtaskTitle.trim();
    if (!clean) return;
    const nextItem: SubtaskItem = {
      id: `st-${Date.now()}`,
      title: clean,
      completed: false,
    };
    const synced = syncTaskWithSubtasks(task, [...subtaskItems, nextItem]);
    onUpdateTask(appendActivity(synced, `Añadió subtarea "${clean}"`));
    setNewSubtaskTitle('');
  };

  const handleRemoveSubtask = (subId: string) => {
    const updatedItems = subtaskItems.filter((i) => i.id !== subId);
    onUpdateTask(syncTaskWithSubtasks(task, updatedItems));
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTagInput.trim();
    if (!clean || task.tags.includes(clean)) return;
    onUpdateTask({ ...task, tags: [...task.tags, clean] });
    setNewTagInput('');
    setShowTagInput(false);
  };

  const handleRemoveTag = (tagToRemove: string) => {
    const nextTags = task.tags.filter((t) => t !== tagToRemove);
    onUpdateTask({
      ...task,
      tags: nextTags.length > 0 ? nextTags : ['General'],
    });
  };

  const handleAddAttachment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAttName.trim()) return;
    const newAtt: TaskAttachment = {
      id: `att-${Date.now()}`,
      name: newAttName.trim(),
      size: '1.2 MB',
      type: newAttType,
      uploadedAt: 'Justo ahora',
    };
    const updated = [newAtt, ...(task.attachments || [])];
    onUpdateTask(
      appendActivity(
        {
          ...task,
          attachments: updated,
          attachmentsCount: updated.length,
        },
        `Adjuntó archivo "${newAtt.name}"`
      )
    );
    setNewAttName('');
    setShowAddAttachmentForm(false);
    onNotify(`Archivo "${newAtt.name}" adjuntado a ${task.code}`);
  };

  const handleRemoveAttachment = (attId: string) => {
    const updated = (task.attachments || []).filter((a) => a.id !== attId);
    onUpdateTask({
      ...task,
      attachments: updated,
      attachmentsCount: updated.length,
    });
    onNotify('Archivo eliminado');
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentInput.trim()) return;
    const newComment: TaskComment = {
      id: `comm-${Date.now()}`,
      authorName: 'Juan Martínez',
      avatarLetter: 'J',
      avatarColor: '#3B82F6',
      text: newCommentInput.trim(),
      time: 'Justo ahora',
    };
    const updated = [...(task.comments || []), newComment];
    onUpdateTask(
      appendActivity(
        {
          ...task,
          comments: updated,
          commentsCount: updated.length,
        },
        `Comentó en el ticket`
      )
    );
    setNewCommentInput('');
    onNotify(`Comentario publicado en ${task.code}`);
  };

  const getAttachmentIcon = (type: TaskAttachment['type']) => {
    switch (type) {
      case 'pdf':
        return {
          icon: 'picture_as_pdf',
          color: 'text-rose-400 bg-rose-500/15 border-rose-500/30',
        };
      case 'image':
        return {
          icon: 'image',
          color: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
        };
      case 'figma':
        return {
          icon: 'design_services',
          color: 'text-purple-400 bg-purple-500/15 border-purple-500/30',
        };
      case 'code':
        return {
          icon: 'code',
          color: 'text-indigo-400 bg-indigo-500/15 border-indigo-500/30',
        };
      default:
        return {
          icon: 'description',
          color: 'text-sky-400 bg-sky-500/15 border-sky-500/30',
        };
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex justify-end">
        {/* Subtle Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-surface-container-lowest/70 backdrop-blur-sm"
        />

        {/* Slide-over Drawer Panel */}
        <motion.aside
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 32, stiffness: 320 }}
          onClick={(e) => e.stopPropagation()}
          className="relative z-10 w-full max-w-[540px] h-full bg-surface-container-low border-l border-outline-variant/25 shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Top Bar */}
          <div className="px-5 py-3.5 border-b border-outline-variant/15 flex items-center justify-between gap-3 bg-surface-container/60 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-surface-container-highest text-primary border border-primary/20">
                {task.code}
              </span>
              <span className="text-[11px] text-outline truncate">
                Sprint 42 · Detalle de Tarea
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={!prevCol}
                onClick={() => prevCol && onMoveTask(task.id, prevCol)}
                className="p-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest disabled:opacity-30 text-on-surface-variant hover:text-primary transition-colors"
                title="Regresar columna"
              >
                <span className="material-symbols-outlined text-[16px]">
                  arrow_back
                </span>
              </button>
              <button
                type="button"
                disabled={!nextCol}
                onClick={() => nextCol && onMoveTask(task.id, nextCol)}
                className="p-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest disabled:opacity-30 text-on-surface-variant hover:text-tertiary transition-colors"
                title="Avanzar columna"
              >
                <span className="material-symbols-outlined text-[16px]">
                  arrow_forward
                </span>
              </button>
              <div className="w-px h-4 bg-outline-variant/20 mx-1" />
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-lg text-outline hover:text-on-surface hover:bg-surface-container-high flex items-center justify-center transition-colors"
                title="Cerrar (Esc)"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
            {/* Editable Title */}
            <div>
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={handleSaveTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                className="w-full bg-transparent text-lg font-bold text-on-surface focus:bg-surface-container-lowest/70 px-2 py-1.5 -mx-2 rounded-xl border border-transparent focus:border-primary/40 outline-none transition-all"
              />
            </div>

            {/* Linear / Notion Style Properties Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-surface-container/60 border border-outline-variant/15 text-xs">
              {/* Estado */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-outline font-medium">Estado</span>
                <select
                  value={task.column}
                  onChange={(e) =>
                    onMoveTask(task.id, e.target.value as KanbanTask['column'])
                  }
                  className={`px-2.5 py-1 rounded-lg font-semibold outline-none cursor-pointer border border-outline-variant/20 ${
                    columns.find((c) => c.id === task.column)?.badgeBg ||
                    'bg-surface-container-high text-on-surface'
                  }`}
                >
                  {columns.map((c) => (
                    <option
                      key={c.id}
                      value={c.id}
                      className="bg-surface-container text-on-surface"
                    >
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Prioridad */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-outline font-medium">Prioridad</span>
                <select
                  value={task.priority}
                  onChange={(e) => {
                    const nextP = e.target.value as KanbanTask['priority'];
                    onUpdateTask(
                      appendActivity(
                        { ...task, priority: nextP },
                        `Cambió prioridad a ${nextP}`
                      )
                    );
                  }}
                  className="bg-surface-container-highest text-on-surface px-2.5 py-1 rounded-lg font-semibold border border-outline-variant/20 outline-none cursor-pointer"
                >
                  <option value="Urgente">Urgente</option>
                  <option value="Alta">Alta</option>
                  <option value="Media">Media</option>
                  <option value="Normal">Baja / Normal</option>
                </select>
              </div>

              {/* Asignado */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-outline font-medium">Asignado</span>
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-5 h-5 rounded-full text-white flex items-center justify-center text-[10px] font-bold shrink-0"
                    style={{ backgroundColor: task.assignee.avatarColor }}
                  >
                    {task.assignee.avatarLetter}
                  </span>
                  <select
                    value={task.assignee.name}
                    onChange={(e) => {
                      const chosenName = e.target.value;
                      const member = teamMembers.find(
                        (m) => m.name === chosenName
                      );
                      const nextAssignee: KanbanTask['assignee'] = {
                        name: chosenName,
                        avatarLetter: member
                          ? member.avatarLetter.slice(0, 1)
                          : chosenName[0],
                        avatarColor: member ? member.avatarColor : '#8B5CF6',
                      };
                      if (onAssignTask) {
                        onAssignTask(task.id, nextAssignee);
                      } else {
                        onUpdateTask({ ...task, assignee: nextAssignee });
                      }
                      onNotify(`👤 ${task.code} asignada a ${chosenName}`);
                    }}
                    className="bg-surface-container-highest text-on-surface px-2 py-1 rounded-lg border border-outline-variant/20 outline-none cursor-pointer max-w-[140px]"
                  >
                    {(teamMembers.length > 0
                      ? teamMembers.map((m) => m.name)
                      : [
                          'Juan Martínez',
                          'María Gómez',
                          'Carlos Ramos',
                          'Sarah Chen',
                        ]
                    ).map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Fecha límite */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-outline font-medium">Fecha límite</span>
                <input
                  type="text"
                  value={dueDateDraft}
                  placeholder="ej. 30 Oct"
                  onChange={(e) => setDueDateDraft(e.target.value)}
                  onBlur={handleSaveDueDate}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                  className="w-28 bg-surface-container-lowest text-on-surface px-2.5 py-1 rounded-lg border border-outline-variant/20 focus:border-primary outline-none text-right font-mono"
                />
              </div>

              {/* Etiquetas */}
              <div className="sm:col-span-2 flex items-start justify-between gap-2 pt-2 border-t border-outline-variant/10">
                <span className="text-outline font-medium pt-1">Etiquetas</span>
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {task.tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-surface-container-highest text-on-surface-variant text-[11px] flex items-center gap-1"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        className="opacity-60 hover:opacity-100 hover:text-error"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  {showTagInput ? (
                    <form onSubmit={handleAddTag} className="flex items-center gap-1">
                      <input
                        type="text"
                        autoFocus
                        value={newTagInput}
                        onChange={(e) => setNewTagInput(e.target.value)}
                        placeholder="Etiqueta..."
                        className="w-24 bg-surface-container-lowest text-on-surface px-2 py-0.5 rounded border border-primary/50 text-[11px] outline-none"
                      />
                      <button
                        type="submit"
                        className="px-1.5 py-0.5 rounded bg-primary text-on-primary text-[10px] font-bold"
                      >
                        OK
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowTagInput(true)}
                      className="px-2 py-0.5 rounded bg-surface-container-high hover:bg-primary-container hover:text-primary text-outline text-[11px] transition-colors"
                    >
                      + etiqueta
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Section Tabs */}
            <div className="flex items-center gap-1 p-1 bg-surface-container-lowest rounded-xl border border-outline-variant/20">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                  activeTab === 'all'
                    ? 'bg-surface-container-high text-on-surface shadow-sm'
                    : 'text-outline hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">
                  checklist
                </span>
                <span>Subtareas & Notas</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('files')}
                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                  activeTab === 'files'
                    ? 'bg-surface-container-high text-primary shadow-sm'
                    : 'text-outline hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">
                  attach_file
                </span>
                <span>Archivos ({task.attachments?.length || 0})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('comments')}
                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                  activeTab === 'comments'
                    ? 'bg-surface-container-high text-secondary shadow-sm'
                    : 'text-outline hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">
                  forum
                </span>
                <span>Actividad ({task.comments?.length || 0})</span>
              </button>
            </div>

            {/* TAB 1: DESCRIPTION, TECHNICAL NOTES & INTERACTIVE SUBTASKS */}
            {activeTab === 'all' && (
              <div className="space-y-4">
                {/* Interactive Subtasks Checklist */}
                <div className="p-4 rounded-xl bg-surface-container/60 border border-outline-variant/15 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px] text-tertiary">
                        task_alt
                      </span>
                      <h4 className="text-xs font-bold text-on-surface">
                        Subtareas
                      </h4>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-tertiary">
                      {completedCount}/{totalCount} ({progressPct}%)
                    </span>
                  </div>

                  {/* Real-time progress bar */}
                  <div className="w-full h-1.5 rounded-full bg-surface-container-lowest overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        totalCount > 0 && completedCount === totalCount
                          ? 'bg-tertiary'
                          : 'bg-primary-container'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>

                  {/* Checklist */}
                  <div className="space-y-1.5">
                    {subtaskItems.map((item) => (
                      <div
                        key={item.id}
                        className="group/sub flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-surface-container-lowest/60 hover:bg-surface-container-high/70 border border-outline-variant/10 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleSubtask(item.id)}
                          className="flex items-center gap-2.5 flex-1 text-left min-w-0"
                        >
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
                              item.completed
                                ? 'bg-tertiary border-tertiary text-on-tertiary'
                                : 'border-outline-variant/60 hover:border-primary'
                            }`}
                          >
                            {item.completed && (
                              <span className="material-symbols-outlined text-[13px] font-bold">
                                check
                              </span>
                            )}
                          </span>
                          <span
                            className={`text-xs truncate ${
                              item.completed
                                ? 'line-through text-outline'
                                : 'text-on-surface'
                            }`}
                          >
                            {item.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveSubtask(item.id)}
                          className="opacity-0 group-hover/sub:opacity-100 text-outline hover:text-error p-0.5 transition-opacity"
                          title="Eliminar subtarea"
                        >
                          <span className="material-symbols-outlined text-[15px]">
                            close
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Add new subtask */}
                  <form onSubmit={handleAddSubtask} className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={newSubtaskTitle}
                      onChange={(e) => setNewSubtaskTitle(e.target.value)}
                      placeholder="+ Añadir subtarea..."
                      className="flex-1 bg-surface-container-lowest text-on-surface px-3 py-1.5 rounded-lg border border-outline-variant/25 focus:border-primary text-xs outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!newSubtaskTitle.trim()}
                      className="px-3 py-1.5 rounded-lg bg-primary-container hover:bg-primary text-on-primary-container hover:text-on-primary disabled:opacity-40 text-xs font-semibold transition-colors"
                    >
                      Añadir
                    </button>
                  </form>
                </div>

                {/* Description */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-outline">
                    Descripción
                  </label>
                  <textarea
                    rows={3}
                    value={descDraft}
                    onChange={(e) => setDescDraft(e.target.value)}
                    onBlur={handleSaveDescription}
                    placeholder="Agrega contexto funcional, criterios de aceptación o alcance..."
                    className="w-full bg-surface-container-lowest/70 text-on-surface text-xs leading-relaxed p-3 rounded-xl border border-outline-variant/20 focus:border-primary outline-none resize-none"
                  />
                </div>

                {/* Technical Notes */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-outline">
                      Notas Técnicas / Endpoints
                    </label>
                    {notesDraft !== (task.technicalNotes || '') && (
                      <button
                        type="button"
                        onClick={handleSaveNotes}
                        className="text-[11px] font-semibold text-tertiary hover:underline"
                      >
                        Guardar notas
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    onBlur={handleSaveNotes}
                    placeholder="Notas de arquitectura, payloads JSON, comandos o decisiones de implementación..."
                    className="w-full bg-surface-container-lowest/70 text-on-surface font-mono text-[11px] leading-relaxed p-3 rounded-xl border border-outline-variant/20 focus:border-tertiary outline-none resize-none"
                  />
                </div>
              </div>
            )}

            {/* TAB 2: FILES */}
            {activeTab === 'files' && (
              <div className="space-y-3 p-4 rounded-xl bg-surface-container/60 border border-outline-variant/15">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-semibold text-on-surface text-xs">
                    Documentación y Archivos Adjuntos
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setShowAddAttachmentForm(!showAddAttachmentForm)
                    }
                    className="px-3 py-1.5 rounded-lg bg-primary-container hover:bg-primary text-on-primary-container hover:text-on-primary text-xs font-semibold flex items-center gap-1 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[15px]">
                      add
                    </span>
                    <span>Adjuntar</span>
                  </button>
                </div>

                {showAddAttachmentForm && (
                  <form
                    onSubmit={handleAddAttachment}
                    className="p-3 rounded-lg bg-surface-container-lowest border border-primary/30 space-y-2.5"
                  >
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="ej. schema-v2.sql"
                        value={newAttName}
                        onChange={(e) => setNewAttName(e.target.value)}
                        className="col-span-2 bg-surface-container text-on-surface px-2.5 py-1.5 rounded-lg border border-outline-variant/25 text-xs outline-none"
                      />
                      <select
                        value={newAttType}
                        onChange={(e) =>
                          setNewAttType(e.target.value as TaskAttachment['type'])
                        }
                        className="bg-surface-container text-on-surface px-2 py-1.5 rounded-lg border border-outline-variant/25 text-xs outline-none"
                      >
                        <option value="pdf">PDF</option>
                        <option value="image">Imagen</option>
                        <option value="code">Código</option>
                        <option value="figma">Figma</option>
                        <option value="doc">Doc</option>
                      </select>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddAttachmentForm(false)}
                        className="text-xs text-outline hover:text-on-surface px-2 py-1"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 rounded-lg bg-primary text-on-primary text-xs font-semibold"
                      >
                        Guardar
                      </button>
                    </div>
                  </form>
                )}

                {task.attachments && task.attachments.length > 0 ? (
                  <div className="space-y-2">
                    {task.attachments.map((file) => {
                      const style = getAttachmentIcon(file.type);
                      return (
                        <div
                          key={file.id}
                          className="p-2.5 rounded-xl bg-surface-container-high/70 border border-outline-variant/15 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${style.color}`}
                            >
                              <span className="material-symbols-outlined text-[17px]">
                                {style.icon}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-on-surface truncate">
                                {file.name}
                              </p>
                              <p className="text-[10px] text-outline font-mono">
                                {file.size} · {file.uploadedAt}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                onNotify(`Descargando ${file.name}...`)
                              }
                              className="p-1 rounded text-outline hover:text-tertiary"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                download
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveAttachment(file.id)}
                              className="p-1 rounded text-outline hover:text-error"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                delete
                              </span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-outline py-4 text-center">
                    No hay archivos adjuntos todavía.
                  </p>
                )}
              </div>
            )}

            {/* TAB 3: COMMENTS & ACTIVITY LOG */}
            {activeTab === 'comments' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-surface-container/60 border border-outline-variant/15 space-y-3">
                  <h4 className="text-xs font-bold text-on-surface">
                    Comentarios del Equipo
                  </h4>
                  <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                    {task.comments && task.comments.length > 0 ? (
                      task.comments.map((comm) => (
                        <div
                          key={comm.id}
                          className="p-3 rounded-xl bg-surface-container-high/75 border border-outline-variant/15 flex items-start gap-2.5"
                        >
                          <div
                            className="w-6 h-6 rounded-full text-white flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5"
                            style={{ backgroundColor: comm.avatarColor }}
                          >
                            {comm.avatarLetter}
                          </div>
                          <div className="flex-1 min-w-0 space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-on-surface truncate">
                                {comm.authorName}
                              </span>
                              <span className="text-[10px] text-outline font-mono shrink-0">
                                {comm.time}
                              </span>
                            </div>
                            <p className="text-xs text-on-surface-variant leading-relaxed">
                              {comm.text}
                            </p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-outline text-center py-3">
                        Sin comentarios aún.
                      </p>
                    )}
                  </div>

                  <form
                    onSubmit={handleAddComment}
                    className="flex items-center gap-2 pt-2 border-t border-outline-variant/15"
                  >
                    <input
                      type="text"
                      required
                      placeholder="Escribe un comentario rápido..."
                      value={newCommentInput}
                      onChange={(e) => setNewCommentInput(e.target.value)}
                      className="flex-1 bg-surface-container-lowest text-on-surface px-3 py-2 rounded-lg border border-outline-variant/25 focus:border-secondary text-xs outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3 py-2 rounded-lg bg-secondary text-on-secondary text-xs font-semibold flex items-center gap-1 shrink-0"
                    >
                      <span>Enviar</span>
                      <span className="material-symbols-outlined text-[14px]">
                        send
                      </span>
                    </button>
                  </form>
                </div>

                {/* Activity Log */}
                <div className="p-4 rounded-xl bg-surface-container/40 border border-outline-variant/15 space-y-2.5">
                  <h4 className="text-xs font-bold text-on-surface-variant">
                    Historial de Actividad
                  </h4>
                  <div className="space-y-2 text-[11px]">
                    {(task.activityLog && task.activityLog.length > 0
                      ? task.activityLog
                      : [
                          {
                            id: 'init-1',
                            actor: task.assignee.name,
                            text: `Ticket ${task.code} activo en Sprint 42`,
                            time: task.dueDate || 'Reciente',
                          },
                        ]
                    ).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-2 text-outline"
                      >
                        <span className="truncate">
                          <strong className="text-on-surface-variant font-medium">
                            {entry.actor}
                          </strong>{' '}
                          · {entry.text}
                        </span>
                        <span className="font-mono text-[10px] shrink-0">
                          {entry.time}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </motion.aside>
      </div>
    </AnimatePresence>
  );
};
