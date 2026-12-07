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
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Input,
  Select,
  Textarea,
} from '../ui';
import { getPriorityMeta, PRIORITY_OPTIONS } from '../../utils/priority';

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
  onDeleteTask?: (taskId: string) => void;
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
  onDeleteTask,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'files' | 'comments'>(initialTab);
  const [titleDraft, setTitleDraft] = useState('');
  const [descDraft, setDescDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [dueDateDraft, setDueDateDraft] = useState('');
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newTagInput, setNewTagInput] = useState('');
  const [showTagInput, setShowTagInput] = useState(false);

  const [showAddAttachmentForm, setShowAddAttachmentForm] = useState(false);
  const [newAttName, setNewAttName] = useState('');
  const [newAttType, setNewAttType] = useState<TaskAttachment['type']>('pdf');
  const [newCommentInput, setNewCommentInput] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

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
      setConfirmDeleteOpen(false);
    }
  }, [task?.id]);

  if (!task) return null;

  const subtaskItems = resolveSubtaskItems(task);
  const completedCount = subtaskItems.filter((s) => s.completed).length;
  const totalCount = subtaskItems.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const colOrder: KanbanTask['column'][] = ['todo', 'in_progress', 'review', 'done'];
  const currentIdx = colOrder.indexOf(task.column);
  const prevCol = currentIdx > 0 ? colOrder[currentIdx - 1] : null;
  const nextCol = currentIdx < colOrder.length - 1 ? colOrder[currentIdx + 1] : null;
  const pMeta = getPriorityMeta(task.priority);

  const appendActivity = (baseTask: KanbanTask, text: string): KanbanTask => {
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
    onUpdateTask(appendActivity({ ...task, title: clean }, `Actualizó el título a "${clean}"`));
    onNotify(`Título actualizado en ${task.code}`);
  };

  const handleSaveDescription = () => {
    if (descDraft === (task.description || '')) return;
    onUpdateTask(
      appendActivity({ ...task, description: descDraft }, 'Actualizó la descripción del ticket')
    );
  };

  const handleSaveNotes = () => {
    if (notesDraft === (task.technicalNotes || '')) return;
    onUpdateTask(appendActivity({ ...task, technicalNotes: notesDraft }, 'Guardó notas técnicas'));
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
        `${toggled?.completed ? 'Completó' : 'Reabrió'} subtarea: "${toggled?.title || ''}"`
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
        { ...task, attachments: updated, attachmentsCount: updated.length },
        `Adjuntó archivo "${newAtt.name}"`
      )
    );
    setNewAttName('');
    setShowAddAttachmentForm(false);
    onNotify(`Archivo "${newAtt.name}" adjuntado a ${task.code}`);
  };

  const handleRemoveAttachment = (attId: string) => {
    const updated = (task.attachments || []).filter((a) => a.id !== attId);
    onUpdateTask({ ...task, attachments: updated, attachmentsCount: updated.length });
    onNotify('Archivo eliminado');
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentInput.trim()) return;
    const newComment: TaskComment = {
      id: `comm-${Date.now()}`,
      authorName: 'Juan Martínez',
      avatarLetter: 'J',
      avatarColor: '#4f46e5',
      text: newCommentInput.trim(),
      time: 'Justo ahora',
    };
    const updated = [...(task.comments || []), newComment];
    onUpdateTask(
      appendActivity(
        { ...task, comments: updated, commentsCount: updated.length },
        'Comentó en el ticket'
      )
    );
    setNewCommentInput('');
    onNotify(`Comentario publicado en ${task.code}`);
  };

  const getAttachmentIcon = (type: TaskAttachment['type']) => {
    switch (type) {
      case 'pdf':
        return { icon: 'picture_as_pdf', color: 'text-danger bg-danger-container border-danger/30' };
      case 'image':
        return { icon: 'image', color: 'text-success bg-success-container border-success/30' };
      case 'figma':
        return { icon: 'design_services', color: 'text-primary bg-primary-container/60 border-primary/30' };
      case 'code':
        return { icon: 'code', color: 'text-info bg-info-container border-info/30' };
      default:
        return { icon: 'description', color: 'text-secondary bg-secondary-container/60 border-secondary/30' };
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex justify-end">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-surface-container-lowest/75 backdrop-blur-sm"
        />

        <motion.aside
          role="dialog"
          aria-modal="true"
          aria-label={`Detalle de tarea ${task.code}`}
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 32, stiffness: 320 }}
          onClick={(e) => e.stopPropagation()}
          className="relative z-10 w-full max-w-[560px] h-full bg-surface-container-low border-l border-outline-variant/35 shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Top Bar */}
          <div className="px-4 sm:px-5 py-3.5 border-b border-outline-variant/25 flex items-center justify-between gap-2 bg-surface-container/60 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Badge variant="primary">
                <span className="nx-mono font-bold">{task.code}</span>
              </Badge>
              <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${pMeta.badgeClass}`}>
                {pMeta.label}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={!prevCol}
                onClick={() => prevCol && onMoveTask(task.id, prevCol)}
                aria-label="Regresar columna"
                className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] rounded-lg bg-surface-container-high hover:bg-surface-container-highest disabled:opacity-30 text-on-surface-variant hover:text-primary transition-colors flex items-center justify-center cursor-pointer"
                title="Regresar columna"
              >
                <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                  arrow_back
                </span>
              </button>
              <button
                type="button"
                disabled={!nextCol}
                onClick={() => nextCol && onMoveTask(task.id, nextCol)}
                aria-label="Avanzar columna"
                className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] rounded-lg bg-surface-container-high hover:bg-surface-container-highest disabled:opacity-30 text-on-surface-variant hover:text-tertiary transition-colors flex items-center justify-center cursor-pointer"
                title="Avanzar columna"
              >
                <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
              {onDeleteTask && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  aria-label="Eliminar tarea"
                  className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] rounded-lg bg-danger-container/50 hover:bg-danger-container text-danger transition-colors flex items-center justify-center cursor-pointer"
                  title="Eliminar tarea"
                >
                  <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                    delete
                  </span>
                </button>
              )}
              <div className="w-px h-5 bg-outline-variant/30 mx-1" />
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar panel de detalle"
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-lg text-outline hover:text-on-surface hover:bg-surface-container-high flex items-center justify-center transition-colors cursor-pointer"
                title="Cerrar (Esc)"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
            <div>
              <input
                type="text"
                aria-label="Título de la tarea"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={handleSaveTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
                className="w-full bg-transparent text-lg font-bold text-on-surface focus:bg-surface-container-lowest/70 px-2 py-1.5 -mx-2 rounded-xl border border-transparent focus:border-primary/40 outline-none transition-all"
              />
            </div>

            {/* Properties Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-surface-container/60 border border-outline-variant/25 text-xs">
              <Select
                label="Estado"
                value={task.column}
                onChange={(e) => onMoveTask(task.id, e.target.value as KanbanTask['column'])}
                options={columns.map((c) => ({ value: c.id, label: c.label }))}
              />

              <Select
                label="Prioridad"
                value={task.priority}
                onChange={(e) => {
                  const nextP = e.target.value as KanbanTask['priority'];
                  onUpdateTask(appendActivity({ ...task, priority: nextP }, `Cambió prioridad a ${nextP}`));
                }}
                options={PRIORITY_OPTIONS.map((p) => ({
                  value: p,
                  label: p === 'Normal' ? 'Normal / Baja' : p,
                }))}
              />

              <Select
                label="Asignado"
                value={task.assignee.name}
                onChange={(e) => {
                  const chosenName = e.target.value;
                  const member = teamMembers.find((m) => m.name === chosenName);
                  const nextAssignee: KanbanTask['assignee'] = {
                    name: chosenName,
                    avatarLetter: member ? member.avatarLetter.slice(0, 1) : chosenName[0],
                    avatarColor: member ? member.avatarColor : '#4f46e5',
                  };
                  if (onAssignTask) {
                    onAssignTask(task.id, nextAssignee);
                  } else {
                    onUpdateTask({ ...task, assignee: nextAssignee });
                  }
                  onNotify(`${task.code} asignada a ${chosenName}`);
                }}
                options={(teamMembers.length > 0
                  ? teamMembers.map((m) => m.name)
                  : ['Juan Martínez', 'María Gómez', 'Carlos Ramos', 'Sarah Chen']
                ).map((name) => ({ value: name, label: name }))}
              />

              <Input
                label="Fecha límite"
                value={dueDateDraft}
                placeholder="ej. Hoy / 30 Oct"
                onChange={(e) => setDueDateDraft(e.target.value)}
                onBlur={handleSaveDueDate}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />

              <div className="sm:col-span-2 flex items-start justify-between gap-2 pt-2 border-t border-outline-variant/20">
                <span className="text-xs font-medium text-on-surface-variant pt-1">Etiquetas</span>
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {task.tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded-md bg-surface-container-highest text-on-surface-variant text-[11px] font-medium flex items-center gap-1"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        aria-label={`Quitar etiqueta ${tag}`}
                        className="opacity-70 hover:opacity-100 hover:text-danger cursor-pointer"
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
                        aria-label="Nueva etiqueta"
                        value={newTagInput}
                        onChange={(e) => setNewTagInput(e.target.value)}
                        placeholder="Etiqueta..."
                        className="w-24 bg-surface-container-lowest text-on-surface px-2 py-1 rounded border border-primary/50 text-xs outline-none"
                      />
                      <Button type="submit" size="sm" variant="primary">
                        OK
                      </Button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowTagInput(true)}
                      className="px-2 py-1 rounded-md bg-surface-container-high hover:bg-primary-container hover:text-on-primary-container text-outline text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      + etiqueta
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Section Tabs */}
            <div className="flex items-center gap-1 p-1 bg-surface-container-lowest rounded-xl border border-outline-variant/25">
              {(
                [
                  { id: 'all', icon: 'checklist', label: 'Subtareas & Notas' },
                  { id: 'files', icon: 'attach_file', label: `Archivos (${task.attachments?.length || 0})` },
                  { id: 'comments', icon: 'forum', label: `Actividad (${task.comments?.length || 0})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 min-h-[40px] sm:min-h-[34px] py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-surface-container-high text-on-surface shadow-sm'
                      : 'text-outline hover:text-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {/* TAB 1 */}
            {activeTab === 'all' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-surface-container/60 border border-outline-variant/25 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px] text-tertiary" aria-hidden="true">
                        task_alt
                      </span>
                      <h4 className="text-xs font-bold text-on-surface">Subtareas</h4>
                    </div>
                    <span className="nx-mono tabular-nums font-semibold text-tertiary">
                      {completedCount}/{totalCount} ({progressPct}%)
                    </span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-surface-container-lowest overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        totalCount > 0 && completedCount === totalCount
                          ? 'bg-tertiary'
                          : 'bg-primary'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>

                  <div className="space-y-1.5">
                    {subtaskItems.map((item) => (
                      <div
                        key={item.id}
                        className="group/sub flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-surface-container-lowest/70 hover:bg-surface-container-high/70 border border-outline-variant/15 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleSubtask(item.id)}
                          className="flex items-center gap-2.5 flex-1 text-left min-w-0 cursor-pointer"
                        >
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
                              item.completed
                                ? 'bg-tertiary border-tertiary text-on-tertiary'
                                : 'border-outline-variant/70 hover:border-primary'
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
                              item.completed ? 'line-through text-outline' : 'text-on-surface'
                            }`}
                          >
                            {item.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveSubtask(item.id)}
                          aria-label={`Eliminar subtarea ${item.title}`}
                          className="opacity-60 group-hover/sub:opacity-100 text-outline hover:text-danger p-1 transition-opacity cursor-pointer"
                          title="Eliminar subtarea"
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            close
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleAddSubtask} className="flex gap-2 pt-1">
                    <Input
                      value={newSubtaskTitle}
                      onChange={(e) => setNewSubtaskTitle(e.target.value)}
                      placeholder="+ Añadir subtarea..."
                    />
                    <Button type="submit" size="sm" variant="primary" disabled={!newSubtaskTitle.trim()}>
                      Añadir
                    </Button>
                  </form>
                </div>

                <Textarea
                  label="Descripción"
                  rows={3}
                  value={descDraft}
                  onChange={(e) => setDescDraft(e.target.value)}
                  onBlur={handleSaveDescription}
                  placeholder="Agrega contexto funcional, criterios de aceptación o alcance..."
                />

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-on-surface-variant">
                      Notas Técnicas / Endpoints
                    </span>
                    {notesDraft !== (task.technicalNotes || '') && (
                      <button
                        type="button"
                        onClick={handleSaveNotes}
                        className="text-xs font-semibold text-tertiary hover:underline cursor-pointer"
                      >
                        Guardar notas
                      </button>
                    )}
                  </div>
                  <Textarea
                    rows={3}
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    onBlur={handleSaveNotes}
                    placeholder="Notas de arquitectura, payloads JSON, comandos o decisiones..."
                    className="font-mono text-xs"
                  />
                </div>
              </div>
            )}

            {/* TAB 2 */}
            {activeTab === 'files' && (
              <div className="space-y-3 p-4 rounded-xl bg-surface-container/60 border border-outline-variant/25">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-semibold text-on-surface text-xs">
                    Documentación y Archivos Adjuntos
                  </h4>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon="add"
                    onClick={() => setShowAddAttachmentForm(!showAddAttachmentForm)}
                  >
                    Adjuntar
                  </Button>
                </div>

                {showAddAttachmentForm && (
                  <form
                    onSubmit={handleAddAttachment}
                    className="p-3 rounded-lg bg-surface-container-lowest border border-primary/30 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className="sm:col-span-2">
                        <Input
                          required
                          placeholder="ej. schema-v2.sql"
                          value={newAttName}
                          onChange={(e) => setNewAttName(e.target.value)}
                        />
                      </div>
                      <Select
                        value={newAttType}
                        onChange={(e) => setNewAttType(e.target.value as TaskAttachment['type'])}
                        options={[
                          { value: 'pdf', label: 'PDF' },
                          { value: 'image', label: 'Imagen' },
                          { value: 'code', label: 'Código' },
                          { value: 'figma', label: 'Figma' },
                          { value: 'doc', label: 'Doc' },
                        ]}
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="sm" onClick={() => setShowAddAttachmentForm(false)}>
                        Cancelar
                      </Button>
                      <Button type="submit" variant="primary" size="sm">
                        Guardar
                      </Button>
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
                          className="p-2.5 rounded-xl bg-surface-container-high/70 border border-outline-variant/20 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${style.color}`}
                            >
                              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                                {style.icon}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-on-surface truncate">
                                {file.name}
                              </p>
                              <p className="text-[11px] text-outline nx-mono">
                                {file.size} · {file.uploadedAt}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label={`Descargar ${file.name}`}
                              onClick={() => onNotify(`Descargando ${file.name}...`)}
                              className="p-1.5 rounded text-outline hover:text-tertiary cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                                download
                              </span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Eliminar ${file.name}`}
                              onClick={() => handleRemoveAttachment(file.id)}
                              className="p-1.5 rounded text-outline hover:text-danger cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                                delete
                              </span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState
                    compact
                    illustration="files"
                    title="Sin archivos adjuntos"
                    description="Adjunta especificaciones, capturas o código relacionado con este ticket."
                  />
                )}
              </div>
            )}

            {/* TAB 3 */}
            {activeTab === 'comments' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-surface-container/60 border border-outline-variant/25 space-y-3">
                  <h4 className="text-xs font-bold text-on-surface">Comentarios del Equipo</h4>
                  <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                    {task.comments && task.comments.length > 0 ? (
                      task.comments.map((comm) => (
                        <div
                          key={comm.id}
                          className="p-3 rounded-xl bg-surface-container-high/75 border border-outline-variant/20 flex items-start gap-2.5"
                        >
                          <Avatar
                            letter={comm.avatarLetter}
                            color={comm.avatarColor}
                            name={comm.authorName}
                            size="sm"
                          />
                          <div className="flex-1 min-w-0 space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-on-surface truncate">
                                {comm.authorName}
                              </span>
                              <span className="text-[11px] text-outline nx-mono shrink-0">
                                {comm.time}
                              </span>
                            </div>
                            <p className="text-[13px] text-on-surface-variant leading-relaxed">
                              {comm.text}
                            </p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-outline text-center py-3">Sin comentarios aún.</p>
                    )}
                  </div>

                  <form
                    onSubmit={handleAddComment}
                    className="flex items-center gap-2 pt-2 border-t border-outline-variant/20"
                  >
                    <Input
                      required
                      placeholder="Escribe un comentario rápido..."
                      value={newCommentInput}
                      onChange={(e) => setNewCommentInput(e.target.value)}
                    />
                    <Button type="submit" variant="primary" size="sm" iconRight="send">
                      Enviar
                    </Button>
                  </form>
                </div>

                <div className="p-4 rounded-xl bg-surface-container/40 border border-outline-variant/20 space-y-2.5">
                  <h4 className="text-xs font-bold text-on-surface-variant">
                    Historial de Actividad
                  </h4>
                  <div className="space-y-2 text-xs">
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
                      <div key={entry.id} className="flex items-center justify-between gap-2 text-outline">
                        <span className="truncate">
                          <strong className="text-on-surface-variant font-medium">
                            {entry.actor}
                          </strong>{' '}
                          · {entry.text}
                        </span>
                        <span className="nx-mono shrink-0">{entry.time}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </motion.aside>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          if (onDeleteTask) {
            onDeleteTask(task.id);
            onClose();
          }
        }}
        title={`¿Eliminar ${task.code}?`}
        description={`Se eliminará la tarea "${task.title}" del tablero. Podrás deshacer esta acción durante 5 segundos.`}
        confirmLabel="Eliminar tarea"
        variant="danger"
      />
    </AnimatePresence>
  );
};
