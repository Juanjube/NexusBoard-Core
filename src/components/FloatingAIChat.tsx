import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { KanbanTask, CalendarEvent, ScreenId } from '../types';
import { TaskWSConnectionState } from '../services/taskWebSocketService';

export type ChatViewState = 'compact' | 'docked' | 'expanded';
type FloatingPanelState = 'compact' | 'open' | 'expanded';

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

interface ActionUndoRecord {
  id: string;
  summary: string;
  type: 'kanban' | 'calendar' | 'note' | 'navigation';
  prevTasks?: KanbanTask[];
  prevEvents?: CalendarEvent[];
  undone?: boolean;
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
  actionableTasks?: { title: string; col: string; estimate: string }[];
  undoId?: string;
  actionBadge?: string;
}

type ContextScope = 'Central' | 'Sprint' | 'Kanban' | 'Agenda' | 'Pizarrón';
type ResponseMode = 'Equilibrado' | 'Ejecutivo' | 'Técnico' | 'Creativo';

const SLASH_COMMANDS: SlashCommandItem[] = [
  // Crear
  { id: 'cmd-tarea', cmd: '/tarea', category: 'Crear', description: 'Crear tarea en Kanban', hint: 'título prioridad:alta hoy #tag', needsInput: true, icon: 'add_task' },
  { id: 'cmd-evento', cmd: '/evento', category: 'Crear', description: 'Agendar evento en Agenda', hint: 'título hoy|mañana', needsInput: true, icon: 'event' },
  { id: 'cmd-nota', cmd: '/nota', category: 'Crear', description: 'Guardar nota rápida', hint: 'contenido', needsInput: true, icon: 'sticky_note_2' },
  { id: 'cmd-nodo', cmd: '/nodo', category: 'Crear', description: 'Añadir nodo en Pizarrón', hint: 'concepto', needsInput: true, icon: 'hub' },
  // Navegar
  { id: 'cmd-ir-kanban', cmd: '/ir kanban', category: 'Navegar', description: 'Abrir tablero Kanban', needsInput: false, icon: 'view_kanban' },
  { id: 'cmd-ir-sprint', cmd: '/ir sprint', category: 'Navegar', description: 'Ver métricas del Sprint', needsInput: false, icon: 'monitoring' },
  { id: 'cmd-ir-agenda', cmd: '/ir agenda', category: 'Navegar', description: 'Abrir Agenda y calendario', needsInput: false, icon: 'calendar_month' },
  { id: 'cmd-ir-pizarron', cmd: '/ir pizarron', category: 'Navegar', description: 'Abrir Pizarrón colaborativo', needsInput: false, icon: 'draw' },
  // Consultar
  { id: 'cmd-resumen', cmd: '/resumen sprint', category: 'Consultar', description: 'Resumen ejecutivo del sprint', needsInput: false, icon: 'summarize' },
  { id: 'cmd-criticas', cmd: '/criticas', category: 'Consultar', description: 'Tareas urgentes y bloqueos', needsInput: false, icon: 'priority_high' },
  { id: 'cmd-sistema', cmd: '/estado-sistema', category: 'Consultar', description: 'Telemetría CRDT, WS y salud IA', needsInput: false, icon: 'sensors' },
  // Acciones IA
  { id: 'cmd-priorizar', cmd: '/priorizar', category: 'Acciones IA', description: 'Elevar prioridad de tareas activas', needsInput: false, icon: 'bolt' },
  { id: 'cmd-dividir', cmd: '/dividir-tarea', category: 'Acciones IA', description: 'Desglosar tarea en subtareas', hint: 'código o título', needsInput: false, icon: 'account_tree' },
];

const CATEGORIES_ORDER: CommandCategory[] = ['Crear', 'Navegar', 'Consultar', 'Acciones IA'];

