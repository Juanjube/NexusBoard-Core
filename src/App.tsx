/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarEvent,
  KanbanTask,
  ScreenId,
  TaskAttachment,
  TeamMember,
  UserProfile,
  Workspace,
} from './types';
import { getPresenceMeta } from './utils/presence';
import {
  formatShortDueDate,
  getDayOffsetISO,
  getDayOffsetNumber,
} from './utils/dates';
import {
  taskWebSocketService,
  TaskWSConnectionState,
  TaskWSEvent,
} from './services/taskWebSocketService';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { Button, EmptyState, Input, Modal, ScreenSkeleton, Select, Textarea } from './components/ui';
import { useTheme } from './contexts/ThemeContext';
import { useToast } from './contexts/ToastContext';

const DashboardScreen = lazy(() =>
  import('./screens/DashboardScreen').then((m) => ({ default: m.DashboardScreen }))
);
const KanbanScreen = lazy(() =>
  import('./screens/KanbanScreen').then((m) => ({ default: m.KanbanScreen }))
);
const AgendaScreen = lazy(() =>
  import('./screens/AgendaScreen').then((m) => ({ default: m.AgendaScreen }))
);
const PizarronScreen = lazy(() =>
  import('./screens/PizarronScreen').then((m) => ({ default: m.PizarronScreen }))
);
const AssistantScreen = lazy(() =>
  import('./screens/AssistantScreen').then((m) => ({ default: m.AssistantScreen }))
);
const MindmapScreen = lazy(() =>
  import('./screens/MindmapScreen').then((m) => ({ default: m.MindmapScreen }))
);
const TeamScreen = lazy(() =>
  import('./screens/TeamScreen').then((m) => ({ default: m.TeamScreen }))
);
const AuthScreen = lazy(() =>
  import('./screens/AuthScreen').then((m) => ({ default: m.AuthScreen }))
);
const ProfileScreen = lazy(() =>
  import('./screens/ProfileScreen').then((m) => ({ default: m.ProfileScreen }))
);
const SettingsScreen = lazy(() =>
  import('./screens/SettingsScreen').then((m) => ({ default: m.SettingsScreen }))
);
const ArchivosScreen = lazy(() =>
  import('./screens/ArchivosScreen').then((m) => ({ default: m.ArchivosScreen }))
);

const SCREEN_TO_PATH: Record<ScreenId, string> = {
  dashboard: '/dashboard',
  kanban: '/kanban',
  agenda: '/agenda',
  pizarron: '/pizarron',
  'mapas-mentales': '/mindmap',
  'asistente-ia': '/asistente',
  'cowork-equipo': '/equipo',
  archivos: '/archivos',
  profile: '/perfil',
  settings: '/ajustes',
  auth: '/auth',
};

