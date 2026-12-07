import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { KanbanTask, CalendarEvent, ScreenId } from '../types';
import { TaskWSConnectionState } from '../services/taskWebSocketService';
import { getTodayISO, getToday, resolveDateISOToDay, formatShortDueDate } from '../utils/dates';
import { getDate } from 'date-fns';
import { MessageSkeleton } from './ui';
import { useToast } from '../contexts/ToastContext';

export type ChatViewState = 'compact' | 'docked' | 'expanded';
type FloatingPanelState = 'compact' | 'open' | 'expanded';

export interface AIProposedAction {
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

interface FloatingAIChatProps {
  viewState?: ChatViewState;
  onViewStateChange?: (state: ChatViewState) => void;
  kanbanTasks?: KanbanTask[];
  calendarEvents?: CalendarEvent[];
  wsStatus?: TaskWSConnectionState;
  connectedPeersCount?: number;
  onAddTask?: (task: Omit<KanbanTask, 'id'>) => KanbanTask | void;
  onAddEvent?: (event: Omit<CalendarEvent, 'id'>) => void;
  onUpdateTask?: (task: KanbanTask) => void;
  onRestoreKanbanTasks?: (tasks: KanbanTask[]) => void;
  onRestoreCalendarEvents?: (events: CalendarEvent[]) => void;
  onApplyTasksToKanban?: (tasks: Partial<KanbanTask>[]) => void;
  onNavigateToScreen?: (screen: ScreenId) => void;
  onOpenSprintMetrics?: () => void;
  isSidebarCollapsed?: boolean;
}

type CommandCategory = 'Crear' | 'Navegar' | 'Consultar' | 'Acciones IA';

interface SlashCommandItem {
  id: string;
  cmd: string;
  category: CommandCategory;
  description: string;
  hint?: string;
  needsInput?: boolean;
  icon: string;
}

interface ParsedChips {
  priority?: 'Urgente' | 'Alta' | 'Media' | 'Normal';
  date?: string;
  tags: string[];
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  time: string;
  contextLabel?: string;
  modeLabel?: string;
  chips?: string[];
  bullets?: string[];
  proposedActions?: AIProposedAction[];
  actionBadge?: string;
  errorRetryPrompt?: string;
  animateTypewriter?: boolean;
}

type ContextScope = 'Central' | 'Sprint' | 'Kanban' | 'Agenda' | 'Pizarrón';
type ResponseMode = 'Equilibrado' | 'Ejecutivo' | 'Técnico' | 'Creativo';

const SLASH_COMMANDS: SlashCommandItem[] = [
  { id: 'cmd-tarea', cmd: '/tarea', category: 'Crear', description: 'Proponer tarea en Kanban con IA', hint: 'título prioridad:alta #tag', needsInput: true, icon: 'add_task' },
  { id: 'cmd-evento', cmd: '/evento', category: 'Crear', description: 'Agendar evento en Agenda con IA', hint: 'título hoy|mañana', needsInput: true, icon: 'event' },
  { id: 'cmd-ir-kanban', cmd: '/ir kanban', category: 'Navegar', description: 'Abrir tablero Kanban', needsInput: false, icon: 'view_kanban' },
  { id: 'cmd-ir-sprint', cmd: '/ir sprint', category: 'Navegar', description: 'Ver métricas del Sprint', needsInput: false, icon: 'monitoring' },
  { id: 'cmd-ir-agenda', cmd: '/ir agenda', category: 'Navegar', description: 'Abrir Agenda y calendario', needsInput: false, icon: 'calendar_month' },
  { id: 'cmd-ir-pizarron', cmd: '/ir pizarron', category: 'Navegar', description: 'Abrir Pizarrón colaborativo', needsInput: false, icon: 'draw' },
  { id: 'cmd-resumen', cmd: '/resumen sprint', category: 'Consultar', description: 'Resumen ejecutivo del sprint con IA', needsInput: false, icon: 'summarize' },
  { id: 'cmd-criticas', cmd: '/criticas', category: 'Consultar', description: 'Analizar urgentes y bloqueos', needsInput: false, icon: 'priority_high' },
  { id: 'cmd-priorizar', cmd: '/priorizar', category: 'Acciones IA', description: 'Proponer priorización del sprint', needsInput: false, icon: 'bolt' },
];

const CATEGORIES_ORDER: CommandCategory[] = ['Crear', 'Navegar', 'Consultar', 'Acciones IA'];

function parseInlineArgs(text: string): ParsedChips {
  const priorityExplicit = text.match(/\bprioridad\s*:\s*(urgente|alta|media|normal)\b/i);
  const priorityNatural = text.match(/\b(urgente|alta|media|normal)\b/i);
  const dateMatch = text.match(/\b(hoy|mañana|manana|lunes|martes|miércoles|miercoles|jueves|viernes)\b/i);
  const tagMatches = Array.from(text.matchAll(/#([a-zA-ZáéíóúñÁÉÍÓÚÑ0-9_-]+)/g)).map((m) => m[1]);

  let priority: ParsedChips['priority'] | undefined;
  const pRaw = (priorityExplicit?.[1] || priorityNatural?.[1])?.toLowerCase();
  if (pRaw === 'urgente') priority = 'Urgente';
  else if (pRaw === 'alta') priority = 'Alta';
  else if (pRaw === 'media') priority = 'Media';
  else if (pRaw === 'normal') priority = 'Normal';

  let date: string | undefined;
  if (dateMatch) {
    const rawDate = dateMatch[1];
    date = rawDate.toLowerCase() === 'manana' ? 'Mañana' : rawDate.charAt(0).toUpperCase() + rawDate.slice(1);
  }

  return {
    priority,
    date,
    tags: Array.from(new Set(tagMatches)),
  };
}

const TypewriterParagraph: React.FC<{ text: string; animate?: boolean }> = ({ text, animate }) => {
  const [visibleLen, setVisibleLen] = useState(animate ? 0 : text.length);

  useEffect(() => {
    if (!animate) {
      setVisibleLen(text.length);
      return;
    }
    setVisibleLen(0);
    const step = Math.max(2, Math.ceil(text.length / 26));
    const timer = window.setInterval(() => {
      setVisibleLen((prev) => {
        const next = prev + step;
        if (next >= text.length) {
          window.clearInterval(timer);
          return text.length;
        }
        return next;
      });
    }, 18);
    return () => window.clearInterval(timer);
  }, [text, animate]);

  return <p className="whitespace-pre-wrap">{text.slice(0, visibleLen)}</p>;
};

export const FloatingAIChat: React.FC<FloatingAIChatProps> = ({
  kanbanTasks = [],
  calendarEvents = [],
  onAddTask,
  onAddEvent,
  onUpdateTask,
  onRestoreKanbanTasks,
  onRestoreCalendarEvents,
  onNavigateToScreen,
  onOpenSprintMetrics,
  isSidebarCollapsed = false,
}) => {
  const { showToast } = useToast();
  const [panelState, setPanelState] = useState<FloatingPanelState>('compact');
  const [inputText, setInputText] = useState('');
  const [contextScope, setContextScope] = useState<ContextScope>('Central');
  const [responseMode, setResponseMode] = useState<ResponseMode>('Equilibrado');
  const [showContextMenu, setShowContextMenu] = useState(false);
  const [showModeMenu, setShowModeMenu] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showSlashMenu, setShowSlashMenu] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [attachedContext, setAttachedContext] = useState<string | null>(null);
  const [dismissedChips, setDismissedChips] = useState<{ priority?: boolean; date?: boolean; tags: string[] }>({ tags: [] });

  const [isThinking, setIsThinking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      sender: 'ai',
      text: 'Asistente Gemini conectado al contexto real de tu sprint, tablero Kanban y Agenda. Pregunta lo que necesites o usa / para comandos rápidos.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      contextLabel: 'Central',
      modeLabel: 'Equilibrado',
    },
  ]);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const parsedChips = useMemo(() => {
    const raw = parseInlineArgs(inputText);
    return {
      priority: dismissedChips.priority ? undefined : raw.priority,
      date: dismissedChips.date ? undefined : raw.date,
      tags: raw.tags.filter((t) => !dismissedChips.tags.includes(t)),
    };
  }, [inputText, dismissedChips]);