function parseInlineArgs(text: string): ParsedChips {
  const priorityExplicit = text.match(/\bprioridad\s*:\s*(urgente|alta|media|normal)\b/i);
  const priorityNatural = text.match(/\b(urgente|alta|media|normal)\b/i);
  const dateMatch = text.match(/\b(hoy|mañana|manana|lunes|martes|miércoles|miercoles|jueves|viernes|\d{1,2}\s*(?:oct|nov|dic))\b/i);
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

export const FloatingAIChat: React.FC<FloatingAIChatProps> = ({
  kanbanTasks = [],
  calendarEvents = [],
  wsStatus = 'OPEN',
  connectedPeersCount = 1,
  onAddTask,
  onAddEvent,
  onUpdateTask,
  onRestoreKanbanTasks,
  onRestoreCalendarEvents,
  onApplyTasksToKanban,
  onNavigateToScreen,
  onOpenSprintMetrics,
  isSidebarCollapsed = false,
}) => {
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
  const [appliedMessageIds, setAppliedMessageIds] = useState<Record<string, boolean>>({});
  const [undoRecords, setUndoRecords] = useState<Record<string, ActionUndoRecord>>({});
  const [activeToastUndoId, setActiveToastUndoId] = useState<string | null>(null);
  const [workspaceNotes, setWorkspaceNotes] = useState<string[]>([]);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      sender: 'ai',
      text: 'Asistente sincronizado con el sprint, tareas, agenda y telemetría CRDT. Escribe en lenguaje natural o usa / para ejecutar comandos rápidos.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      contextLabel: 'Central',
      modeLabel: 'Equilibrado',
    },
  ]);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);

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

  const triggerUndoToast = (undoId: string) => {
    setActiveToastUndoId(undoId);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setActiveToastUndoId(null);
    }, 6500);
  };

  useEffect(() => {
    if (panelState !== 'compact') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, panelState, isThinking]);

  // Global keyboard shortcuts: Cmd/Ctrl+K or '/' when no other input is focused, Esc to minimize
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        closeAllMenus();
        if (panelState === 'compact') {
          setPanelState('open');
        }
        setTimeout(() => inputRef.current?.focus(), 30);
        return;
      }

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

  const handleUndoAction = (undoId: string) => {
    const rec = undoRecords[undoId];
    if (!rec || rec.undone) return;

    if (rec.type === 'kanban' && rec.prevTasks && onRestoreKanbanTasks) {
      onRestoreKanbanTasks(rec.prevTasks);
    } else if (rec.type === 'calendar' && rec.prevEvents && onRestoreCalendarEvents) {
      onRestoreCalendarEvents(rec.prevEvents);
    } else if (rec.type === 'note') {
      setWorkspaceNotes((prev) => prev.slice(0, -1));
    } else if (rec.type === 'navigation') {
      onNavigateToScreen?.('dashboard');
    }

    setUndoRecords((prev) => ({
      ...prev,
      [undoId]: { ...rec, undone: true },
    }));
    if (activeToastUndoId === undoId) {
      setActiveToastUndoId(null);
    }
  };

  const handleSend = (forcedText?: string) => {
    const raw = (forcedText ?? inputText).trim();
    if (!raw) return;

    const currentChips = parseInlineArgs(raw);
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
      text: raw,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      chips: activeChipsList.length > 0 ? activeChipsList : undefined,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setAttachedContext(null);
    setDismissedChips({ tags: [] });
    closeAllMenus();

    if (panelState === 'compact') {
      setPanelState('open');
    }

    const lower = raw.toLowerCase();

    // Navigation commands with Undo toast
    if (lower === '/ir kanban' || lower === '/ir agenda' || lower === '/ir pizarron' || lower === '/ir pizarrón' || lower === '/ir sprint') {
      const undoId = `undo-${Date.now()}`;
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

      setUndoRecords((prev) => ({
        ...prev,
        [undoId]: { id: undoId, summary: label, type: 'navigation' },
      }));
      triggerUndoToast(undoId);

      setMessages((prev) => [
        ...prev,
        {
          id: `msg-ai-${Date.now()}`,
          sender: 'ai',
          text: `${label}.`,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          contextLabel: contextScope,
          modeLabel: responseMode,
          actionBadge: 'Navegación',
          undoId,
        },
      ]);
      return;
    }

    setIsThinking(true);

    setTimeout(() => {
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      let reply = '';
      let bullets: string[] | undefined;
      let actionableTasks: { title: string; col: string; estimate: string }[] | undefined;
      let undoId: string | undefined;
      let actionBadge: string | undefined;

      const resolvedPriority = (!dismissedChips.priority && currentChips.priority) || 'Alta';
      const resolvedDate = (!dismissedChips.date && currentChips.date) || 'Hoy';
      const resolvedTags = currentChips.tags.filter((t) => !dismissedChips.tags.includes(t));

      // 1. /tarea or natural task creation
      if (
        lower.startsWith('/tarea') ||
        (/\b(crea|crear|agrega|agregar|añade|añadir)\b/i.test(raw) && /\b(tarea|task)\b/i.test(raw))
      ) {
        const cleanTitle = raw
          .replace(/^\/tarea\s*/i, '')
          .replace(/^(crea|crear|agrega|agregar|añade|añadir)\s+(una\s+)?(tarea\s*)?(urgente|alta|media|normal)?\s*(para\s+)?/i, '')
          .replace(/\bprioridad\s*:\s*(urgente|alta|media|normal)\b/gi, '')
          .replace(/#[a-zA-ZáéíóúñÁÉÍÓÚÑ0-9_-]+/g, '')
          .replace(/\b(urgente|alta|media|normal|hoy|mañana|manana)\b/gi, '')
          .trim() || 'Revisar sincronización del sprint';

        const formattedTitle = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);
        const snapshot = [...kanbanTasks];

        if (onAddTask) {
          onAddTask({
            code: `NEX-${Math.floor(510 + Math.random() * 400)}`,
            title: formattedTitle,
            description: `Creada desde barra de comandos (${contextScope})`,
            column: 'todo',
            priority: resolvedPriority,
            tags: resolvedTags.length > 0 ? resolvedTags : ['Sprint'],
            subtasks: { completed: 0, total: 2 },
            assignee: { name: 'Juan Martínez', avatarLetter: 'J', avatarColor: '#3B82F6' },
            dueDate: resolvedDate,
          });

          undoId = `undo-${Date.now()}`;
          setUndoRecords((prev) => ({
            ...prev,
            [undoId!]: {
              id: undoId!,
              summary: `Tarea "${formattedTitle}" creada`,
              type: 'kanban',
              prevTasks: snapshot,
            },
          }));
          triggerUndoToast(undoId);
        }

        actionBadge = 'Tarea creada';
        reply = `Se agregó la tarea "${formattedTitle}" en Por Hacer.`;
        bullets = [
          `Prioridad: ${resolvedPriority} · Fecha: ${resolvedDate}`,
          `Etiquetas: ${(resolvedTags.length > 0 ? resolvedTags : ['Sprint']).join(', ')}`,
        ];
      }
      // 2. /evento or natural scheduling
      else if (lower.startsWith('/evento') || (/\b(agenda|agendar|programa|programar|reunión)\b/i.test(raw) && !lower.startsWith('/'))) {
        const cleanTitle = raw
          .replace(/^\/evento\s*/i, '')
          .replace(/^(agenda|agendar|programa|programar)\s+(un\s+|una\s+)?(evento|reunión|sesión)?\s*(para\s+)?/i, '')
          .replace(/\b(hoy|mañana|manana)\b/gi, '')
          .trim() || 'Sesión de sincronización';

        const formattedTitle = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);
        const snapshot = [...calendarEvents];

        if (onAddEvent) {
          onAddEvent({
            title: formattedTitle,
            time: '16:00 - 16:45',
            startTime: '04:00 PM',
            endTime: '04:45 PM',
            day: resolvedDate.toLowerCase().includes('mañana') ? 25 : 24,
            type: 'nexus_core',
            categoryLabel: 'Comando IA',
          });

          undoId = `undo-${Date.now()}`;
          setUndoRecords((prev) => ({
            ...prev,
            [undoId!]: {
              id: undoId!,
              summary: `Evento "${formattedTitle}" agendado`,
              type: 'calendar',
              prevEvents: snapshot,
            },
          }));
          triggerUndoToast(undoId);
        }

        actionBadge = 'Evento agendado';
        reply = `Evento programado en Google Calendar / Agenda: "${formattedTitle}" (${resolvedDate}, 16:00).`;
      }
      // 3. /nota or /nodo
      else if (lower.startsWith('/nota') || lower.startsWith('/nodo')) {
        const isNode = lower.startsWith('/nodo');
        const content = raw.replace(/^\/(nota|nodo)\s*/i, '').trim() || (isNode ? 'Nodo de arquitectura CRDT' : 'Nota operativa del sprint');
        setWorkspaceNotes((prev) => [...prev, content]);
        undoId = `undo-${Date.now()}`;
        setUndoRecords((prev) => ({
          ...prev,
          [undoId!]: {
            id: undoId!,
            summary: isNode ? `Nodo "${content}" añadido` : `Nota "${content}" guardada`,
            type: 'note',
          },
        }));
        triggerUndoToast(undoId);
        actionBadge = isNode ? 'Nodo Pizarrón' : 'Nota guardada';
        reply = isNode
          ? `Nodo "${content}" añadido al lienzo de Pizarrón.`
          : `Nota rápida guardada en ${contextScope}: "${content}".`;
      }
      // 4. /resumen sprint
      else if (lower.startsWith('/resumen') || lower.includes('resumen')) {
        const total = kanbanTasks.length;
        const todo = kanbanTasks.filter((t) => t.column === 'todo').length;
        const inProg = kanbanTasks.filter((t) => t.column === 'in_progress').length;
        const review = kanbanTasks.filter((t) => t.column === 'review').length;
        const done = kanbanTasks.filter((t) => t.column === 'done').length;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;

        actionBadge = 'Resumen Sprint';
        reply = `Sprint activo al ${pct}% de cumplimiento (${total} tareas totales):`;
        bullets = [
          `Por Hacer: ${todo} · En Proceso: ${inProg} · Revisión: ${review} · Hecho: ${done}`,
          `Agenda: ${calendarEvents.length} eventos sincronizados con Google Calendar`,
          `Telemetría: Sync CRDT 12ms · WebSocket ${wsStatus} (${connectedPeersCount} clientes)`,
        ];
      }
      // 5. /criticas
      else if (lower.startsWith('/criticas') || lower.includes('crítica') || lower.includes('bloqueo')) {
        const urgent = kanbanTasks.filter(
          (t) => t.column !== 'done' && (t.priority === 'Urgente' || t.priority === 'Alta' || t.dueDate === 'Hoy' || t.dueDate === 'Mañana')
        );
        actionBadge = 'Tareas críticas';
        reply =
          urgent.length > 0
            ? `Hay ${urgent.length} tarea(s) de alta prioridad o vencimiento próximo:`
            : 'No hay bloqueos críticos pendientes.';
        bullets = urgent.slice(0, 4).map((t) => `${t.code} · ${t.title} (${t.priority}, ${t.dueDate || 'Sin fecha'})`);
      }
      // 6. /estado-sistema
      else if (lower.startsWith('/estado-sistema') || lower.includes('telemetr') || lower.includes('crdt') || lower.includes('salud')) {
        actionBadge = 'Estado del sistema';
        reply = 'Telemetría en vivo del espacio de trabajo:';
        bullets = [
          `WebSocket de Tareas: ${wsStatus} · ${connectedPeersCount} sesión(es) conectada(s)`,
          'Pizarrón / CRDT: 142 nodos vivos · latencia 12ms',
          'Salud Arquitectura IA: 99.8% operativa · 0 fallas',
        ];
      }
      // 7. /priorizar
      else if (lower.startsWith('/priorizar') || lower.includes('priorizar')) {
        const snapshot = [...kanbanTasks];
        const targets = kanbanTasks.filter((t) => t.column === 'in_progress' && t.priority !== 'Urgente');
        if (onUpdateTask && targets.length > 0) {
          targets.forEach((t) => onUpdateTask({ ...t, priority: 'Urgente' }));
          undoId = `undo-${Date.now()}`;
          setUndoRecords((prev) => ({
            ...prev,
            [undoId!]: {
              id: undoId!,
              summary: `${targets.length} tarea(s) elevadas a Urgente`,
              type: 'kanban',
              prevTasks: snapshot,
            },
          }));
          triggerUndoToast(undoId);
          actionBadge = 'Priorizado';
          reply = `Se elevaron ${targets.length} tarea(s) en proceso a prioridad Urgente.`;
        } else {
          reply = 'Las tareas en proceso ya tienen prioridad Urgente asignada.';
        }
      }
      // 8. /dividir-tarea
      else if (lower.startsWith('/dividir-tarea') || lower.includes('dividir')) {
        const snapshot = [...kanbanTasks];
        const query = raw.replace(/^\/dividir-tarea\s*/i, '').trim().toLowerCase();
        const candidate = kanbanTasks.find(
          (t) => t.column !== 'done' && (query ? t.code.toLowerCase().includes(query) || t.title.toLowerCase().includes(query) : true)
        );
        if (candidate && onUpdateTask) {
          onUpdateTask({
            ...candidate,
            subtasks: {
              completed: candidate.subtasks.completed,
              total: candidate.subtasks.total + 3,
            },
          });
          undoId = `undo-${Date.now()}`;
          setUndoRecords((prev) => ({
            ...prev,
            [undoId!]: {
              id: undoId!,
              summary: `${candidate.code} desglosada (+3 subtareas)`,
              type: 'kanban',
              prevTasks: snapshot,
            },
          }));
          triggerUndoToast(undoId);
          actionBadge = 'Tarea desglosada';
          reply = `Se añadieron 3 subtareas técnicas a ${candidate.code} (${candidate.title}).`;
        } else {
          reply = 'No se encontró una tarea abierta para dividir.';
        }
      }
      // 9. Natural language
      else if (lower.includes('kanban') || lower.includes('sprint') || lower.includes('arquitectura')) {
        reply = `Propuesta generada en contexto ${contextScope} (modo ${responseMode}):`;
        actionableTasks = [
          { title: 'Optimizar sincronización CRDT en nodos activos', col: 'Por Hacer', estimate: '3h' },
          { title: 'Validar métricas de latencia en WebSockets', col: 'En Proceso', estimate: '2h' },
          { title: 'Revisar entrega de hitos en Agenda', col: 'En Review', estimate: '1h' },
        ];
      } else {
        reply = `[${contextScope} · ${responseMode}] Sobre "${raw}": actualmente hay ${kanbanTasks.filter((t) => t.column !== 'done').length} tareas abiertas, ${calendarEvents.length} eventos en Google Calendar y sincronización CRDT/WebSocket en estado ${wsStatus}.`;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `msg-ai-${Date.now()}`,
          sender: 'ai',
          text: reply,
          time: nowTime,
          contextLabel: contextScope,
          modeLabel: responseMode,
          bullets,
          actionableTasks,
          undoId,
          actionBadge,
        },
      ]);
      setIsThinking(false);
    }, 320);
  };

  const handleApplySuggestedTasks = (msgId: string, tasks: { title: string; col: string; estimate: string }[]) => {
    if (onApplyTasksToKanban) {
      const formatted: Partial<KanbanTask>[] = tasks.map((t, idx) => ({
        code: `NEX-${420 + idx}`,
        title: t.title,
        column: (t.col === 'Por Hacer' ? 'todo' : t.col === 'En Proceso' ? 'in_progress' : 'review') as KanbanTask['column'],
        priority: 'Alta' as const,
        tags: ['IA Copilot'],
        timeEstimate: t.estimate,
        subtasks: { completed: 0, total: 3 },
      }));
      onApplyTasksToKanban(formatted);
    }
    setAppliedMessageIds((prev) => ({ ...prev, [msgId]: true }));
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
    }, 750);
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
    'bg-[rgba(15,20,28,0.75)] backdrop-blur-[18px] backdrop-saturate-[140%] border border-white/10 shadow-2xl';

  const activeToastUndo = activeToastUndoId ? undoRecords[activeToastUndoId] : undefined;

  const renderAutocompleteMenu = () => (
    <AnimatePresence>
      {showSlashMenu && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.14 }}
          className="absolute bottom-full left-0 right-0 mb-2.5 rounded-2xl bg-[rgba(15,20,28,0.92)] backdrop-blur-[20px] backdrop-saturate-[150%] border border-white/15 shadow-2xl p-2 z-50 max-h-72 overflow-y-auto"
        >
          <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-white/10 mb-1.5 text-[11px] text-slate-300">
            <span className="font-semibold text-white">Comandos rápidos</span>
            <span className="font-mono text-[10px] text-slate-400">↑ ↓ elegir · Enter · Esc</span>
          </div>

          <div className="space-y-2">
            {CATEGORIES_ORDER.map((category) => {
              const items = filteredCommands.filter((c) => c.category === category);
              if (items.length === 0) return null;

              return (
                <div key={category}>
                  <div className="px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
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
                          className={`w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-3 transition-colors ${
                            isActive
                              ? 'bg-indigo-500/25 text-white border border-indigo-400/40'
                              : 'text-slate-200 hover:bg-white/[0.06] border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="material-symbols-outlined text-[16px] text-indigo-300 shrink-0">
                              {item.icon}
                            </span>
                            <span className="font-mono text-[12px] font-semibold text-white whitespace-nowrap">
                              {item.cmd}
                            </span>
                            <span className="text-[12px] text-slate-300 truncate">{item.description}</span>
                          </div>
                          {item.hint && (
                            <span className="text-[10px] font-mono text-slate-400 shrink-0 hidden sm:inline">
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
            ? 'bg-white/[0.04] border border-white/10 px-3.5 py-2.5 focus-within:border-white/25'
            : `${glassSurfaceClass} px-4 py-2.5 focus-within:border-white/25`
        }`}
      >
        {/* Visual Inline Chips */}
        {hasAnyChip && (
          <div className="flex flex-wrap items-center gap-1.5 pb-2 mb-1.5 border-b border-white/10">
            {parsedChips.priority && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/35 text-amber-200 text-[11px] font-medium">
                <span>prioridad:{parsedChips.priority.toLowerCase()}</span>
                <button
                  type="button"
                  onClick={() => setDismissedChips((p) => ({ ...p, priority: true }))}
                  className="hover:text-white leading-none"
                  aria-label="Quitar prioridad"
                >
                  ×
                </button>
              </span>
            )}
            {parsedChips.date && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/35 text-sky-200 text-[11px] font-medium">
                <span>{parsedChips.date}</span>
                <button
                  type="button"
                  onClick={() => setDismissedChips((p) => ({ ...p, date: true }))}
                  className="hover:text-white leading-none"
                  aria-label="Quitar fecha"
                >
                  ×
                </button>
              </span>
            )}
            {parsedChips.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/25 border border-indigo-400/35 text-indigo-200 text-[11px] font-medium"
              >
                <span>#{tag}</span>
                <button
                  type="button"
                  onClick={() => setDismissedChips((p) => ({ ...p, tags: [...p.tags, tag] }))}
                  className="hover:text-white leading-none"
                  aria-label={`Quitar etiqueta ${tag}`}
                >
                  ×
                </button>
              </span>
            ))}
            {attachedContext && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-[11px] font-medium">
                <span className="material-symbols-outlined text-[12px]">attach_file</span>
                <span>{attachedContext}</span>
                <button
                  type="button"
                  onClick={() => setAttachedContext(null)}
                  className="hover:text-white leading-none"
                  aria-label="Quitar adjunto"
                >
                  ×
                </button>
              </span>
            )}
          </div>
        )}

        {/* Input Row */}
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
            className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-[13px] font-bold transition-colors shrink-0 border ${
              showSlashMenu
                ? 'bg-indigo-500/30 text-white border-indigo-400/50'
                : 'bg-white/[0.07] text-slate-200 hover:text-white border-white/10'
            }`}
            title="Comandos (/)"
          >
            /
          </button>

          <input
            ref={inputRef}
            type="text"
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
            placeholder="Escribe / para comandos o pregunta en lenguaje natural... (⌘K)"
            className="w-full bg-transparent text-slate-100 placeholder:text-slate-400 text-[13.5px] outline-none border-none py-1 focus:ring-0"
          />

          {panelState === 'compact' && (
            <button
              type="button"
              onClick={() => setPanelState('open')}
              className="px-2.5 py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-slate-100 border border-white/10 text-[11px] font-medium flex items-center gap-1 transition-colors shrink-0 whitespace-nowrap"
              title="Abrir panel de respuestas"
            >
              <span className="material-symbols-outlined text-[15px]">keyboard_arrow_up</span>
              <span className="hidden sm:inline">Abrir</span>
            </button>
          )}
        </div>

        {/* Clean Bottom Controls Row */}
        <div className="flex items-center justify-between gap-2 pt-2 mt-1.5 border-t border-white/10 select-none">
          <div className="flex items-center gap-1.5 min-w-0">
            {/* Context Selector: Central / Sprint / Kanban / Agenda / Pizarrón */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !showContextMenu;
                  closeAllMenus();
                  setShowContextMenu(next);
                }}
                className="h-7 px-2.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-slate-100 text-[11px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                title="Contexto del asistente"
              >
                <span className="material-symbols-outlined text-[13px] text-indigo-300">layers</span>
                <span>{contextScope}</span>
                <span className="material-symbols-outlined text-[13px] text-slate-400">expand_more</span>
              </button>

              {showContextMenu && (
                <div className="absolute bottom-full left-0 mb-2 w-44 rounded-xl bg-[rgba(15,20,28,0.96)] backdrop-blur-xl border border-white/15 shadow-2xl p-1 z-50 text-[12px]">
                  {(['Central', 'Sprint', 'Kanban', 'Agenda', 'Pizarrón'] as const).map((ctx) => (
                    <button
                      key={ctx}
                      type="button"
                      onClick={() => {
                        setContextScope(ctx);
                        setShowContextMenu(false);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg text-left flex items-center justify-between transition-colors ${
                        contextScope === ctx ? 'bg-indigo-500/25 text-white font-medium' : 'text-slate-200 hover:bg-white/[0.08]'
                      }`}
                    >
                      <span>{ctx}</span>
                      {contextScope === ctx && <span className="material-symbols-outlined text-[14px] text-indigo-300">check</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Mode Selector: Equilibrado / Ejecutivo / Técnico / Creativo */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !showModeMenu;
                  closeAllMenus();
                  setShowModeMenu(next);
                }}
                className="h-7 px-2.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-slate-100 text-[11px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                title="Modo de respuesta"
              >
                <span className="material-symbols-outlined text-[13px] text-emerald-300">tune</span>
                <span>{responseMode}</span>
                <span className="material-symbols-outlined text-[13px] text-slate-400">expand_more</span>
              </button>

              {showModeMenu && (
                <div className="absolute bottom-full left-0 mb-2 w-40 rounded-xl bg-[rgba(15,20,28,0.96)] backdrop-blur-xl border border-white/15 shadow-2xl p-1 z-50 text-[12px]">
                  {(['Equilibrado', 'Ejecutivo', 'Técnico', 'Creativo'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setResponseMode(m);
                        setShowModeMenu(false);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg text-left flex items-center justify-between transition-colors ${
                        responseMode === m ? 'bg-indigo-500/25 text-white font-medium' : 'text-slate-200 hover:bg-white/[0.08]'
                      }`}
                    >
                      <span>{m}</span>
                      {responseMode === m && <span className="material-symbols-outlined text-[14px] text-indigo-300">check</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Controls: Attach, Voice, Send */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !showAttachMenu;
                  closeAllMenus();
                  setShowAttachMenu(next);
                }}
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors border ${
                  attachedContext
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                    : 'bg-white/[0.06] text-slate-200 hover:text-white hover:bg-white/[0.12] border-white/10'
                }`}
                title="Adjuntar contexto"
              >
                <span className="material-symbols-outlined text-[16px]">attach_file</span>
              </button>

              {showAttachMenu && (
                <div className="absolute bottom-full right-0 mb-2 w-60 rounded-xl bg-[rgba(15,20,28,0.96)] backdrop-blur-xl border border-white/15 shadow-2xl p-1.5 z-50 text-[12px]">
                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Adjuntar al mensaje
                  </div>
                  {['Métricas Sprint', 'Telemetría CRDT / WS', ...kanbanTasks.slice(0, 3).map((t) => `${t.code}: ${t.title}`)].map(
                    (refItem) => (
                      <button
                        key={refItem}
                        type="button"
                        onClick={() => {
                          setAttachedContext(refItem);
                          setShowAttachMenu(false);
                          inputRef.current?.focus();
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg text-left text-slate-200 hover:bg-white/[0.08] truncate transition-colors"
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
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors border ${
                isListening
                  ? 'bg-rose-500/25 text-rose-300 border-rose-400/40'
                  : 'bg-white/[0.06] text-slate-200 hover:text-white hover:bg-white/[0.12] border-white/10'
              }`}
              title={isListening ? 'Escuchando...' : 'Dictar por voz'}
            >
              <span className="material-symbols-outlined text-[16px]">
                {isListening ? 'graphic_eq' : 'mic'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSend()}
              disabled={!inputText.trim()}
              className={`h-7 px-3 rounded-lg flex items-center justify-center gap-1 text-[12px] font-semibold transition-all ${
                inputText.trim()
                  ? 'bg-indigo-500 text-white hover:bg-indigo-400 shadow-md active:scale-95'
                  : 'bg-white/[0.06] text-slate-500 cursor-not-allowed'
              }`}
              title="Enviar (Enter)"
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
      {/* Backdrop scrim only in Expanded view */}
      <AnimatePresence>
        {panelState === 'expanded' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setPanelState('open')}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px] z-40"
          />
        )}
      </AnimatePresence>

      {/* Truly Fixed Floating Dock Container (centered inside main workspace) */}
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
          {/* Brief Confirmation Toast with Undo above the bar */}
          <AnimatePresence>
            {activeToastUndo && !activeToastUndo.undone && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className="mb-2 px-3.5 py-2 rounded-xl bg-[rgba(15,20,28,0.88)] backdrop-blur-xl border border-emerald-400/30 shadow-xl flex items-center gap-3 text-[12px] text-slate-100"
              >
                <span className="material-symbols-outlined text-[16px] text-emerald-400">check_circle</span>
                <span>{activeToastUndo.summary}</span>
                <button
                  type="button"
                  onClick={() => handleUndoAction(activeToastUndo.id)}
                  className="px-2.5 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-white font-semibold transition-colors"
                >
                  Deshacer
                </button>
                <button
                  type="button"
                  onClick={() => setActiveToastUndoId(null)}
                  className="text-slate-400 hover:text-white leading-none"
                  aria-label="Cerrar notificación"
                >
                  ×
                </button>
              </motion.div>
            )}
          </AnimatePresence>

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
              <div className="px-4 py-2.5 border-b border-white/10 bg-white/[0.04] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300 shrink-0">
                    <span className="material-symbols-outlined text-[16px]">auto_awesome</span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-white truncate">Nexus Asistente IA</div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {contextScope} · {responseMode}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPanelState(panelState === 'expanded' ? 'open' : 'expanded')}
                    className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-slate-100 text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap"
                    title={panelState === 'expanded' ? 'Tamaño normal' : 'Expandir panel'}
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      {panelState === 'expanded' ? 'close_fullscreen' : 'open_in_full'}
                    </span>
                    <span className="hidden sm:inline">{panelState === 'expanded' ? 'Reducir' : 'Expandir'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMessages([messages[0]])}
                    className="px-2 py-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.08] text-[11px] font-medium transition-colors"
                  >
                    Limpiar
                  </button>

                  <button
                    type="button"
                    onClick={() => setPanelState('compact')}
                    className="w-7 h-7 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.08] flex items-center justify-center transition-colors"
                    title="Minimizar (Esc)"
                  >
                    <span className="material-symbols-outlined text-[18px]">keyboard_arrow_down</span>
                  </button>
                </div>
              </div>

              {/* Scrollable Messages */}
              <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3 min-h-[160px]">
                {messages.map((m) => {
                  const undoRec = m.undoId ? undoRecords[m.undoId] : undefined;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                          m.sender === 'user'
                            ? 'bg-indigo-500/30 border border-indigo-400/40 text-white rounded-br-sm'
                            : 'bg-white/[0.06] border border-white/10 text-slate-100 rounded-bl-sm'
                        }`}
                      >
                        {m.actionBadge && (
                          <div className="text-[10px] font-mono uppercase tracking-wider text-indigo-300 mb-1 font-semibold">
                            {m.actionBadge}
                          </div>
                        )}

                        <p className="whitespace-pre-wrap">{m.text}</p>

                        {m.chips && m.chips.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {m.chips.map((c) => (
                              <span
                                key={c}
                                className="px-1.5 py-0.5 rounded bg-black/30 border border-white/10 text-[10px] text-slate-200 font-mono"
                              >
                                {c}
                              </span>
                            ))}
                          </div>
                        )}

                        {m.bullets && m.bullets.length > 0 && (
                          <ul className="mt-2 pt-2 border-t border-white/10 space-y-1 text-[12px] text-slate-200">
                            {m.bullets.map((b, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-indigo-300">·</span>
                                <span className="font-mono text-[11.5px]">{b}</span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {m.actionableTasks && m.actionableTasks.length > 0 && (
                          <div className="mt-2.5 pt-2 border-t border-white/10 space-y-1.5">
                            <div className="divide-y divide-white/10">
                              {m.actionableTasks.map((t, idx) => (
                                <div key={idx} className="py-1.5 flex items-center justify-between gap-2 text-[12px]">
                                  <span className="text-slate-100 truncate">{t.title}</span>
                                  <span className="text-[11px] font-mono text-emerald-300 tabular-nums shrink-0">
                                    {t.col} · {t.estimate}
                                  </span>
                                </div>
                              ))}
                            </div>
                            <button
                              type="button"
                              disabled={appliedMessageIds[m.id]}
                              onClick={() => handleApplySuggestedTasks(m.id, m.actionableTasks!)}
                              className={`w-full py-1.5 px-3 rounded-xl text-[12px] font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                                appliedMessageIds[m.id]
                                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                                  : 'bg-indigo-500 hover:bg-indigo-400 text-white'
                              }`}
                            >
                              <span className="material-symbols-outlined text-[15px]">
                                {appliedMessageIds[m.id] ? 'check' : 'add_task'}
                              </span>
                              <span>{appliedMessageIds[m.id] ? 'Aplicadas al Kanban' : 'Aplicar al tablero Kanban'}</span>
                            </button>
                          </div>
                        )}

                        {undoRec && (
                          <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[11px]">
                            <span className={undoRec.undone ? 'text-slate-400 line-through' : 'text-emerald-300 font-medium'}>
                              {undoRec.undone ? 'Acción deshecha' : undoRec.summary}
                            </span>
                            {!undoRec.undone && (
                              <button
                                type="button"
                                onClick={() => handleUndoAction(undoRec.id)}
                                className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-white font-medium transition-colors shrink-0"
                              >
                                Deshacer
                              </button>
                            )}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-3 mt-1.5 text-[10px] text-slate-400 font-mono tabular-nums">
                          <span>
                            {m.time}
                            {m.modeLabel ? ` · ${m.modeLabel}` : ''}
                          </span>
                          {m.sender === 'ai' && (
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(m.id, m.text)}
                              className="hover:text-white transition-colors flex items-center gap-1"
                            >
                              <span className="material-symbols-outlined text-[12px]">
                                {copiedId === m.id ? 'check' : 'content_copy'}
                              </span>
                              <span>{copiedId === m.id ? 'Copiado' : 'Copiar'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {workspaceNotes.length > 0 && (
                  <div className="px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-[11px] text-slate-200">
                    <span className="font-semibold">Notas:</span> {workspaceNotes.join(' · ')}
                  </div>
                )}

                {isThinking && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-[12px] text-slate-200 w-fit">
                    <span className="material-symbols-outlined text-[15px] text-indigo-300 animate-spin">progress_activity</span>
                    <span>Procesando comando...</span>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Suggestions */}
              <div className="px-3.5 py-2 border-t border-white/10 bg-black/20 flex items-center gap-1.5 overflow-x-auto shrink-0">
                {['/resumen sprint', '/criticas', '/estado-sistema', '/priorizar'].map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => handleSend(cmd)}
                    className="px-2.5 py-1 rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-slate-100 font-mono text-[11px] whitespace-nowrap shrink-0 transition-colors"
                  >
                    {cmd}
                  </button>
                ))}
              </div>

              {/* Embedded Command Bar */}
              <div className="p-2.5 border-t border-white/10 bg-black/20 shrink-0">
                {renderCommandBar(true)}
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </>
  );
};
