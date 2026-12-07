import React, { useEffect, useState } from 'react';
import { ScreenId, KanbanTask, CalendarEvent } from '../types';
import { Button, Badge, Card, EmptyState, MessageSkeleton, Modal } from '../components/ui';
import { useToast } from '../contexts/ToastContext';
import { getTodayISO, formatShortDueDate, resolveDateISOToDay, getToday } from '../utils/dates';
import { getDate } from 'date-fns';

interface AssistantScreenProps {
  onNavigate: (screen: ScreenId) => void;
  kanbanTasks?: KanbanTask[];
  calendarEvents?: CalendarEvent[];
  onAddTask?: (task: Omit<KanbanTask, 'id'>) => void;
  onAddEvent?: (event: Omit<CalendarEvent, 'id'>) => void;
  onUpdateTask?: (task: KanbanTask) => void;
  onApplyKanbanBoard?: (tasks: Partial<KanbanTask>[]) => void;
}

interface ProposedAction {
  id: string;
  type: 'create_task' | 'move_task' | 'create_event' | 'summarize';
  label: string;
  title?: string;
  taskCode?: string;
  column?: KanbanTask['column'];
  priority?: KanbanTask['priority'];
  dueDate?: string;
  tags?: string[];
  dateISO?: string;
  startTime?: string;
  endTime?: string;
  status?: 'pending' | 'confirmed' | 'dismissed';
}

interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  time: string;
  bullets?: string[];
  hasPreview?: boolean;
  actions?: ProposedAction[];
  meta?: string;
  errorRetryPrompt?: string;
  animateTypewriter?: boolean;
}

const TypewriterBlock: React.FC<{ text: string; animate?: boolean }> = ({ text, animate }) => {
  const [len, setLen] = useState(animate ? 0 : text.length);

  useEffect(() => {
    if (!animate) {
      setLen(text.length);
      return;
    }
    setLen(0);
    const step = Math.max(3, Math.ceil(text.length / 28));
    const timer = window.setInterval(() => {
      setLen((prev) => {
        const next = prev + step;
        if (next >= text.length) {
          window.clearInterval(timer);
          return text.length;
        }
        return next;
      });
    }, 16);
    return () => window.clearInterval(timer);
  }, [text, animate]);

  return <p className="whitespace-pre-wrap leading-relaxed">{text.slice(0, len)}</p>;
};