  useEffect(() => {
    if (!inputText.trim()) {
      setDismissedChips({ tags: [] });
    }
  }, [inputText]);

  const filteredCommands = useMemo(() => {
    const trimmed = inputText.trim().toLowerCase();
    if (!trimmed.startsWith('/')) return SLASH_COMMANDS;
    const matched = SLASH_COMMANDS.filter(
      (item) =>
        item.cmd.toLowerCase().includes(trimmed) ||
        item.description.toLowerCase().includes(trimmed) ||
        item.category.toLowerCase().includes(trimmed)
    );
    return matched.length > 0 ? matched : SLASH_COMMANDS;
  }, [inputText]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [filteredCommands.length, showSlashMenu]);

  const closeAllMenus = () => {
    setShowContextMenu(false);
    setShowModeMenu(false);
    setShowAttachMenu(false);
    setShowSlashMenu(false);
  };

  useEffect(() => {
    if (panelState !== 'compact') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, panelState, isThinking]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);

      if (e.key === '/' && !isInputFocused && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        closeAllMenus();
        setInputText('/');
        setShowSlashMenu(true);
        setTimeout(() => inputRef.current?.focus(), 30);
        return;
      }

      if (e.key === 'Escape') {
        if (showSlashMenu || showContextMenu || showModeMenu || showAttachMenu) {
          closeAllMenus();
          return;
        }
        if (panelState === 'expanded') {
          setPanelState('open');
        } else if (panelState === 'open') {
          setPanelState('compact');
          inputRef.current?.blur();
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [panelState, showSlashMenu, showContextMenu, showModeMenu, showAttachMenu]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        closeAllMenus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectSlashCommand = (item: SlashCommandItem) => {
    setShowSlashMenu(false);
    if (item.needsInput) {
      setInputText(`${item.cmd} `);
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      handleSend(item.cmd);
    }
  };

  const executeConfirmedAction = (msgId: string, action: AIProposedAction) => {
    if (action.type === 'create_task' && onAddTask) {
      const prevTasks = [...kanbanTasks];
      onAddTask({
        code: `NEX-${Math.floor(520 + Math.random() * 400)}`,
        title: action.title || action.label,
        description: `Generada por Nexus AI (${contextScope})`,
        column: action.column || 'todo',
        priority: action.priority || 'Alta',
        tags: action.tags && action.tags.length > 0 ? action.tags : ['IA'],
        subtasks: { completed: 0, total: 2 },
        assignee: { name: 'Juan Martínez', avatarLetter: 'JM', avatarColor: '#3B82F6' },
        dueDate: action.dueDate || formatShortDueDate(1),
      });
      showToast({
        message: `Tarea "${action.title || action.label}" creada en Kanban`,
        variant: 'success',
        onUndo: () => onRestoreKanbanTasks?.(prevTasks),
      });
    } else if (action.type === 'move_task' && onUpdateTask) {
      const prevTasks = [...kanbanTasks];
      const target = kanbanTasks.find(
        (t) =>
          (action.taskCode && t.code.toLowerCase() === action.taskCode.toLowerCase()) ||
          (action.title && t.title.toLowerCase().includes(action.title.toLowerCase()))
      );
      if (target) {
        onUpdateTask({
          ...target,
          column: action.column || target.column,
          priority: action.priority || target.priority,
        });
        showToast({
          message: `${target.code} actualizado por Nexus AI`,
          variant: 'success',
          onUndo: () => onRestoreKanbanTasks?.(prevTasks),
        });
      } else {
        showToast({
          message: 'No se encontró la tarea indicada para actualizar.',
          variant: 'warning',
        });
      }
    } else if (action.type === 'create_event' && onAddEvent) {
      const prevEvents = [...calendarEvents];
      const targetDay = resolveDateISOToDay(action.dateISO) ?? getDate(getToday());
      const startTime = action.startTime || '16:00';
      const endTime = action.endTime || '16:45';
      onAddEvent({
        title: action.title || action.label,
        time: `${startTime} - ${endTime}`,
        startTime,
        endTime,
        day: targetDay,
        type: 'nexus_core',
        source: 'nexus_core',
        categoryLabel: 'Nexus AI',
      });
      showToast({
        message: `Evento "${action.title || action.label}" añadido a tu Agenda`,
        variant: 'success',
        onUndo: () => onRestoreCalendarEvents?.(prevEvents),
      });
    }

    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              proposedActions: m.proposedActions?.map((a) =>
                a.id === action.id ? { ...a, status: 'confirmed' } : a
              ),
            }
          : m
      )
    );
  };

  const dismissProposedAction = (msgId: string, actionId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              proposedActions: m.proposedActions?.map((a) =>
                a.id === actionId ? { ...a, status: 'dismissed' } : a
              ),
            }
          : m
      )
    );
  };

  const callGeminiChat = async (promptText: string, appendUserMsg: boolean) => {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (appendUserMsg) {
      const currentChips = parseInlineArgs(promptText);
      const activeChipsList: string[] = [];
      if (!dismissedChips.priority && currentChips.priority) activeChipsList.push(`prioridad:${currentChips.priority.toLowerCase()}`);
      if (!dismissedChips.date && currentChips.date) activeChipsList.push(currentChips.date);
      currentChips.tags
        .filter((t) => !dismissedChips.tags.includes(t))
        .forEach((t) => activeChipsList.push(`#${t}`));
      if (attachedContext) activeChipsList.push(`Adjunto: ${attachedContext}`);

      const userMsg: ChatMessage = {
        id: `msg-${Date.now()}`,
        sender: 'user',
        text: promptText,
        time: nowTime,
        chips: activeChipsList.length > 0 ? activeChipsList : undefined,
      };
      setMessages((prev) => [...prev, userMsg]);
    }

    setIsThinking(true);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: attachedContext ? `${promptText}\n[Contexto adjunto: ${attachedContext}]` : promptText,
          history: messages.slice(-6).map((m) => ({ sender: m.sender, text: m.text })),
          contextScope,
          responseMode,
          context: {
            todayISO: getTodayISO(),
            tasks: kanbanTasks,
            events: calendarEvents,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Error al consultar Nexus AI');
      }

      const actions: AIProposedAction[] = Array.isArray(data.actions)
        ? data.actions.map((a: any, idx: number) => ({
            ...a,
            id: `act-${Date.now()}-${idx}`,
            status: 'pending',
          }))
        : [];

      setMessages((prev) => [
        ...prev,
        {
          id: `msg-ai-${Date.now()}`,
          sender: 'ai',
          text: data.reply,
          bullets: Array.isArray(data.bullets) && data.bullets.length > 0 ? data.bullets : undefined,
          proposedActions: actions.length > 0 ? actions : undefined,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          contextLabel: contextScope,
          modeLabel: responseMode,
          actionBadge: actions.length > 0 ? 'Acción sugerida' : 'Nexus AI',
          animateTypewriter: true,
        },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-err-${Date.now()}`,
          sender: 'ai',
          text: err?.message || 'No se pudo obtener respuesta del asistente.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          actionBadge: 'Error de conexión',
          errorRetryPrompt: promptText,
        },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleSend = (forcedText?: string) => {
    const raw = (forcedText ?? inputText).trim();
    if (!raw || isThinking) return;

    setInputText('');
    setAttachedContext(null);
    setDismissedChips({ tags: [] });
    closeAllMenus();

    if (panelState === 'compact') {
      setPanelState('open');
    }

    const lower = raw.toLowerCase();
    if (lower === '/ir kanban' || lower === '/ir agenda' || lower === '/ir pizarron' || lower === '/ir pizarrón' || lower === '/ir sprint') {
      let label = 'Abriendo vista';
      if (lower === '/ir kanban') {
        label = 'Vista cambiada a Tablero Kanban';
        onNavigateToScreen?.('kanban');
      } else if (lower === '/ir agenda') {
        label = 'Vista cambiada a Agenda';
        onNavigateToScreen?.('agenda');
      } else if (lower.startsWith('/ir pizarr')) {
        label = 'Vista cambiada a Pizarrón';
        onNavigateToScreen?.('pizarron');
      } else {
        label = 'Enfocando Métricas del Sprint';
        onOpenSprintMetrics?.();
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-nav-${Date.now()}`,
          sender: 'ai',
          text: `${label}.`,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          actionBadge: 'Navegación',
        },
      ]);
      return;
    }

    callGeminiChat(raw, true);
  };

  const handleCopyMessage = (id: string, text: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const toggleMic = () => {
    if (isListening) {
      setIsListening(false);
      return;
    }
    setIsListening(true);
    setInputText('Crea una tarea urgente para revisar el sync hoy #backend');
    setTimeout(() => {
      setIsListening(false);
      inputRef.current?.focus();
    }, 600);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (showSlashMenu && filteredCommands.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev + 1) % filteredCommands.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length);
        return;
      }
      if (e.key === 'Enter') {
        const trimmed = inputText.trim();
        const exactCmd = filteredCommands.find((c) => c.cmd.toLowerCase() === trimmed.toLowerCase());
        if (!exactCmd || trimmed === '/') {
          e.preventDefault();
          handleSelectSlashCommand(filteredCommands[highlightedIndex]);
          return;
        }
      }
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  const hasAnyChip =
    Boolean(parsedChips.priority) ||
    Boolean(parsedChips.date) ||
    parsedChips.tags.length > 0 ||
    Boolean(attachedContext);

  const glassSurfaceClass =
    'bg-glass backdrop-blur-xl border border-outline-variant/40 shadow-2xl';

  const renderAutocompleteMenu = () => (
    <AnimatePresence>
      {showSlashMenu && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.14 }}
          className="absolute bottom-full left-0 right-0 mb-2.5 rounded-2xl bg-surface-container-high/95 backdrop-blur-xl border border-outline-variant/40 shadow-2xl p-2 z-50 max-h-72 overflow-y-auto"
        >
          <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-outline-variant/25 mb-1.5 text-[11px] text-on-surface-variant">
            <span className="font-semibold text-on-surface">Comandos rápidos</span>
            <span className="font-mono text-[11px] text-outline">↑ ↓ elegir · Enter · Esc</span>
          </div>

          <div className="space-y-2">
            {CATEGORIES_ORDER.map((category) => {
              const items = filteredCommands.filter((c) => c.category === category);
              if (items.length === 0) return null;

              return (
                <div key={category}>
                  <div className="px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-outline">
                    {category}
                  </div>
                  <div className="mt-0.5 space-y-0.5">
                    {items.map((item) => {
                      const flatIndex = filteredCommands.findIndex((f) => f.id === item.id);
                      const isActive = flatIndex === highlightedIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setHighlightedIndex(flatIndex)}
                          onClick={() => handleSelectSlashCommand(item)}
                          className={`w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-primary-container text-on-primary-container border border-primary/40'
                              : 'text-on-surface hover:bg-surface-container border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="material-symbols-outlined text-[16px] text-primary shrink-0">
                              {item.icon}
                            </span>
                            <span className="font-mono text-xs font-semibold whitespace-nowrap">
                              {item.cmd}
                            </span>
                            <span className="text-xs text-on-surface-variant truncate">{item.description}</span>
                          </div>
                          {item.hint && (
                            <span className="text-[11px] font-mono text-outline shrink-0 hidden sm:inline">
                              {item.hint}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  const renderCommandBar = (embeddedInPanel = false) => (
    <div className="relative w-full">
      {renderAutocompleteMenu()}

      <div
        className={`relative rounded-2xl transition-all ${
          embeddedInPanel
            ? 'bg-surface-container/70 border border-outline-variant/35 px-3.5 py-2.5 focus-within:border-primary'
            : `${glassSurfaceClass} px-4 py-2.5 focus-within:border-primary`
        }`}
      >
        {hasAnyChip && (
          <div className="flex flex-wrap items-center gap-1.5 pb-2 mb-1.5 border-b border-outline-variant/25">
            {parsedChips.priority && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-warning-container border border-warning/35 text-on-warning-container text-[11px] font-medium">
                <span>prioridad:{parsedChips.priority.toLowerCase()}</span>
                <button
                  type="button"
                  onClick={() => setDismissedChips((p) => ({ ...p, priority: true }))}
                  className="hover:opacity-75 leading-none cursor-pointer"
                  aria-label="Quitar prioridad"
                >
                  ×
                </button>
              </span>
            )}
            {parsedChips.date && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-info-container border border-info/35 text-on-info-container text-[11px] font-medium">
                <span>{parsedChips.date}</span>
                <button
                  type="button"
                  onClick={() => setDismissedChips((p) => ({ ...p, date: true }))}
                  className="hover:opacity-75 leading-none cursor-pointer"
                  aria-label="Quitar fecha"
                >
                  ×
                </button>
              </span>
            )}
            {parsedChips.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary-container border border-primary/35 text-on-primary-container text-[11px] font-medium"
              >
                <span>#{tag}</span>
                <button
                  type="button"
                  onClick={() => setDismissedChips((p) => ({ ...p, tags: [...p.tags, tag] }))}
                  className="hover:opacity-75 leading-none cursor-pointer"
                  aria-label={`Quitar etiqueta ${tag}`}
                >
                  ×
                </button>
              </span>
            ))}
            {attachedContext && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-success-container border border-success/35 text-on-success-container text-[11px] font-medium">
                <span className="material-symbols-outlined text-[12px]">attach_file</span>
                <span>{attachedContext}</span>
                <button
                  type="button"
                  onClick={() => setAttachedContext(null)}
                  className="hover:opacity-75 leading-none cursor-pointer"
                  aria-label="Quitar adjunto"
                >
                  ×
                </button>
              </span>
            )}
          </div>
        )}

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              const next = !showSlashMenu;
              closeAllMenus();
              setShowSlashMenu(next);
              if (!inputText.startsWith('/')) {
                setInputText('/');
              }
              inputRef.current?.focus();
            }}
            className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono text-xs font-bold transition-colors shrink-0 border cursor-pointer ${
              showSlashMenu
                ? 'bg-primary text-on-primary border-primary'
                : 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest border-outline-variant/35'
            }`}
            title="Comandos (/)"
            aria-label="Comandos rápidos"
          >
            /
          </button>

          <input
            ref={inputRef}
            type="text"
            aria-label="Prompt para Nexus AI"
            value={inputText}
            onChange={(e) => {
              const val = e.target.value;
              setInputText(val);
              if (val.startsWith('/')) {
                setShowSlashMenu(true);
              } else if (showSlashMenu) {
                setShowSlashMenu(false);
              }
            }}
            onFocus={() => {
              if (panelState === 'compact' && messages.length > 1) {
                setPanelState('open');
              }
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Pregunta a Nexus AI o escribe / para comandos..."
            className="w-full bg-transparent text-on-surface placeholder:text-outline text-[13.5px] outline-none border-none py-1 focus:ring-0"
          />

          {panelState === 'compact' && (
            <button
              type="button"
              onClick={() => setPanelState('open')}
              className="px-2.5 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-on-surface border border-outline-variant/35 text-[11px] font-medium flex items-center gap-1 transition-colors shrink-0 whitespace-nowrap cursor-pointer"
              title="Abrir panel de respuestas"
            >
              <span className="material-symbols-outlined text-[15px]">keyboard_arrow_up</span>
              <span className="hidden sm:inline">Abrir</span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 mt-1.5 border-t border-outline-variant/25 select-none">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !showContextMenu;
                  closeAllMenus();
                  setShowContextMenu(next);
                }}
                className="h-7 px-2.5 rounded-lg bg-surface-container-high/80 hover:bg-surface-container-highest border border-outline-variant/35 text-on-surface text-[11px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Contexto del asistente"
              >
                <span className="material-symbols-outlined text-[14px] text-primary">layers</span>
                <span>{contextScope}</span>
                <span className="material-symbols-outlined text-[14px] text-outline">expand_more</span>
              </button>

              {showContextMenu && (
                <div className="absolute bottom-full left-0 mb-2 w-44 rounded-xl bg-surface-container-high border border-outline-variant/40 shadow-2xl p-1 z-50 text-xs">
                  {(['Central', 'Sprint', 'Kanban', 'Agenda', 'Pizarrón'] as const).map((ctx) => (
                    <button
                      key={ctx}
                      type="button"
                      onClick={() => {
                        setContextScope(ctx);
                        setShowContextMenu(false);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg text-left flex items-center justify-between transition-colors cursor-pointer ${
                        contextScope === ctx ? 'bg-primary-container text-on-primary-container font-semibold' : 'text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      <span>{ctx}</span>
                      {contextScope === ctx && <span className="material-symbols-outlined text-[14px] text-primary">check</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !showModeMenu;
                  closeAllMenus();
                  setShowModeMenu(next);
                }}
                className="h-7 px-2.5 rounded-lg bg-surface-container-high/80 hover:bg-surface-container-highest border border-outline-variant/35 text-on-surface text-[11px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Modo de respuesta"
              >
                <span className="material-symbols-outlined text-[14px] text-success">tune</span>
                <span>{responseMode}</span>
                <span className="material-symbols-outlined text-[14px] text-outline">expand_more</span>
              </button>

              {showModeMenu && (
                <div className="absolute bottom-full left-0 mb-2 w-40 rounded-xl bg-surface-container-high border border-outline-variant/40 shadow-2xl p-1 z-50 text-xs">
                  {(['Equilibrado', 'Ejecutivo', 'Técnico', 'Creativo'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setResponseMode(m);
                        setShowModeMenu(false);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg text-left flex items-center justify-between transition-colors cursor-pointer ${
                        responseMode === m ? 'bg-primary-container text-on-primary-container font-semibold' : 'text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      <span>{m}</span>
                      {responseMode === m && <span className="material-symbols-outlined text-[14px] text-primary">check</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !showAttachMenu;
                  closeAllMenus();
                  setShowAttachMenu(next);
                }}
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors border cursor-pointer ${
                  attachedContext
                    ? 'bg-success-container text-on-success-container border-success/40'
                    : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface border-outline-variant/35'
                }`}
                title="Adjuntar contexto"
                aria-label="Adjuntar contexto"
              >
                <span className="material-symbols-outlined text-[16px]">attach_file</span>
              </button>

              {showAttachMenu && (
                <div className="absolute bottom-full right-0 mb-2 w-60 rounded-xl bg-surface-container-high border border-outline-variant/40 shadow-2xl p-1.5 z-50 text-xs">
                  <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-outline">
                    Adjuntar al mensaje
                  </div>
                  {['Métricas Sprint', 'Agenda del día', ...kanbanTasks.slice(0, 3).map((t) => `${t.code}: ${t.title}`)].map(
                    (refItem) => (
                      <button
                        key={refItem}
                        type="button"
                        onClick={() => {
                          setAttachedContext(refItem);
                          setShowAttachMenu(false);
                          inputRef.current?.focus();
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg text-left text-on-surface hover:bg-surface-container truncate transition-colors cursor-pointer"
                      >
                        {refItem}
                      </button>
                    )
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleMic}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors border cursor-pointer ${
                isListening
                  ? 'bg-danger-container text-on-danger-container border-danger/40'
                  : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface border-outline-variant/35'
              }`}
              title={isListening ? 'Escuchando...' : 'Dictar por voz'}
              aria-label="Dictar por voz"
            >
              <span className="material-symbols-outlined text-[16px]">
                {isListening ? 'graphic_eq' : 'mic'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSend()}
              disabled={!inputText.trim() || isThinking}
              className={`h-7 px-3 rounded-lg flex items-center justify-center gap-1 text-xs font-semibold transition-all cursor-pointer ${
                inputText.trim() && !isThinking
                  ? 'bg-primary text-on-primary hover:opacity-95 shadow-sm active:scale-95'
                  : 'bg-surface-container-high text-outline cursor-not-allowed'
              }`}
              title="Enviar (Enter)"
              aria-label="Enviar mensaje"
            >
              <span className="material-symbols-outlined text-[16px]">arrow_upward</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <AnimatePresence>
        {panelState === 'expanded' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setPanelState('open')}
            className="fixed inset-0 bg-surface-container-lowest/60 backdrop-blur-[2px] z-40"
          />
        )}
      </AnimatePresence>

      <div
        className={`fixed bottom-3 sm:bottom-4 inset-x-2.5 sm:inset-x-4 ${
          isSidebarCollapsed ? 'lg:left-20' : 'lg:left-[17rem]'
        } lg:right-4 z-40 flex justify-center pointer-events-none transition-[left] duration-200`}
      >
        <div
          ref={containerRef}
          className={`pointer-events-auto flex flex-col items-center transition-all duration-200 ${
            panelState === 'expanded'
              ? 'w-full max-w-[960px]'
              : panelState === 'open'
                ? 'w-full max-w-[740px]'
                : 'w-full max-w-[700px]'
          }`}
        >
          {panelState === 'compact' ? (
            renderCommandBar(false)
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.985 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className={`w-full rounded-2xl ${glassSurfaceClass} flex flex-col overflow-hidden ${
                panelState === 'expanded'
                  ? 'h-[min(78vh,680px)]'
                  : 'max-h-[min(66vh,520px)]'
              }`}
            >
              {/* Panel Header */}
              <div className="px-4 py-2.5 border-b border-outline-variant/25 bg-surface-container/60 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-primary-container border border-primary/30 flex items-center justify-center text-on-primary-container shrink-0">
                    <span className="material-symbols-outlined text-[16px]">auto_awesome</span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-on-surface truncate">Nexus Asistente IA</div>
                    <div className="text-[11px] text-outline truncate">
                      {contextScope} · {responseMode}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPanelState(panelState === 'expanded' ? 'open' : 'expanded')}
                    className="px-2.5 py-1 rounded-lg bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/35 text-on-surface text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      {panelState === 'expanded' ? 'close_fullscreen' : 'open_in_full'}
                    </span>
                    <span className="hidden sm:inline">{panelState === 'expanded' ? 'Reducir' : 'Expandir'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMessages([messages[0]])}
                    className="px-2 py-1 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high text-[11px] font-medium transition-colors cursor-pointer"
                  >
                    Limpiar
                  </button>

                  <button
                    type="button"
                    onClick={() => setPanelState('compact')}
                    className="w-7 h-7 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high flex items-center justify-center transition-colors cursor-pointer"
                    title="Minimizar (Esc)"
                    aria-label="Minimizar asistente"
                  >
                    <span className="material-symbols-outlined text-[18px]">keyboard_arrow_down</span>
                  </button>
                </div>
              </div>

              {/* Scrollable Messages */}
              <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3 min-h-[160px]">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
                        m.sender === 'user'
                          ? 'bg-primary text-on-primary rounded-br-sm'
                          : m.errorRetryPrompt
                            ? 'bg-danger-container/50 border border-danger/40 text-on-surface rounded-bl-sm'
                            : 'bg-surface-container border border-outline-variant/30 text-on-surface rounded-bl-sm'
                      }`}
                    >
                      {m.actionBadge && (
                        <div className={`text-[11px] font-mono uppercase tracking-wider mb-1 font-semibold ${
                          m.errorRetryPrompt ? 'text-danger' : 'text-primary'
                        }`}>
                          {m.actionBadge}
                        </div>
                      )}

                      <TypewriterParagraph text={m.text} animate={m.animateTypewriter} />

                      {m.errorRetryPrompt && (
                        <div className="mt-2.5 pt-2 border-t border-danger/25 flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => callGeminiChat(m.errorRetryPrompt!, false)}
                            className="px-3 py-1.5 rounded-lg bg-danger text-on-danger text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]">refresh</span>
                            <span>Reintentar</span>
                          </button>
                        </div>
                      )}

                      {m.chips && m.chips.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {m.chips.map((c) => (
                            <span
                              key={c}
                              className="px-1.5 py-0.5 rounded bg-on-primary/15 text-[11px] font-mono"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      )}

                      {m.bullets && m.bullets.length > 0 && (
                        <ul className="mt-2 pt-2 border-t border-outline-variant/25 space-y-1 text-xs text-on-surface-variant">
                          {m.bullets.map((b, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="text-primary">•</span>
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {m.proposedActions && m.proposedActions.length > 0 && (
                        <div className="mt-2.5 pt-2 border-t border-outline-variant/25 space-y-2">
                          {m.proposedActions.map((act) => (
                            <div
                              key={act.id}
                              className="p-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 flex flex-col gap-2"
                            >
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-semibold text-on-surface">
                                  {act.label}
                                </span>
                                <span className="text-[11px] font-mono text-primary uppercase">
                                  {act.type === 'create_task'
                                    ? 'Crear tarea'
                                    : act.type === 'move_task'
                                      ? 'Actualizar tarea'
                                      : act.type === 'create_event'
                                        ? 'Agendar evento'
                                        : 'Resumen'}
                                </span>
                              </div>
                              {(act.title || act.priority || act.dateISO) && (
                                <p className="text-[11px] text-on-surface-variant">
                                  {[act.taskCode, act.title, act.priority ? `Prioridad ${act.priority}` : null, act.dateISO]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </p>
                              )}
                              {act.status === 'pending' && act.type !== 'summarize' ? (
                                <div className="flex items-center gap-2 pt-0.5">
                                  <button
                                    type="button"
                                    onClick={() => executeConfirmedAction(m.id, act)}
                                    className="px-3 py-1 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:opacity-90 cursor-pointer"
                                  >
                                    Confirmar acción
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => dismissProposedAction(m.id, act.id)}
                                    className="px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface text-xs font-medium cursor-pointer"
                                  >
                                    Descartar
                                  </button>
                                </div>
                              ) : act.status === 'confirmed' ? (
                                <span className="text-[11px] font-semibold text-success flex items-center gap-1">
                                  <span className="material-symbols-outlined text-[14px]">check_circle</span>
                                  Aplicada al espacio de trabajo
                                </span>
                              ) : act.status === 'dismissed' ? (
                                <span className="text-[11px] text-outline">Acción descartada</span>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-3 mt-1.5 text-[11px] opacity-75 font-mono tabular-nums">
                        <span>
                          {m.time}
                          {m.modeLabel ? ` · ${m.modeLabel}` : ''}
                        </span>
                        {m.sender === 'ai' && !m.errorRetryPrompt && (
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(m.id, m.text)}
                            className="hover:opacity-100 transition-opacity flex items-center gap-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[13px]">
                              {copiedId === m.id ? 'check' : 'content_copy'}
                            </span>
                            <span>{copiedId === m.id ? 'Copiado' : 'Copiar'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {isThinking && <MessageSkeleton />}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Suggestions */}
              <div className="px-3.5 py-2 border-t border-outline-variant/25 bg-surface-container/40 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                {['/resumen sprint', '/criticas', '/priorizar', '¿Qué tareas bloquean el sprint?'].map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => handleSend(cmd)}
                    className="px-2.5 py-1 rounded-lg bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/35 text-on-surface font-mono text-[11px] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    {cmd}
                  </button>
                ))}
              </div>

              {/* Embedded Command Bar */}
              <div className="p-2.5 border-t border-outline-variant/25 bg-surface-container/40 shrink-0">
                {renderCommandBar(true)}
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </>
  );
};