const PATH_TO_SCREEN: Record<string, ScreenId> = Object.entries(SCREEN_TO_PATH).reduce(
  (acc, [screen, path]) => {
    acc[path] = screen as ScreenId;
    return acc;
  },
  {} as Record<string, ScreenId>
);

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const { setTheme } = useTheme();
  const { showToast } = useToast();

  const currentScreen: ScreenId = PATH_TO_SCREEN[location.pathname] || 'dashboard';

  useEffect(() => {
    if (location.pathname === '/' || !PATH_TO_SCREEN[location.pathname]) {
      navigate('/dashboard', { replace: true });
    }
  }, [location.pathname, navigate]);

  const [currentUser, setCurrentUser] = useState<UserProfile>({
    username: 'Juan Martínez',
    email: 'juan.martinez@nexusboard.io',
    avatarUrl:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuD6wziO5qELSfTqQiU2W2hSCazNFp_zLZvKiNim7cYcZERuveuD5oeQ8tdzlemRoTChrhTnJZ-4MycE9HED8APHEb97fbgKxBYvGj0MUoLA8KUfzlXr2BVDwjWhS5kA-YKxkm3bf7yWVF39KaZa8yD7D7kzLoKoMCxx61JR6wMZOvW8Dbtzu9Roz4IY48VXYgpxla_TaLuleFElC3Q93f9VLobxSOSM8T5vO37VPa9pp-8G707WEBD0aA',
    avatarLetter: 'JM',
    avatarColor: '#3B82F6',
    presenceStatus: 'available',
    statusMessage: '',
    teamRole: 'Líder de Sesión',
    teamName: 'Core Product Lab',
    language: 'es',
    stats: { tasksCompleted: 42, boardsCreated: 14, upcomingEvents: 8, focusHours: '128h' },
  });

  const [transitionType, setTransitionType] = useState<'none' | 'slide_up' | 'push' | 'push_back'>('none');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [advancedFilters, setAdvancedFilters] = useState<{
    kanbanTag: string;
    kanbanPriority: string;
    kanbanAssignee: string;
    agendaDay: number | null;
  }>({
    kanbanTag: 'Todos',
    kanbanPriority: 'Todas',
    kanbanAssignee: 'Todos',
    agendaDay: null,
  });

  const [isFocusMode, setIsFocusMode] = useState(false);
  const [wsStatus, setWsStatus] = useState<TaskWSConnectionState>('CONNECTING');
  const [connectedPeersCount, setConnectedPeersCount] = useState<number>(1);
  const [wsFeedEvents, setWsFeedEvents] = useState<TaskWSEvent[]>([]);

  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showNewTaskModal, setShowNewTaskModal] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<'Urgente' | 'Alta' | 'Media' | 'Normal'>('Alta');
  const [newTaskAssignee, setNewTaskAssignee] = useState('Carlos Ramos');

  const currentScreenRef = useRef<ScreenId>(currentScreen);
  useEffect(() => {
    currentScreenRef.current = currentScreen;
  }, [currentScreen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setShowNewTaskModal((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setIsFocusMode((prev) => !prev);
      } else if (e.key === 'Escape') {
        setShowCommandPalette(false);
        setShowNewTaskModal(false);
        setIsFocusMode(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const navigateTo = (target: ScreenId, forcedTransition?: 'none' | 'slide_up' | 'push' | 'push_back') => {
    let chosenTransition: 'none' | 'slide_up' | 'push' | 'push_back' = 'none';
    if (forcedTransition) {
      chosenTransition = forcedTransition;
    } else if (target === 'cowork-equipo') {
      chosenTransition = 'slide_up';
    } else if (currentScreenRef.current === 'cowork-equipo') {
      chosenTransition = 'push_back';
    }
    setTransitionType(chosenTransition);
    navigate(SCREEN_TO_PATH[target] || '/dashboard');
  };

  const commandItems = useMemo(
    () =>
      [
        { label: 'Ir a Dashboard', category: 'Navegación', icon: 'dashboard', action: () => { navigateTo('dashboard'); setShowCommandPalette(false); } },
        { label: 'Ir a Pizarrón', category: 'Navegación', icon: 'draw', action: () => { navigateTo('pizarron'); setShowCommandPalette(false); } },
        { label: 'Ir a Kanban', category: 'Navegación', icon: 'view_kanban', action: () => { navigateTo('kanban'); setShowCommandPalette(false); } },
        { label: 'Ir a Agenda', category: 'Navegación', icon: 'calendar_month', action: () => { navigateTo('agenda'); setShowCommandPalette(false); } },
        { label: 'Ir a Mapas Mentales', category: 'Navegación', icon: 'account_tree', action: () => { navigateTo('mapas-mentales'); setShowCommandPalette(false); } },
        { label: 'Ir a Archivos', category: 'Navegación', icon: 'folder_open', action: () => { navigateTo('archivos'); setShowCommandPalette(false); } },
        { label: 'Ir a Cowork & Equipo', category: 'Navegación', icon: 'groups', action: () => { navigateTo('cowork-equipo', 'slide_up'); setShowCommandPalette(false); } },
        { label: 'Asistente IA Nexus AI', category: 'IA', icon: 'auto_awesome', action: () => { navigateTo('asistente-ia', 'push'); setShowCommandPalette(false); } },
        { label: 'Crear Nueva Tarea (Cmd+N)', category: 'Acción', icon: 'add_task', action: () => { setShowCommandPalette(false); setShowNewTaskModal(true); } },
        { label: 'Cambiar a Tema Claro', category: 'Tema', icon: 'light_mode', action: () => { setTheme('light'); setShowCommandPalette(false); } },
        { label: 'Cambiar a Tema Oscuro', category: 'Tema', icon: 'dark_mode', action: () => { setTheme('dark'); setShowCommandPalette(false); } },
        { label: 'Tema según Sistema', category: 'Tema', icon: 'contrast', action: () => { setTheme('system'); setShowCommandPalette(false); } },
        { label: 'Mi Perfil y Estadísticas', category: 'Cuenta', icon: 'person', action: () => { navigateTo('profile'); setShowCommandPalette(false); } },
        { label: 'Configuración General', category: 'Cuenta', icon: 'settings', action: () => { navigateTo('settings'); setShowCommandPalette(false); } },
      ].filter((item) => item.label.toLowerCase().includes(commandQuery.toLowerCase())),
    [commandQuery]
  );

  // Initial Kanban Tasks with dynamic real dates
  const [kanbanTasks, setKanbanTasks] = useState<KanbanTask[]>(() => [
    {
      id: 'task-1',
      code: 'NEX-501',
      title: 'Autenticación OAuth 2.1 con PKCE',
      description: 'Implementar el flujo de autenticación seguro OAuth 2.1 con Proof Key for Code Exchange (PKCE) para clientes SPA y validación de tokens JWT en el backend.',
      column: 'todo',
      priority: 'Alta',
      tags: ['Backend', 'Seguridad'],
      subtasks: { completed: 2, total: 5 },
      dueDate: formatShortDueDate(3),
      commentsCount: 2,
      comments: [
        {
          id: 'comm-1',
          authorName: 'Carlos Ramos',
          avatarLetter: 'C',
          avatarColor: '#8B5CF6',
          text: 'Revisé la especificación RFC 6749, agregué el parámetro code_challenge con SHA-256 en la request inicial.',
          time: 'Hoy, 10:20 AM',
        },
        {
          id: 'comm-2',
          authorName: 'Sarah Chen',
          avatarLetter: 'S',
          avatarColor: '#10B981',
          text: '¡Excelente! Asegúrate de verificar la expiración del refresh token para que no bloquee sesiones concurrentes.',
          time: 'Hoy, 11:05 AM',
        },
      ],
      attachmentsCount: 2,
      attachments: [
        { id: 'att-1', name: 'rfc6749-oauth-pkce-spec.pdf', size: '1.4 MB', type: 'pdf', uploadedAt: 'Hace 2 horas' },
        { id: 'att-2', name: 'auth-flow-architecture.png', size: '840 KB', type: 'image', uploadedAt: 'Ayer, 4:30 PM' },
      ],
      assignee: { name: 'Carlos Ramos', avatarLetter: 'C', avatarColor: '#8B5CF6' },
    },
    {
      id: 'task-2',
      code: 'NEX-504',
      title: 'Diseñar estados vacíos de vistas',
      description: 'Crear componentes visuales e ilustraciones adaptables para los estados vacíos de Pizarrón, Kanban, Agenda y Búsqueda.',
      column: 'todo',
      priority: 'Media',
      tags: ['UI/UX', 'Diseño'],
      subtasks: { completed: 1, total: 3 },
      dueDate: formatShortDueDate(5),
      commentsCount: 3,
      comments: [
        {
          id: 'comm-2-1',
          authorName: 'María Gómez',
          avatarLetter: 'M',
          avatarColor: '#EC4899',
          text: 'Preparé las ilustraciones vectoriales para los estados vacíos de Kanban y Agenda.',
          time: 'Ayer, 3:45 PM',
        },
      ],
      attachmentsCount: 2,
      attachments: [
        { id: 'att-2-1', name: 'empty-states-illustrations.fig', size: '4.2 MB', type: 'figma', uploadedAt: 'Ayer, 3:30 PM' },
        { id: 'att-2-2', name: 'empty-kanban-preview.png', size: '620 KB', type: 'image', uploadedAt: 'Hoy, 8:45 AM' },
      ],
      assignee: { name: 'María Gómez', avatarLetter: 'M', avatarColor: '#EC4899' },
    },
    {
      id: 'task-3',
      code: 'NEX-488',
      title: 'Suavizado de interpolación de cursores en vivo',
      description: 'Ajustar algoritmo lerp para reducir jitter en el renderizado de posiciones de cursores remotos multijugador a 60 FPS.',
      column: 'in_progress',
      priority: 'Urgente',
      tags: ['Real-Time', 'Frontend'],
      subtasks: { completed: 4, total: 5 },
      dueDate: formatShortDueDate(1),
      commentsCount: 3,
      comments: [
        {
          id: 'comm-3-1',
          authorName: 'Juan Martínez',
          avatarLetter: 'J',
          avatarColor: '#3B82F6',
          text: 'El factor de interpolación actual (0.15) produce overshoot en pantallas de 144Hz. Lo ajusté a un delta time dinámico.',
          time: 'Hoy, 8:20 AM',
        },
      ],
      attachmentsCount: 1,
      attachments: [
        { id: 'att-3', name: 'cursor-interpolation-benchmarks.log', size: '180 KB', type: 'code', uploadedAt: 'Hoy, 9:15 AM' },
      ],
      assignee: { name: 'Juan Martínez', avatarLetter: 'J', avatarColor: '#3B82F6' },
    },
    {
      id: 'task-4',
      code: 'NEX-492',
      title: 'Sincronización de agenda y ceremonias de sprint',
      description: 'Coordinar eventos de sprint y entregas de equipo en tiempo real con recordatorios integrados.',
      column: 'in_progress',
      priority: 'Alta',
      tags: ['Integración', 'Sprint'],
      subtasks: { completed: 3, total: 4 },
      dueDate: formatShortDueDate(2),
      commentsCount: 2,
      attachmentsCount: 2,
      attachments: [
        { id: 'att-4', name: 'calendar-events-schema.json', size: '64 KB', type: 'code', uploadedAt: 'Hace 3 días' },
        { id: 'att-5', name: 'sprint-ceremonies-flow.pdf', size: '2.1 MB', type: 'pdf', uploadedAt: 'Hace 2 días' },
      ],
      assignee: { name: 'Sarah Chen', avatarLetter: 'S', avatarColor: '#10B981' },
    },
    {
      id: 'task-5',
      code: 'NEX-475',
      title: 'Pipeline de tokens CSS automáticos desde Figma',
      description: 'Exportar automáticamente variables tipográficas y espaciales al sistema de diseño de Tailwind CSS.',
      column: 'review',
      priority: 'Media',
      tags: ['Design Ops'],
      subtasks: { completed: 5, total: 5 },
      approvalBadge: 'PR #156 Aprobado',
      dueDate: formatShortDueDate(0),
      commentsCount: 2,
      attachmentsCount: 2,
      attachments: [
        { id: 'att-8', name: 'nexus-design-tokens-v2.json', size: '120 KB', type: 'code', uploadedAt: 'Hace 4 días' },
        { id: 'att-9', name: 'color-palette-tokens.css', size: '45 KB', type: 'code', uploadedAt: 'Hace 2 días' },
      ],
      assignee: { name: 'María Gómez', avatarLetter: 'M', avatarColor: '#EC4899' },
    },
    {
      id: 'task-6',
      code: 'NEX-460',
      title: 'Clamp de límites en lienzo infinito',
      description: 'Evitar overflow de coordenadas de matriz espacial cuando el usuario aleja el zoom más allá del 15%.',
      column: 'review',
      priority: 'Media',
      tags: ['Canvas Engine'],
      subtasks: { completed: 1, total: 2 },
      dueDate: formatShortDueDate(4),
      commentsCount: 2,
      attachmentsCount: 1,
      attachments: [
        { id: 'att-6-1', name: 'canvas-bounds-math.pdf', size: '720 KB', type: 'pdf', uploadedAt: 'Ayer, 5:40 PM' },
      ],
      assignee: { name: 'Juan Martínez', avatarLetter: 'J', avatarColor: '#3B82F6' },
    },
    {
      id: 'task-7',
      code: 'NEX-430',
      title: 'Setup inicial de arquitectura CRDT con Yjs',
      description: 'Inicializar provider de WebRTC y WebSockets para sincronizar cambios concurrentes sin colisiones.',
      column: 'done',
      priority: 'Normal',
      tags: ['Core', 'Arquitectura'],
      subtasks: { completed: 3, total: 3 },
      commentsCount: 2,
      attachmentsCount: 3,
      attachments: [
        { id: 'att-10', name: 'yjs-webrtc-provider-benchmark.pdf', size: '980 KB', type: 'pdf', uploadedAt: 'Hace 1 semana' },
        { id: 'att-11', name: 'crdt-conflict-resolution-tests.ts', size: '34 KB', type: 'code', uploadedAt: 'Hace 5 días' },
        { id: 'att-12', name: 'topology-mesh-diagram.svg', size: '510 KB', type: 'image', uploadedAt: 'Hace 3 días' },
      ],
      assignee: { name: 'Carlos Ramos', avatarLetter: 'C', avatarColor: '#8B5CF6' },
    },
    {
      id: 'task-8',
      code: 'NEX-412',
      title: 'Sistema de diseño adaptable Claro / Oscuro',
      description: 'Implementar gama cromática con contrastes certificados y soporte completo claro/oscuro.',
      column: 'done',
      priority: 'Normal',
      tags: ['UI', 'Accesibilidad'],
      subtasks: { completed: 2, total: 2 },
      commentsCount: 1,
      attachmentsCount: 1,
      attachments: [
        { id: 'att-13', name: 'theme-tokens-preview.png', size: '1.2 MB', type: 'image', uploadedAt: 'Hace 2 semanas' },
      ],
      assignee: { name: 'María Gómez', avatarLetter: 'M', avatarColor: '#EC4899' },
    },
  ]);

  const kanbanTasksRef = useRef<KanbanTask[]>(kanbanTasks);
  useEffect(() => {
    kanbanTasksRef.current = kanbanTasks;
    taskWebSocketService.saveSharedSnapshot(kanbanTasks);
  }, [kanbanTasks]);

  const currentUserRef = useRef<UserProfile>(currentUser);
  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  // WebSocket service integration (untouched service contract)
  useEffect(() => {
    const sharedSnapshot = taskWebSocketService.loadSharedSnapshot();
    if (sharedSnapshot && sharedSnapshot.length > 0) {
      setKanbanTasks(sharedSnapshot);
    }

    taskWebSocketService.connect(currentUserRef.current.username);

    const colLabels: Record<KanbanTask['column'], string> = {
      todo: 'Por Hacer',
      in_progress: 'En Proceso',
      review: 'En Review',
      done: 'Completado',
    };

    const unsubscribeStatus = taskWebSocketService.subscribeStatus((status, count) => {
      setWsStatus(status);
      setConnectedPeersCount(count);
    });

    const unsubscribeEvents = taskWebSocketService.subscribe((event) => {
      setWsFeedEvents((prev) => [event, ...prev].slice(0, 20));

      if (event.type === 'TASK_MOVED' && event.payload.taskId && event.payload.toColumn) {
        const targetCol = event.payload.toColumn;
        const targetTask = kanbanTasksRef.current.find((t) => t.id === event.payload.taskId);

        setKanbanTasks((prev) =>
          prev.map((t) => (t.id === event.payload.taskId ? { ...t, column: targetCol } : t))
        );

        if (targetTask) {
          const isAssignedToCurrentUser =
            targetTask.assignee.name.toLowerCase().includes('juan') ||
            targetTask.assignee.name === currentUserRef.current.username;
          const becameReviewOrDone = (targetCol === 'review' || targetCol === 'done') && targetTask.column !== targetCol;

          if (isAssignedToCurrentUser && becameReviewOrDone) {
            showToast(
              `${event.actorName} movió tu tarea asignada "${targetTask.code}: ${targetTask.title}" a "${colLabels[targetCol]}".`,
              'success'
            );
          } else {
            showToast(
              `WS Sync: ${event.actorName} movió ${targetTask.code} a "${colLabels[targetCol]}"`,
              'info'
            );
          }
        }
      } else if (event.type === 'TASK_ASSIGNEE_CHANGED' && event.payload.taskId && event.payload.assignee) {
        const newAssignee = event.payload.assignee;
        const targetTask = kanbanTasksRef.current.find((t) => t.id === event.payload.taskId);

        setKanbanTasks((prev) =>
          prev.map((t) => (t.id === event.payload.taskId ? { ...t, assignee: newAssignee } : t))
        );

        if (targetTask) {
          showToast(`WS Sync: ${event.actorName} reasignó ${targetTask.code} a ${newAssignee.name}`, 'info');
        }
      } else if (event.type === 'TASK_UPDATED' && event.payload.task) {
        const updated = event.payload.task;
        setKanbanTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      } else if (event.type === 'TASK_CREATED' && event.payload.task) {
        const created = event.payload.task;
        setKanbanTasks((prev) => {
          if (prev.some((t) => t.id === created.id)) return prev;
          return [...prev, created];
        });
        showToast(`WS Sync: ${event.actorName} creó la tarea ${created.code}`, 'info');
      }
    });

    return () => {
      unsubscribeStatus();
      unsubscribeEvents();
      taskWebSocketService.disconnect();
    };
  }, [showToast]);

  // Initial Calendar Events seeded with REAL dynamic dates relative to today
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>(() => {
    const todayDay = getDayOffsetNumber(0);
    const tomorrowDay = getDayOffsetNumber(1);
    const yesterdayDay = getDayOffsetNumber(-1);
    const todayIso = getDayOffsetISO(0);
    const tomorrowIso = getDayOffsetISO(1);
    const yesterdayIso = getDayOffsetISO(-1);

    return [
      {
        id: 'event-1',
        title: 'Daily Standup de Sprint',
        time: '09:30 - 10:00',
        startTime: '09:30 AM',
        endTime: '10:00 AM',
        day: todayDay,
        type: 'team_session',
        source: 'team_session',
        calendarId: 'primary',
        syncState: 'local',
        start: `${todayIso}T09:30:00-05:00`,
        end: `${todayIso}T10:00:00-05:00`,
        timeZone: 'GMT-5',
        conferenceLink: 'https://meet.google.com/nex-daily-sync',
        hasMeet: true,
        ceremonyType: 'daily',
        categoryLabel: 'Ceremonia',
        subtitle: 'Sincronización diaria de bloqueos y avances',
      },
      {
        id: 'event-2',
        title: 'Review API Schema',
        time: '10:00 - 11:00',
        startTime: '10:00 AM',
        endTime: '11:00 AM',
        day: tomorrowDay,
        type: 'nexus_core',
        source: 'nexus_core',
        calendarId: 'sprint@nexusboard.io',
        syncState: 'local',
        start: `${tomorrowIso}T10:00:00-05:00`,
        end: `${tomorrowIso}T11:00:00-05:00`,
        timeZone: 'GMT-5',
        categoryLabel: 'Arquitectura',
        subtitle: 'Revisión de contratos y PKCE',
      },
      {
        id: 'event-3',
        title: 'Sprint Review & Demo Pizarrón',
        time: '11:00 - 12:30',
        startTime: '11:00 AM',
        endTime: '12:30 PM',
        day: todayDay,
        type: 'nexus_core',
        source: 'nexus_core',
        calendarId: 'sprint@nexusboard.io',
        syncState: 'local',
        start: `${todayIso}T11:00:00-05:00`,
        end: `${todayIso}T12:30:00-05:00`,
        timeZone: 'GMT-5',
        ceremonyType: 'review',
        conferenceLink: 'https://meet.google.com/nex-review-42',
        hasMeet: true,
        subtitle: 'Sala Principal Cowork',
        notes: 'Demostración de motor CRDT y diagramación híbrida.',
      },
      {
        id: 'event-4',
        title: 'Design System Sync',
        time: '12:00 - 13:00',
        startTime: '12:00 PM',
        endTime: '01:00 PM',
        day: yesterdayDay,
        type: 'nexus_core',
        source: 'nexus_core',
        calendarId: 'primary',
        syncState: 'local',
        start: `${yesterdayIso}T12:00:00-05:00`,
        end: `${yesterdayIso}T13:00:00-05:00`,
        timeZone: 'GMT-5',
        completed: true,
      },
      {
        id: 'event-5',
        title: 'Coworking: Brainstorming UX',
        time: '14:00 - 15:00',
        startTime: '02:00 PM',
        endTime: '03:00 PM',
        day: todayDay,
        type: 'team_session',
        source: 'team_session',
        calendarId: 'team@nexusboard.io',
        syncState: 'local',
        start: `${todayIso}T14:00:00-05:00`,
        end: `${todayIso}T15:00:00-05:00`,
        timeZone: 'GMT-5',
        conferenceLink: 'https://meet.google.com/nex-ux-sync',
        hasMeet: true,
        subtitle: 'Sala Virtual Cowork #2',
      },
    ];
  });

  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([
    {
      id: 'mem-1',
      name: 'Juan Martínez',
      email: 'juan@nexusboard.io',
      role: 'owner',
      avatarLetter: 'JM',
      avatarColor: '#3B82F6',
      statusText: 'Disponible',
      statusType: 'session_leader',
      presenceStatus: 'available',
      statusMessage: '',
      isCurrentUser: true,
    },
    {
      id: 'mem-2',
      name: 'María Gómez',
      email: 'maria.gomez@designlab.co',
      role: 'editor',
      avatarLetter: 'MG',
      avatarColor: '#EC4899',
      statusText: 'Activo en Pizarrón',
      statusType: 'active',
    },
    {
      id: 'mem-3',
      name: 'Carlos Ramos',
      email: 'c.ramos@devcore.tech',
      role: 'editor',
      avatarLetter: 'CR',
      avatarColor: '#10B981',
      statusText: 'Activo en Kanban',
      statusType: 'active',
    },
    {
      id: 'mem-4',
      name: 'Sarah Chen',
      email: 'sarah.c@ai-research.org',
      role: 'viewer',
      avatarLetter: 'SC',
      avatarColor: '#F59E0B',
      statusText: 'En línea hace 15m',
      statusType: 'recent',
    },
  ]);

  const [workspaces, setWorkspaces] = useState<Workspace[]>([
    {
      id: 'ws-core',
      name: 'Core Product Lab',
      subtitle: 'Equipo Principal',
      iconLetter: 'C',
      iconBg: 'bg-primary text-on-primary',
      isCowork: true,
      badge: 'Cowork Activo',
    },
    {
      id: 'ws-personal',
      name: 'Espacio Personal & Portfolio',
      subtitle: 'Modo Solo • Privado (Sin Cowork)',
      iconLetter: 'P',
      iconBg: 'bg-success-container text-on-success-container',
      isCowork: false,
      badge: 'Solo Focus',
    },
    {
      id: 'ws-devops',
      name: 'DevOps & Infra Cloud',
      subtitle: 'Clústeres Kubernetes & CI/CD',
      iconLetter: 'D',
      iconBg: 'bg-info-container text-on-info-container',
      isCowork: true,
      badge: 'Infra Lab',
    },
  ]);
  const [currentWorkspace, setCurrentWorkspace] = useState<Workspace>(workspaces[0]);

  const handleSelectWorkspace = (ws: Workspace) => setCurrentWorkspace(ws);

  const handleCreateWorkspace = (newWs: Omit<Workspace, 'id'>) => {
    const created: Workspace = { ...newWs, id: `ws-${Date.now()}` };
    setWorkspaces((prev) => [...prev, created]);
    setCurrentWorkspace(created);
  };

  const handleAddTask = (newTask: Omit<KanbanTask, 'id'>) => {
    const id = `task-${Date.now()}`;
    const createdTask: KanbanTask = { ...newTask, id };
    setKanbanTasks((prev) => [...prev, createdTask]);

    const wsEvent = taskWebSocketService.emitTaskCreated(createdTask, {
      name: currentUser.username,
      avatarLetter: currentUser.avatarLetter.slice(0, 1),
      avatarColor: currentUser.avatarColor,
    });
    setWsFeedEvents((prev) => [wsEvent, ...prev].slice(0, 20));
  };

  const handleDeleteTask = (taskId: string) => {
    const snapshot = [...kanbanTasks];
    const target = snapshot.find((t) => t.id === taskId);
    if (!target) return;
    setKanbanTasks((prev) => prev.filter((t) => t.id !== taskId));
    showToast({
      message: `Tarea "${target.code}: ${target.title}" eliminada.`,
      variant: 'warning',
      durationMs: 5000,
      onUndo: () => {
        setKanbanTasks(snapshot);
        showToast('Tarea restaurada en el tablero.', 'info');
      },
    });
  };

  const handleGlobalTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    handleAddTask({
      code: `NEX-${Math.floor(600 + Math.random() * 300)}`,
      title: newTaskTitle.trim(),
      description: newTaskDesc.trim() || 'Creado mediante atajo global Cmd+N',
      column: 'todo',
      priority: newTaskPriority,
      tags: ['General', 'Sprint'],
      subtasks: { completed: 0, total: 3 },
      assignee: {
        name: newTaskAssignee,
        avatarLetter: newTaskAssignee[0],
        avatarColor: '#8B5CF6',
      },
      dueDate: formatShortDueDate(3),
    });
    setNewTaskTitle('');
    setNewTaskDesc('');
    setShowNewTaskModal(false);
    showToast('Nueva tarea añadida a Por Hacer', 'success');
  };

  const handleUpdateTaskColumn = (taskId: string, column: KanbanTask['column']) => {
    const task = kanbanTasks.find((t) => t.id === taskId);
    if (task) {
      const isAssignedToCurrentUser =
        task.assignee.name.toLowerCase().includes('juan') ||
        task.assignee.name === currentUser.username;
      const becameReviewOrDone = (column === 'review' || column === 'done') && task.column !== column;

      if (isAssignedToCurrentUser && becameReviewOrDone) {
        const statusLabel = column === 'review' ? 'En Review' : 'Completado';
        showToast(`Tu tarea asignada "${task.code}: ${task.title}" pasó a "${statusLabel}".`, 'success');
      }

      if (task.column !== column) {
        const wsEvent = taskWebSocketService.emitTaskMoved(task, task.column, column, {
          name: currentUser.username,
          avatarLetter: currentUser.avatarLetter.slice(0, 1),
          avatarColor: currentUser.avatarColor,
        });
        setWsFeedEvents((prev) => [wsEvent, ...prev].slice(0, 20));
      }
    }

    setKanbanTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, column } : t))
    );
  };

  const handleReorderTasks = (
    taskId: string,
    targetColumn: KanbanTask['column'],
    targetIndex?: number
  ) => {
    const moving = kanbanTasks.find((t) => t.id === taskId);
    if (!moving) return;

    if (moving.column !== targetColumn) {
      const wsEvent = taskWebSocketService.emitTaskMoved(
        moving,
        moving.column,
        targetColumn,
        {
          name: currentUser.username,
          avatarLetter: currentUser.avatarLetter.slice(0, 1),
          avatarColor: currentUser.avatarColor,
        }
      );
      setWsFeedEvents((prev) => [wsEvent, ...prev].slice(0, 20));
    }

    setKanbanTasks((prev) => {
      const current = prev.find((t) => t.id === taskId);
      if (!current) return prev;
      const updatedTask: KanbanTask = { ...current, column: targetColumn };
      const remaining = prev.filter((t) => t.id !== taskId);

      if (typeof targetIndex !== 'number' || targetIndex < 0) {
        return [...remaining, updatedTask];
      }

      const targetColTasks = remaining.filter((t) => t.column === targetColumn);
      const clampedIdx = Math.min(targetIndex, targetColTasks.length);

      if (clampedIdx >= targetColTasks.length) {
        const lastTarget = targetColTasks[targetColTasks.length - 1];
        if (!lastTarget) return [...remaining, updatedTask];
        const insertPos = remaining.findIndex((t) => t.id === lastTarget.id) + 1;
        return [...remaining.slice(0, insertPos), updatedTask, ...remaining.slice(insertPos)];
      }

      const anchorTask = targetColTasks[clampedIdx];
      const insertPos = remaining.findIndex((t) => t.id === anchorTask.id);
      return [...remaining.slice(0, insertPos), updatedTask, ...remaining.slice(insertPos)];
    });
  };

  const handleUpdateTask = (updatedTask: KanbanTask) => {
    const oldTask = kanbanTasks.find((t) => t.id === updatedTask.id);
    if (oldTask) {
      const isAssignedToCurrentUser =
        updatedTask.assignee.name.toLowerCase().includes('juan') ||
        updatedTask.assignee.name === currentUser.username;
      const becameReviewOrDone =
        (updatedTask.column === 'review' || updatedTask.column === 'done') &&
        oldTask.column !== updatedTask.column;

      if (isAssignedToCurrentUser && becameReviewOrDone) {
        const statusLabel = updatedTask.column === 'review' ? 'En Review' : 'Completado';
        showToast(`Tu tarea "${updatedTask.code}: ${updatedTask.title}" pasó a "${statusLabel}".`, 'success');
      }

      const wsEvent = taskWebSocketService.emitTaskUpdated(updatedTask, {
        name: currentUser.username,
        avatarLetter: currentUser.avatarLetter.slice(0, 1),
        avatarColor: currentUser.avatarColor,
      });
      setWsFeedEvents((prev) => [wsEvent, ...prev].slice(0, 20));
    }

    setKanbanTasks((prev) => prev.map((t) => (t.id === updatedTask.id ? updatedTask : t)));
  };

  const handleAddAttachmentToTask = (taskId: string, attachment: TaskAttachment) => {
    setKanbanTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const nextAttachments = [attachment, ...(t.attachments || [])];
        return { ...t, attachments: nextAttachments, attachmentsCount: nextAttachments.length };
      })
    );
  };

  const handleAssignTask = (taskId: string, assignee: KanbanTask['assignee']) => {
    const task = kanbanTasks.find((t) => t.id === taskId);
    if (!task) return;
    setKanbanTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, assignee } : t)));
    const wsEvent = taskWebSocketService.emitAssigneeChanged(task, assignee, {
      name: currentUser.username,
      avatarLetter: currentUser.avatarLetter.slice(0, 1),
      avatarColor: currentUser.avatarColor,
    });
    setWsFeedEvents((prev) => [wsEvent, ...prev].slice(0, 20));
  };

  const handleQuickAssign = (taskIdOrCode: string, person: string) => {
    const targetTask = kanbanTasks.find((t) => t.code === taskIdOrCode || t.id === taskIdOrCode);
    const resolvedName = person === 'Carlos' ? 'Carlos Ramos' : person;
    const member = teamMembers.find((m) => m.name.toLowerCase().includes(resolvedName.toLowerCase()));
    const newAssignee: KanbanTask['assignee'] = {
      name: member ? member.name : resolvedName,
      avatarLetter: member ? member.avatarLetter.slice(0, 1) : resolvedName[0],
      avatarColor: member ? member.avatarColor : '#8B5CF6',
    };

    setKanbanTasks((prev) =>
      prev.map((t) =>
        t.code === taskIdOrCode || t.id === taskIdOrCode ? { ...t, assignee: newAssignee } : t
      )
    );

    if (targetTask) {
      const wsEvent = taskWebSocketService.emitAssigneeChanged(targetTask, newAssignee, {
        name: currentUser.username,
        avatarLetter: currentUser.avatarLetter.slice(0, 1),
        avatarColor: currentUser.avatarColor,
      });
      setWsFeedEvents((prev) => [wsEvent, ...prev].slice(0, 20));
    }
  };

  const handleSimulateRemoteWSEvent = () => {
    taskWebSocketService.simulateRemoteActivity(kanbanTasksRef.current, teamMembers);
  };

  const handleAddEvent = (newEvent: Omit<CalendarEvent, 'id'>) => {
    const id = `event-${Date.now()}`;
    setCalendarEvents((prev) => [...prev, { ...newEvent, id }]);
  };

  const handleUpdateEvent = (updatedEvent: CalendarEvent) => {
    setCalendarEvents((prev) => prev.map((ev) => (ev.id === updatedEvent.id ? updatedEvent : ev)));
  };

  const handleDeleteEvent = (eventId: string) => {
    const snapshot = [...calendarEvents];
    const target = snapshot.find((ev) => ev.id === eventId);
    if (!target) return;
    setCalendarEvents((prev) => prev.filter((ev) => ev.id !== eventId));
    showToast({
      message: `Evento "${target.title}" eliminado.`,
      variant: 'warning',
      durationMs: 5000,
      onUndo: () => {
        setCalendarEvents(snapshot);
        showToast('Evento restaurado en Agenda.', 'info');
      },
    });
  };

  const handleReplaceCalendarEvents = (nextEvents: CalendarEvent[]) => setCalendarEvents(nextEvents);

  const handleRestoreKanbanTasks = (prevTasks: KanbanTask[]) => {
    setKanbanTasks(prevTasks);
    showToast('Acción revertida en el tablero Kanban.', 'info');
  };

  const handleRestoreCalendarEvents = (prevEvents: CalendarEvent[]) => {
    setCalendarEvents(prevEvents);
    showToast('Evento revertido en la Agenda.', 'info');
  };

  const handleApplyProposedTasks = (tasks: Partial<KanbanTask>[]) => {
    const created: KanbanTask[] = tasks.map((t, index) => ({
      id: `task-ai-${Date.now()}-${index}`,
      code: t.code || `NEX-${300 + index}`,
      title: t.title || 'Nueva Tarea de Arquitectura',
      column: t.column || 'todo',
      priority: t.priority || 'Alta',
      tags: t.tags || ['Arquitectura'],
      subtasks: t.subtasks || { completed: 0, total: 3 },
      timeEstimate: t.timeEstimate || '6h',
      assignee: t.assignee || { name: 'Carlos Ramos', avatarLetter: 'C', avatarColor: '#8B5CF6' },
      dueDate: formatShortDueDate(3),
    }));

    setKanbanTasks((prev) => [...prev, ...created]);
    created.forEach((task) => {
      const wsEvent = taskWebSocketService.emitTaskCreated(task, {
        name: currentUser.username,
        avatarLetter: currentUser.avatarLetter.slice(0, 1),
        avatarColor: currentUser.avatarColor,
      });
      setWsFeedEvents((prev) => [wsEvent, ...prev].slice(0, 20));
    });
  };

  const handleInviteMember = (email: string, role: TeamMember['role']) => {
    const name = email.split('@')[0].replace('.', ' ');
    const initials =
      name
        .split(' ')
        .map((w) => w[0]?.toUpperCase() || '')
        .join('')
        .slice(0, 2) || 'US';

    setTeamMembers((prev) => [
      ...prev,
      {
        id: `mem-${Date.now()}`,
        name: name.charAt(0).toUpperCase() + name.slice(1),
        email,
        role,
        avatarLetter: initials,
        avatarColor: '#3B82F6',
        statusText: 'Invitado recientemente',
        statusType: 'recent',
      },
    ]);
    showToast(`Invitación enviada a ${email}`, 'success');
  };

  const handleUpdateMemberRole = (id: string, role: TeamMember['role']) => {
    setTeamMembers((prev) => prev.map((m) => (m.id === id ? { ...m, role } : m)));
  };

  const handleRemoveMember = (id: string) => {
    const snapshot = [...teamMembers];
    const target = snapshot.find((m) => m.id === id);
    if (!target || target.role === 'owner' || target.isCurrentUser) return;
    setTeamMembers((prev) => prev.filter((m) => m.id !== id));
    showToast({
      message: `${target.name} removido del equipo.`,
      variant: 'warning',
      durationMs: 5000,
      onUndo: () => {
        setTeamMembers(snapshot);
        showToast('Miembro restaurado al equipo.', 'info');
      },
    });
  };

  const handleUpdateCurrentUser = (updated: UserProfile) => {
    setCurrentUser(updated);
    const meta = getPresenceMeta(updated.presenceStatus);
    setTeamMembers((prev) =>
      prev.map((m) =>
        m.isCurrentUser
          ? {
              ...m,
              name: updated.username,
              email: updated.email,
              avatarLetter: updated.avatarLetter,
              avatarColor: updated.avatarColor,
              presenceStatus: updated.presenceStatus || 'available',
              statusMessage: updated.statusMessage || '',
              statusText: meta.label,
            }
          : m
      )
    );
  };

  const handleCreateGenericItem = (type: string, title: string) => {
    if (type === 'task') {
      handleAddTask({
        code: `NEX-${Math.floor(100 + Math.random() * 900)}`,
        title,
        column: 'todo',
        priority: 'Alta',
        tags: ['General'],
        subtasks: { completed: 0, total: 2 },
        assignee: { name: currentUser.username, avatarLetter: currentUser.avatarLetter.slice(0, 1), avatarColor: currentUser.avatarColor },
        dueDate: formatShortDueDate(2),
      });
    } else if (type === 'event') {
      handleAddEvent({
        title,
        time: '11:00 - 12:00',
        startTime: '11:00 AM',
        endTime: '12:00 PM',
        day: getDayOffsetNumber(0),
        type: 'nexus_core',
      });
    }
  };

  const getVariants = () => {
    if (transitionType === 'slide_up') {
      return {
        initial: { y: 24, opacity: 0 },
        animate: { y: 0, opacity: 1 },
        exit: { y: 24, opacity: 0 },
        transition: { duration: 0.2, ease: 'easeOut' as const },
      };
    }
    if (transitionType === 'push') {
      return {
        initial: { x: 20, opacity: 0 },
        animate: { x: 0, opacity: 1 },
        exit: { x: -20, opacity: 0 },
        transition: { duration: 0.18, ease: 'easeOut' as const },
      };
    }
    if (transitionType === 'push_back') {
      return {
        initial: { x: -20, opacity: 0 },
        animate: { x: 0, opacity: 1 },
        exit: { x: 20, opacity: 0 },
        transition: { duration: 0.18, ease: 'easeOut' as const },
      };
    }
    return {
      initial: { opacity: 0.96 },
      animate: { opacity: 1 },
      exit: { opacity: 0.96 },
      transition: { duration: 0.12 },
    };
  };

  const currentVariants = getVariants();

  if (currentScreen === 'auth') {
    return (
      <Suspense fallback={<ScreenSkeleton />}>
        <AuthScreen
          onLoginSuccess={(u) => {
            setCurrentUser(u);
            navigateTo('dashboard', 'none');
          }}
          onNavigate={navigateTo}
        />
      </Suspense>
    );
  }

  return (
    <div className="bg-surface text-on-surface font-body-md text-body-md selection:bg-primary-container selection:text-on-primary-container min-h-screen relative transition-colors duration-200">
      {!isFocusMode && (
        <Sidebar
          currentScreen={currentScreen}
          onNavigate={(screen) => {
            setMobileSidebarOpen(false);
            if (screen === 'cowork-equipo') {
              navigateTo('cowork-equipo', 'slide_up');
            } else {
              navigateTo(screen, 'none');
            }
          }}
          currentWorkspace={currentWorkspace}
          workspaces={workspaces}
          onSelectWorkspace={handleSelectWorkspace}
          onCreateWorkspace={handleCreateWorkspace}
          isCollapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          isMobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />
      )}

      <div
        className={
          isFocusMode
            ? 'pl-0 transition-all duration-200'
            : sidebarCollapsed
              ? 'pl-0 lg:pl-16 transition-all duration-200'
              : 'pl-0 lg:pl-64 transition-all duration-200'
        }
      >
        {!isFocusMode && (
          <Header
            onNavigate={(screen) => {
              if (screen === 'cowork-equipo') {
                navigateTo('cowork-equipo', 'slide_up');
              } else {
                navigateTo(screen, 'none');
              }
            }}
            searchTerm={globalSearch}
            onSearchChange={setGlobalSearch}
            currentWorkspace={currentWorkspace}
            advancedFilters={advancedFilters}
            onAdvancedFiltersChange={setAdvancedFilters}
            teamMembers={teamMembers}
            kanbanTasks={kanbanTasks}
            wsStatus={wsStatus}
            connectedPeersCount={connectedPeersCount}
            wsFeedEvents={wsFeedEvents}
            isSidebarCollapsed={sidebarCollapsed}
            onOpenMobileMenu={() => setMobileSidebarOpen(true)}
            currentUser={currentUser}
            onOpenCommandPalette={() => setShowCommandPalette(true)}
          />
        )}

        {isFocusMode && (
          <div className="fixed top-4 right-4 z-50 bg-surface-container-high/95 backdrop-blur-md px-4 py-2 rounded-xl shadow-2xl border border-primary/40 flex items-center gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-primary animate-ping"></span>
              <span className="font-semibold text-on-surface">Modo Focus Activo</span>
            </div>
            <Button size="sm" variant="primary" onClick={() => setIsFocusMode(false)}>
              Salir (Esc)
            </Button>
          </div>
        )}

        <main
          className={
            isFocusMode
              ? 'w-full pt-0 min-h-screen bg-surface-container-lowest text-on-surface overflow-x-hidden'
              : 'w-full pt-16 min-h-screen bg-surface-container-lowest text-on-surface overflow-x-hidden'
          }
        >
          <Suspense fallback={<ScreenSkeleton />}>
            <AnimatePresence mode="wait">
              <motion.div
                key={currentScreen}
                initial={currentVariants.initial}
                animate={currentVariants.animate}
                exit={currentVariants.exit}
                transition={currentVariants.transition}
                className="w-full"
              >
                {currentScreen === 'dashboard' && (
                  <DashboardScreen
                    onNavigate={(screen) => {
                      if (screen === 'cowork-equipo') {
                        navigateTo('cowork-equipo', 'slide_up');
                      } else if (screen === 'pizarron' || screen === 'kanban' || screen === 'agenda') {
                        navigateTo(screen, 'push');
                      } else {
                        navigateTo(screen, 'none');
                      }
                    }}
                    kanbanTasks={kanbanTasks}
                    calendarEvents={calendarEvents}
                    onQuickAssign={handleQuickAssign}
                    onCreateItem={handleCreateGenericItem}
                    onAddTask={handleAddTask}
                    onAddEvent={handleAddEvent}
                    onUpdateTask={handleUpdateTask}
                    onRestoreKanbanTasks={handleRestoreKanbanTasks}
                    onRestoreCalendarEvents={handleRestoreCalendarEvents}
                    onApplyTasksToKanban={handleApplyProposedTasks}
                    wsStatus={wsStatus}
                    connectedPeersCount={connectedPeersCount}
                    wsFeedEvents={wsFeedEvents}
                    onSimulateRemoteWSEvent={handleSimulateRemoteWSEvent}
                    isSidebarCollapsed={sidebarCollapsed}
                  />
                )}

                {currentScreen === 'kanban' && (
                  <KanbanScreen
                    onNavigate={(screen) => {
                      if (screen === 'cowork-equipo') {
                        navigateTo('cowork-equipo', 'slide_up');
                      } else {
                        navigateTo(screen, 'none');
                      }
                    }}
                    tasks={kanbanTasks}
                    teamMembers={teamMembers}
                    onAddTask={handleAddTask}
                    onDeleteTask={handleDeleteTask}
                    onUpdateTaskColumn={handleUpdateTaskColumn}
                    onReorderTasks={handleReorderTasks}
                    onUpdateTask={handleUpdateTask}
                    onAssignTask={handleAssignTask}
                    searchQuery={globalSearch}
                    advancedFilters={{
                      kanbanTag: advancedFilters.kanbanTag,
                      kanbanPriority: advancedFilters.kanbanPriority,
                      kanbanAssignee: advancedFilters.kanbanAssignee,
                    }}
                    isFocusMode={isFocusMode}
                    onToggleFocusMode={() => setIsFocusMode(!isFocusMode)}
                    wsStatus={wsStatus}
                    connectedPeersCount={connectedPeersCount}
                    onSimulateRemoteWSEvent={handleSimulateRemoteWSEvent}
                  />
                )}

                {currentScreen === 'agenda' && (
                  <AgendaScreen
                    onNavigate={(screen) => {
                      if (screen === 'cowork-equipo') {
                        navigateTo('cowork-equipo', 'slide_up');
                      } else {
                        navigateTo(screen, 'none');
                      }
                    }}
                    events={calendarEvents}
                    kanbanTasks={kanbanTasks}
                    onAddEvent={handleAddEvent}
                    onUpdateEvent={handleUpdateEvent}
                    onDeleteEvent={handleDeleteEvent}
                    onSyncEvents={handleReplaceCalendarEvents}
                    agendaDayFilter={advancedFilters.agendaDay}
                    searchQuery={globalSearch}
                  />
                )}

                {currentScreen === 'pizarron' && (
                  <PizarronScreen
                    onNavigate={(screen) => {
                      if (screen === 'asistente-ia') {
                        navigateTo('asistente-ia', 'push');
                      } else if (screen === 'cowork-equipo') {
                        navigateTo('cowork-equipo', 'slide_up');
                      } else {
                        navigateTo(screen, 'none');
                      }
                    }}
                    onAddEvent={handleAddEvent}
                    isFocusMode={isFocusMode}
                    onToggleFocusMode={() => setIsFocusMode(!isFocusMode)}
                  />
                )}

                {currentScreen === 'asistente-ia' && (
                  <AssistantScreen
                    onNavigate={(screen) => {
                      if (screen === 'kanban') {
                        navigateTo('kanban', 'push');
                      } else if (screen === 'cowork-equipo') {
                        navigateTo('cowork-equipo', 'slide_up');
                      } else {
                        navigateTo(screen, 'none');
                      }
                    }}
                    kanbanTasks={kanbanTasks}
                    calendarEvents={calendarEvents}
                    onAddTask={handleAddTask}
                    onAddEvent={handleAddEvent}
                    onUpdateTask={handleUpdateTask}
                    onApplyKanbanBoard={handleApplyProposedTasks}
                  />
                )}

                {currentScreen === 'mapas-mentales' && (
                  <MindmapScreen
                    onNavigate={(screen) => {
                      if (screen === 'cowork-equipo') {
                        navigateTo('cowork-equipo', 'slide_up');
                      } else {
                        navigateTo(screen, 'none');
                      }
                    }}
                  />
                )}

                {currentScreen === 'cowork-equipo' && (
                  <TeamScreen
                    onNavigate={(screen) => {
                      if (screen === 'dashboard') {
                        navigateTo('dashboard', 'push_back');
                      } else {
                        navigateTo(screen, 'none');
                      }
                    }}
                    teamMembers={teamMembers}
                    onInviteMember={handleInviteMember}
                    onUpdateMemberRole={handleUpdateMemberRole}
                    onRemoveMember={handleRemoveMember}
                  />
                )}

                {currentScreen === 'profile' && (
                  <ProfileScreen
                    user={currentUser}
                    onUpdateUser={handleUpdateCurrentUser}
                    onNavigate={navigateTo}
                    currentWorkspace={currentWorkspace}
                    teamMembersCount={teamMembers.length}
                  />
                )}

                {currentScreen === 'settings' && (
                  <SettingsScreen
                    user={currentUser}
                    onUpdateUser={handleUpdateCurrentUser}
                    onNavigate={navigateTo}
                    onLogout={() => navigateTo('auth', 'none')}
                  />
                )}

                {currentScreen === 'archivos' && (
                  <ArchivosScreen
                    onNavigate={(screen) => navigateTo(screen, 'none')}
                    tasks={kanbanTasks}
                    onAddAttachment={handleAddAttachmentToTask}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>
      </div>

      {/* Global Command Palette Modal (Cmd+K) */}
      <Modal
        open={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
        title="Paleta de Comandos"
        subtitle="Navega, crea tareas o cambia el tema al instante"
        icon="terminal"
        maxWidthClass="sm:max-w-xl"
      >
        <div className="space-y-3">
          <Input
            autoFocus
            leftIcon="search"
            placeholder="Buscar vista, acción o tema (ej. Kanban, Claro, Tarea)..."
            value={commandQuery}
            onChange={(e) => setCommandQuery(e.target.value)}
          />
          <div className="max-h-72 overflow-y-auto space-y-1">
            {commandItems.length === 0 ? (
              <EmptyState
                compact
                illustration="search"
                title="Sin resultados"
                description="No encontramos comandos que coincidan con tu búsqueda."
              />
            ) : (
              commandItems.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={item.action}
                  className="w-full px-3 py-2.5 rounded-xl text-left hover:bg-primary-container/50 text-on-surface flex items-center justify-between transition-colors group cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="material-symbols-outlined text-[19px] text-primary">
                      {item.icon}
                    </span>
                    <span className="text-[13px] font-semibold truncate">{item.label}</span>
                  </div>
                  <span className="nx-mono text-outline shrink-0">{item.category}</span>
                </button>
              ))
            )}
          </div>
        </div>
      </Modal>

      {/* Global New Task Modal (Cmd+N) */}
      <Modal
        open={showNewTaskModal}
        onClose={() => setShowNewTaskModal(false)}
        title="Nueva Tarea Global"
        subtitle="Creación rápida en la columna Por Hacer"
        icon="add_task"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowNewTaskModal(false)}>
              Cancelar
            </Button>
            <Button type="submit" form="global-new-task-form" variant="primary">
              Crear Tarea
            </Button>
          </>
        }
      >
        <form id="global-new-task-form" onSubmit={handleGlobalTaskSubmit} className="space-y-4">
          <Input
            label="Título de la Tarea"
            required
            autoFocus
            placeholder="ej. Refactorizar arquitectura de autenticación"
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
          />
          <Textarea
            label="Descripción"
            rows={3}
            placeholder="Detalles técnicos o requerimientos de la tarea..."
            value={newTaskDesc}
            onChange={(e) => setNewTaskDesc(e.target.value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Prioridad"
              value={newTaskPriority}
              onChange={(e) => setNewTaskPriority(e.target.value as any)}
              options={[
                { value: 'Urgente', label: 'Urgente' },
                { value: 'Alta', label: 'Alta' },
                { value: 'Media', label: 'Media' },
                { value: 'Normal', label: 'Normal' },
              ]}
            />
            <Select
              label="Asignatario"
              value={newTaskAssignee}
              onChange={(e) => setNewTaskAssignee(e.target.value)}
              options={teamMembers.map((m) => ({ value: m.name, label: m.name }))}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