export const AssistantScreen: React.FC<AssistantScreenProps> = ({
  onNavigate,
  kanbanTasks = [],
  calendarEvents = [],
  onAddTask,
  onAddEvent,
  onUpdateTask,
  onApplyKanbanBoard,
}) => {
  const { showToast } = useToast();
  const [responseStyle, setResponseStyle] = useState<'Equilibrado' | 'Ejecutivo' | 'Técnico'>('Equilibrado');
  const [inputText, setInputText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      sender: 'ai',
      text: 'Soy Nexus AI Copilot conectado con Gemini. Puedo analizar tu tablero Kanban, detectar cuellos de botella, redactar minutas y proponerte tareas o eventos listos para confirmar.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      hasPreview: true,
      meta: 'Gemini Engine Activo',
    },
  ]);

  const proposedTasks: Partial<KanbanTask>[] = [
    {
      code: 'NEX-301',
      title: 'Diseño de schema de datos',
      column: 'todo',
      priority: 'Alta',
      tags: ['PostgreSQL'],
      timeEstimate: '6h',
      subtasks: { completed: 0, total: 3 },
      assignee: { name: 'Juan Martínez', avatarLetter: 'JM', avatarColor: '#3B82F6' },
    },
    {
      code: 'NEX-302',
      title: 'Benchmark de latencia Sync',
      column: 'todo',
      priority: 'Media',
      tags: ['Performance'],
      timeEstimate: '4h',
      subtasks: { completed: 0, total: 2 },
      assignee: { name: 'Carlos Ramos', avatarLetter: 'CR', avatarColor: '#8B5CF6' },
    },
    {
      code: 'NEX-303',
      title: 'Setup de WebSockets CRDT',
      column: 'in_progress',
      priority: 'Urgente',
      tags: ['Realtime'],
      timeEstimate: '12h',
      subtasks: { completed: 1, total: 4 },
      assignee: { name: 'María Gómez', avatarLetter: 'MG', avatarColor: '#EC4899' },
    },
  ];

  const sendToGemini = async (prompt: string, appendUser: boolean) => {
    if (!prompt.trim() || isGenerating) return;
    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (appendUser) {
      setMessages((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}`,
          sender: 'user',
          text: prompt,
          time: timeLabel,
        },
      ]);
    }

    setIsGenerating(true);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: prompt,
          history: messages.slice(-6).map((m) => ({ sender: m.sender, text: m.text })),
          contextScope: 'Central',
          responseMode: responseStyle,
          context: {
            todayISO: getTodayISO(),
            tasks: kanbanTasks,
            events: calendarEvents,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Error interno consultando a Nexus AI');
      }

      const actions: ProposedAction[] = Array.isArray(data.actions)
        ? data.actions.map((a: any, i: number) => ({
            ...a,
            id: `asst-act-${Date.now()}-${i}`,
            status: 'pending',
          }))
        : [];

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: 'ai',
          text: data.reply,
          bullets: Array.isArray(data.bullets) && data.bullets.length > 0 ? data.bullets : undefined,
          actions: actions.length > 0 ? actions : undefined,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          meta: `Gemini · Estilo ${responseStyle}`,
          animateTypewriter: true,
        },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'ai',
          text: err?.message || 'No se pudo completar la consulta con Nexus AI.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          meta: 'Error de respuesta',
          errorRetryPrompt: prompt,
        },
      ]);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSendMessage = (e?: React.FormEvent, overridePrompt?: string) => {
    e?.preventDefault();
    const prompt = (overridePrompt ?? inputText).trim();
    if (!prompt) return;
    setInputText('');
    sendToGemini(prompt, true);
  };

  const handleConfirmAction = (msgId: string, act: ProposedAction) => {
    if (act.type === 'create_task' && onAddTask) {
      onAddTask({
        code: `NEX-${Math.floor(540 + Math.random() * 400)}`,
        title: act.title || act.label,
        description: 'Creada desde Nexus AI Copilot',
        column: act.column || 'todo',
        priority: act.priority || 'Alta',
        tags: act.tags && act.tags.length > 0 ? act.tags : ['IA Copilot'],
        subtasks: { completed: 0, total: 2 },
        assignee: { name: 'Juan Martínez', avatarLetter: 'JM', avatarColor: '#3B82F6' },
        dueDate: act.dueDate || formatShortDueDate(1),
      });
      showToast(`Tarea "${act.title || act.label}" creada en Kanban`, 'success');
    } else if (act.type === 'move_task' && onUpdateTask) {
      const target = kanbanTasks.find(
        (t) =>
          (act.taskCode && t.code.toLowerCase() === act.taskCode.toLowerCase()) ||
          (act.title && t.title.toLowerCase().includes(act.title.toLowerCase()))
      );
      if (target) {
        onUpdateTask({
          ...target,
          column: act.column || target.column,
          priority: act.priority || target.priority,
        });
        showToast(`${target.code} actualizado en Kanban`, 'success');
      } else {
        showToast('No se encontró esa tarea en el tablero actual.', 'warning');
      }
    } else if (act.type === 'create_event' && onAddEvent) {
      const targetDay = resolveDateISOToDay(act.dateISO) ?? getDate(getToday());
      onAddEvent({
        title: act.title || act.label,
        time: `${act.startTime || '11:00'} - ${act.endTime || '11:45'}`,
        startTime: act.startTime || '11:00',
        endTime: act.endTime || '11:45',
        day: targetDay,
        type: 'nexus_core',
        source: 'nexus_core',
        categoryLabel: 'Nexus AI',
      });
      showToast(`Evento "${act.title || act.label}" agregado a Agenda`, 'success');
    }

    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              actions: m.actions?.map((a) => (a.id === act.id ? { ...a, status: 'confirmed' } : a)),
            }
          : m
      )
    );
  };

  const handleDismissAction = (msgId: string, actionId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              actions: m.actions?.map((a) => (a.id === actionId ? { ...a, status: 'dismissed' } : a)),
            }
          : m
      )
    );
  };

  const handleApplyToKanban = () => {
    onApplyKanbanBoard?.(proposedTasks);
    showToast('Plantilla de arquitectura añadida al tablero Kanban', 'success');
    onNavigate('kanban');
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="flex flex-col w-full pb-24">
      <div className="relative w-full p-4 sm:p-6 flex flex-col gap-5 max-w-7xl mx-auto">
        {/* Header Bar */}
        <Card className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]">smart_toy</span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="nx-h3 text-on-surface font-semibold">Nexus AI Copilot</h1>
                <Badge variant="success" dot>Gemini Conectado</Badge>
              </div>
              <p className="text-xs text-outline truncate">
                Orquestador contextual sincronizado con {kanbanTasks.length} tareas y {calendarEvents.length} eventos
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 bg-surface-container p-1 rounded-xl border border-outline-variant/30 overflow-x-auto">
            {(['Equilibrado', 'Ejecutivo', 'Técnico'] as const).map((style) => (
              <button
                key={style}
                type="button"
                onClick={() => setResponseStyle(style)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  responseStyle === style
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {style}
              </button>
            ))}
          </div>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Conversation Column */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            <Card className="flex flex-col gap-4 min-h-[460px]">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-outline-variant/20">
                <div className="flex items-center gap-2 text-xs text-outline font-semibold uppercase tracking-wider">
                  <span className="material-symbols-outlined text-[16px]">history</span>
                  <span>Sesión Activa · NexusBoard Core</span>
                </div>
                <span className="nx-mono text-outline">
                  {kanbanTasks.filter((t) => t.column !== 'done').length} tareas abiertas
                </span>
              </div>

              {messages.length === 0 ? (
                <EmptyState
                  illustration="search"
                  title="Sin conversación activa"
                  description="Inicia una consulta sobre tu sprint, tareas o agenda para recibir propuestas accionables."
                />
              ) : (
                <div className="space-y-4">
                  {messages.map((msg) => (
                    <div key={msg.id} className="w-full">
                      {msg.sender === 'user' ? (
                        <div className="flex items-start justify-end gap-2.5">
                          <div className="flex flex-col items-end max-w-xl">
                            <span className="text-[11px] text-outline mb-1 font-mono">Tú · {msg.time}</span>
                            <div className="px-4 py-2.5 rounded-2xl rounded-tr-sm bg-primary text-on-primary text-[13.5px] shadow-sm">
                              {msg.text}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0 mt-1">
                            <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
                          </div>
                          <div className="flex-1 min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold text-primary">Nexus AI</span>
                              {msg.meta && <Badge variant={msg.errorRetryPrompt ? 'danger' : 'default'}>{msg.meta}</Badge>}
                              <span className="text-[11px] font-mono text-outline">{msg.time}</span>
                            </div>

                            <div
                              className={`p-3.5 rounded-2xl rounded-tl-sm border text-[13.5px] space-y-2.5 ${
                                msg.errorRetryPrompt
                                  ? 'bg-danger-container/40 border-danger/40 text-on-surface'
                                  : 'bg-surface-container border-outline-variant/25 text-on-surface'
                              }`}
                            >
                              <TypewriterBlock text={msg.text} animate={msg.animateTypewriter} />

                              {msg.bullets && msg.bullets.length > 0 && (
                                <ul className="pt-2 border-t border-outline-variant/20 space-y-1 text-[13px] text-on-surface-variant">
                                  {msg.bullets.map((b, i) => (
                                    <li key={i} className="flex items-start gap-2">
                                      <span className="text-primary">•</span>
                                      <span>{b}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}

                              {msg.actions && msg.actions.length > 0 && (
                                <div className="pt-2 border-t border-outline-variant/20 space-y-2">
                                  {msg.actions.map((act) => (
                                    <div
                                      key={act.id}
                                      className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                                    >
                                      <div className="min-w-0">
                                        <div className="text-xs font-semibold text-on-surface truncate">
                                          {act.label}
                                        </div>
                                        <div className="text-[11px] text-outline truncate">
                                          {[act.taskCode, act.title, act.priority, act.dateISO].filter(Boolean).join(' · ') || act.type}
                                        </div>
                                      </div>
                                      {act.status === 'pending' && act.type !== 'summarize' ? (
                                        <div className="flex items-center gap-2 shrink-0">
                                          <Button
                                            size="sm"
                                            variant="primary"
                                            onClick={() => handleConfirmAction(msg.id, act)}
                                          >
                                            Confirmar
                                          </Button>
                                          <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => handleDismissAction(msg.id, act.id)}
                                          >
                                            Descartar
                                          </Button>
                                        </div>
                                      ) : act.status === 'confirmed' ? (
                                        <Badge variant="success" icon="check_circle">Aplicada</Badge>
                                      ) : act.status === 'dismissed' ? (
                                        <Badge variant="outline">Descartada</Badge>
                                      ) : null}
                                    </div>
                                  ))}
                                </div>
                              )}

                              <div className="flex items-center justify-between pt-1">
                                {msg.errorRetryPrompt ? (
                                  <Button
                                    size="sm"
                                    variant="danger"
                                    icon="refresh"
                                    onClick={() => sendToGemini(msg.errorRetryPrompt!, false)}
                                  >
                                    Reintentar
                                  </Button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(msg.id, msg.text)}
                                    className="text-[11px] text-outline hover:text-on-surface flex items-center gap-1 font-medium cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-[14px]">
                                      {copiedId === msg.id ? 'check' : 'content_copy'}
                                    </span>
                                    <span>{copiedId === msg.id ? 'Copiado' : 'Copiar respuesta'}</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {msg.hasPreview && (
                              <div className="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/30 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline-variant/20">
                                  <div>
                                    <h4 className="text-sm font-semibold text-on-surface">
                                      Plantilla Rápida: Arquitectura NexusBoard
                                    </h4>
                                    <p className="text-xs text-outline">
                                      {proposedTasks.length} tareas estructuradas listas para insertar en Kanban
                                    </p>
                                  </div>
                                  <Badge variant="primary">Previsualización</Badge>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                  {proposedTasks.map((t) => (
                                    <div key={t.code} className="p-2.5 rounded-lg bg-surface-container-low border border-outline-variant/25 space-y-1">
                                      <span className="text-[11px] font-mono text-primary font-semibold">{t.code}</span>
                                      <p className="text-xs font-medium text-on-surface line-clamp-2">{t.title}</p>
                                      <span className="text-[11px] text-outline">{t.timeEstimate}</span>
                                    </div>
                                  ))}
                                </div>

                                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                                  <Button variant="secondary" size="sm" icon="edit_note" onClick={() => setShowEditModal(true)}>
                                    Ver detalle
                                  </Button>
                                  <Button variant="primary" size="sm" icon="bolt" onClick={handleApplyToKanban}>
                                    Insertar en Kanban
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {isGenerating && <MessageSkeleton />}
            </Card>

            {/* Input Prompt Bar */}
            <Card padding="sm" className="space-y-2.5">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {[
                  { label: '/resumen sprint', text: 'Genera un resumen ejecutivo de mi sprint actual y riesgos' },
                  { label: '/criticas', text: '¿Qué tareas urgentes o vencimientos próximos requieren atención?' },
                  { label: 'Proponer tarea', text: 'Crea una tarea alta prioridad para optimizar los tests de integración' },
                  { label: 'Agendar demo', text: 'Agenda una reunión de Demo del Sprint para mañana a las 11:00' },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => handleSendMessage(undefined, chip.text)}
                    className="px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-on-surface text-xs font-medium border border-outline-variant/30 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <form
                onSubmit={handleSendMessage}
                className="flex items-center gap-2 bg-surface-container-lowest px-3 py-2 rounded-xl border border-outline-variant/40 focus-within:border-primary"
              >
                <input
                  type="text"
                  aria-label="Prompt para Nexus AI Copilot"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Pregunta sobre tus tareas, pide crear tickets o planificar reuniones..."
                  className="flex-1 bg-transparent text-on-surface placeholder:text-outline text-[13.5px] outline-none"
                />
                <Button type="submit" size="sm" loading={isGenerating} iconRight="send" disabled={!inputText.trim()}>
                  Enviar
                </Button>
              </form>
            </Card>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            <Card className="space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
                <h2 className="nx-h3 text-on-surface font-semibold flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-[20px]">bolt</span>
                  <span>Accesos Contextuales</span>
                </h2>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('kanban')}
                className="w-full p-3 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 flex items-center justify-between text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="material-symbols-outlined text-primary text-[20px]">view_kanban</span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-on-surface truncate">Tablero Kanban</div>
                    <div className="text-[11px] text-outline truncate">{kanbanTasks.length} tareas en seguimiento</div>
                  </div>
                </div>
                <span className="material-symbols-outlined text-outline text-[18px]">chevron_right</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('agenda')}
                className="w-full p-3 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 flex items-center justify-between text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="material-symbols-outlined text-success text-[20px]">event_available</span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-on-surface truncate">Agenda & Sprints</div>
                    <div className="text-[11px] text-outline truncate">{calendarEvents.length} eventos programados</div>
                  </div>
                </div>
                <span className="material-symbols-outlined text-outline text-[18px]">chevron_right</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('mapas-mentales')}
                className="w-full p-3 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 flex items-center justify-between text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="material-symbols-outlined text-info text-[20px]">account_tree</span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-on-surface truncate">Mapas Mentales IA</div>
                    <div className="text-[11px] text-outline truncate">Generación de diagramas C4 y flujos</div>
                  </div>
                </div>
                <span className="material-symbols-outlined text-outline text-[18px]">chevron_right</span>
              </button>
            </Card>
          </div>
        </div>
      </div>

      <Modal
        open={showEditModal}
        onClose={() => setShowEditModal(false)}
        title="Tareas Propuestas de Arquitectura"
        icon="view_kanban"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowEditModal(false)}>
              Cerrar
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setShowEditModal(false);
                handleApplyToKanban();
              }}
            >
              Confirmar e Insertar
            </Button>
          </>
        }
      >
        <div className="space-y-2.5">
          {proposedTasks.map((t) => (
            <div
              key={t.code}
              className="p-3 rounded-xl bg-surface-container flex items-center justify-between gap-3 border border-outline-variant/25"
            >
              <span className="nx-mono text-primary font-bold">{t.code}</span>
              <span className="text-[13px] text-on-surface flex-1 truncate">{t.title}</span>
              <Badge variant="default">{t.timeEstimate}</Badge>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
};
