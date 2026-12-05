/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ScreenId, KanbanTask, TaskAttachment, CalendarEvent, TeamMember, Workspace, UserProfile } from './types';
import { getPresenceMeta } from './utils/presence';
import { taskWebSocketService, TaskWSEvent, TaskWSConnectionState } from './services/taskWebSocketService';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { DashboardScreen } from './screens/DashboardScreen';
import { KanbanScreen } from './screens/KanbanScreen';
import { AgendaScreen } from './screens/AgendaScreen';
import { PizarronScreen } from './screens/PizarronScreen';
import { AssistantScreen } from './screens/AssistantScreen';
import { MindmapScreen } from './screens/MindmapScreen';
import { TeamScreen } from './screens/TeamScreen';
import { AuthScreen } from './screens/AuthScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { ArchivosScreen } from './screens/ArchivosScreen';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<ScreenId>('dashboard');
  const [currentUser, setCurrentUser] = useState<UserProfile>({
    username: 'Juan Martínez',
    email: 'juan.martinez@nexusboard.io',
    avatarUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuD6wziO5qELSfTqQiU2W2hSCazNFp_zLZvKiNim7cYcZERuveuD5oeQ8tdzlemRoTChrhTnJZ-4MycE9HED8APHEb97fbgKxBYvGj0MUoLA8KUfzlXr2BVDwjWhS5kA-YKxkm3bf7yWVF39KaZa8yD7D7kzLoKoMCxx61JR6wMZOvW8Dbtzu9Roz4IY48VXYgpxla_TaLuleFElC3Q93f9VLobxSOSM8T5vO37VPa9pp-8G707WEBD0aA',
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
  const [appToast, setAppToast] = useState<{ id: string; message: string; type: 'success' | 'info' | 'warning' } | null>(null);
  const [wsStatus, setWsStatus] = useState<TaskWSConnectionState>('CONNECTING');
  const [connectedPeersCount, setConnectedPeersCount] = useState<number>(1);
  const [wsFeedEvents, setWsFeedEvents] = useState<TaskWSEvent[]>([]);

  const showAppToast = (message: string, type: 'success' | 'info' | 'warning' = 'success') => {
    setAppToast({ id: String(Date.now()), message, type });
    setTimeout(() => {
      setAppToast(null);
    }, 4500);
  };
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
        if (currentScreenRef.current === 'dashboard') {
          return;
        }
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

  const commandItems = [
    { label: 'Ir a Dashboard', icon: 'dashboard', action: () => { navigateTo('dashboard'); setShowCommandPalette(false); } },
    { label: 'Ir a Pizarrón', icon: 'draw', action: () => { navigateTo('pizarron'); setShowCommandPalette(false); } },
    { label: 'Ir a Kanban', icon: 'view_kanban', action: () => { navigateTo('kanban'); setShowCommandPalette(false); } },
    { label: 'Ir a Agenda', icon: 'calendar_month', action: () => { navigateTo('agenda'); setShowCommandPalette(false); } },
    { label: 'Ir a Mapas Mentales', icon: 'account_tree', action: () => { navigateTo('mapas-mentales'); setShowCommandPalette(false); } },
    { label: 'Ir a Archivos', icon: 'folder_open', action: () => { navigateTo('archivos'); setShowCommandPalette(false); } },
    { label: 'Ir a Cowork & Equipo', icon: 'groups', action: () => { navigateTo('cowork-equipo', 'slide_up'); setShowCommandPalette(false); } },
    { label: 'Crear Nueva Tarea (Cmd+N)', icon: 'add_task', action: () => { setShowCommandPalette(false); setShowNewTaskModal(true); } },
    { label: 'Asistente IA Nexus AI', icon: 'auto_awesome', action: () => { navigateTo('asistente-ia', 'push'); setShowCommandPalette(false); } },
    { label: 'Mi Perfil y Estadísticas', icon: 'person', action: () => { navigateTo('profile'); setShowCommandPalette(false); } },
    { label: 'Configuración General', icon: 'settings', action: () => { navigateTo('settings'); setShowCommandPalette(false); } },
  ].filter(item => item.label.toLowerCase().includes(commandQuery.toLowerCase()));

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
      dueDate: '31 Oct',
    });

    setNewTaskTitle('');
    setNewTaskDesc('');
    setShowNewTaskModal(false);
  };

  // Initial Kanban Tasks
  const [kanbanTasks, setKanbanTasks] = useState<KanbanTask[]>([
    {
      id: 'task-1',
      code: 'NEX-501',
      title: 'Autenticación OAuth 2.1 con PKCE',
      description: 'Implementar el flujo de autenticación seguro OAuth 2.1 con Proof Key for Code Exchange (PKCE) para clientes SPA y validación de tokens JWT en el backend.',
      column: 'todo',
      priority: 'Alta',
      tags: ['Backend', 'Seguridad'],
      subtasks: { completed: 2, total: 5 },
      dueDate: '28 Oct',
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
        {
          id: 'att-1',
          name: 'rfc6749-oauth-pkce-spec.pdf',
          size: '1.4 MB',
          type: 'pdf',
          uploadedAt: 'Hace 2 horas',
        },
        {
          id: 'att-2',
          name: 'auth-flow-architecture.png',
          size: '840 KB',
          type: 'image',
          uploadedAt: 'Ayer, 4:30 PM',
        },
      ],
      assignee: { name: 'Carlos Ramos', avatarLetter: 'C', avatarColor: '#8B5CF6' },
    },
    {
      id: 'task-2',
      code: 'NEX-504',
      title: 'Diseñar estados vacíos de vistas',
      description: 'Crear componentes visuales e ilustraciones en modo oscuro para los estados vacíos de Pizarrón, Kanban, Agenda y Búsqueda.',
      column: 'todo',
      priority: 'Media',
      tags: ['UI/UX', 'Diseño'],
      subtasks: { completed: 1, total: 3 },
      dueDate: '30 Oct',
      commentsCount: 3,
      comments: [
        {
          id: 'comm-2-1',
          authorName: 'María Gómez',
          avatarLetter: 'M',
          avatarColor: '#EC4899',
          text: 'Preparé las ilustraciones vectoriales para los estados vacíos de Kanban y Agenda en Figma con estilo cyberpunk sutil.',
          time: 'Ayer, 3:45 PM',
        },
        {
          id: 'comm-2-2',
          authorName: 'Juan Martínez',
          avatarLetter: 'J',
          avatarColor: '#3B82F6',
          text: 'Se ven increíbles María, asegúrate de exportarlas como SVG limpios sin estilos inline pesados.',
          time: 'Ayer, 4:10 PM',
        },
        {
          id: 'comm-2-3',
          authorName: 'Sarah Chen',
          avatarLetter: 'S',
          avatarColor: '#10B981',
          text: 'Podemos agregar una micro-animación en CSS para cuando aparezca el estado vacío.',
          time: 'Hoy, 9:00 AM',
        },
      ],
      attachmentsCount: 2,
      attachments: [
        {
          id: 'att-2-1',
          name: 'empty-states-illustrations.fig',
          size: '4.2 MB',
          type: 'figma',
          uploadedAt: 'Ayer, 3:30 PM',
        },
        {
          id: 'att-2-2',
          name: 'empty-kanban-preview.png',
          size: '620 KB',
          type: 'image',
          uploadedAt: 'Hoy, 8:45 AM',
        },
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
      dueDate: 'Mañana',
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
        {
          id: 'comm-3-2',
          authorName: 'Carlos Ramos',
          avatarLetter: 'C',
          avatarColor: '#8B5CF6',
          text: 'Probé en red local con 15 cursores simulados y el lag disminuyó a menos de 12ms. ¡Buen trabajo!',
          time: 'Hoy, 10:40 AM',
        },
        {
          id: 'comm-3-3',
          authorName: 'Sarah Chen',
          avatarLetter: 'S',
          avatarColor: '#10B981',
          text: 'Dejé adjunto el log de profiling de memoria de Chrome DevTools.',
          time: 'Hoy, 11:15 AM',
        },
      ],
      attachmentsCount: 1,
      attachments: [
        {
          id: 'att-3',
          name: 'cursor-interpolation-benchmarks.log',
          size: '180 KB',
          type: 'code',
          uploadedAt: 'Hoy, 9:15 AM',
        },
      ],
      assignee: { name: 'Juan Martínez', avatarLetter: 'J', avatarColor: '#3B82F6' },
    },
    {
      id: 'task-4',
      code: 'NEX-492',
      title: 'Sincronización bidireccional Google Calendar API',
      description: 'Sincronizar eventos de sprint y entregas de equipo en tiempo real mediante la API de Google Calendar v3 con webhooks push de Google Workspace.',
      column: 'in_progress',
      priority: 'Alta',
      tags: ['Integración', 'Google Workspace'],
      subtasks: { completed: 3, total: 4 },
      dueDate: '29 Oct',
      commentsCount: 2,
      comments: [
        {
          id: 'comm-4-1',
          authorName: 'Sarah Chen',
          avatarLetter: 'S',
          avatarColor: '#10B981',
          text: 'El webhook de Google Calendar ya recibe notificaciones push sincrónicas. Falta verificar el token de canal seguro.',
          time: 'Ayer, 5:10 PM',
        },
        {
          id: 'comm-4-2',
          authorName: 'Carlos Ramos',
          avatarLetter: 'C',
          avatarColor: '#8B5CF6',
          text: 'He configurado la variable de entorno para el Secret del webhook en el servidor.',
          time: 'Hoy, 9:30 AM',
        },
      ],
      attachmentsCount: 4,
      attachments: [
        {
          id: 'att-4',
          name: 'google-calendar-v3-schema.json',
          size: '64 KB',
          type: 'code',
          uploadedAt: 'Hace 3 días',
        },
        {
          id: 'att-5',
          name: 'oauth-scopes-consent-flow.pdf',
          size: '2.1 MB',
          type: 'pdf',
          uploadedAt: 'Hace 2 días',
        },
        {
          id: 'att-6',
          name: 'sync-webhook-contract.yaml',
          size: '42 KB',
          type: 'code',
          uploadedAt: 'Ayer, 11:20 AM',
        },
        {
          id: 'att-7',
          name: 'gcal-integration-mockups.fig',
          size: '8.5 MB',
          type: 'figma',
          uploadedAt: 'Hoy, 8:00 AM',
        },
      ],
      assignee: { name: 'Sarah Chen', avatarLetter: 'S', avatarColor: '#10B981' },
    },
    {
      id: 'task-5',
      code: 'NEX-475',
      title: 'Pipeline de tokens CSS automáticos desde Figma',
      description: 'Exportar automáticamente variables tipográficas y espaciales desde Figma Tokens Studio directamente al tema de Tailwind CSS.',
      column: 'review',
      priority: 'Media',
      tags: ['Design Ops'],
      subtasks: { completed: 5, total: 5 },
      approvalBadge: 'PR #156 Aprobado',
      commentsCount: 2,
      comments: [
        {
          id: 'comm-5-1',
          authorName: 'María Gómez',
          avatarLetter: 'M',
          avatarColor: '#EC4899',
          text: 'Todos los tokens de espaciado (space-xs a space-xl) y radio de bordes fueron sincronizados con Tailwind.',
          time: 'Hace 2 días',
        },
        {
          id: 'comm-5-2',
          authorName: 'Juan Martínez',
          avatarLetter: 'J',
          avatarColor: '#3B82F6',
          text: 'PR revisado y aprobado para el build de producción.',
          time: 'Ayer, 2:00 PM',
        },
      ],
      attachmentsCount: 2,
      attachments: [
        {
          id: 'att-8',
          name: 'nexus-design-tokens-v2.json',
          size: '120 KB',
          type: 'code',
          uploadedAt: 'Hace 4 días',
        },
        {
          id: 'att-9',
          name: 'color-palette-tokens.css',
          size: '45 KB',
          type: 'code',
          uploadedAt: 'Hace 2 días',
        },
      ],
      assignee: { name: 'María Gómez', avatarLetter: 'M', avatarColor: '#EC4899' },
    },
    {
      id: 'task-6',
      code: 'NEX-460',
      title: 'Clamp de límites en lienzo infinito',
      description: 'Evitar overflow de coordenadas de matriz espacial cuando el usuario aleja el zoom más allá del 15% o se desplaza fuera del viewport.',
      column: 'review',
      priority: 'Media',
      tags: ['Canvas Engine'],
      subtasks: { completed: 1, total: 2 },
      commentsCount: 2,
      comments: [
        {
          id: 'comm-6-1',
          authorName: 'Juan Martínez',
          avatarLetter: 'J',
          avatarColor: '#3B82F6',
          text: 'Añadí un bounding box elástico con amortiguación cúbica para cuando se alcanza el límite del lienzo.',
          time: 'Ayer, 6:15 PM',
        },
        {
          id: 'comm-6-2',
          authorName: 'Carlos Ramos',
          avatarLetter: 'C',
          avatarColor: '#8B5CF6',
          text: 'Funciona suave, sólo falta limitar el delta del wheel zoom en trackpads de Mac.',
          time: 'Hoy, 8:50 AM',
        },
      ],
      attachmentsCount: 1,
      attachments: [
        {
          id: 'att-6-1',
          name: 'canvas-bounds-math.pdf',
          size: '720 KB',
          type: 'pdf',
          uploadedAt: 'Ayer, 5:40 PM',
        },
      ],
      assignee: { name: 'Juan Martínez', avatarLetter: 'J', avatarColor: '#3B82F6' },
    },
    {
      id: 'task-7',
      code: 'NEX-430',
      title: 'Setup inicial de arquitectura CRDT con Yjs',
      description: 'Inicializar provider de WebRTC y WebSockets con tipado de Awareness para sincronizar cambios concurrentes sin colisiones.',
      column: 'done',
      priority: 'Normal',
      tags: ['Core', 'Arquitectura'],
      subtasks: { completed: 3, total: 3 },
      commentsCount: 2,
      comments: [
        {
          id: 'comm-7-1',
          authorName: 'Carlos Ramos',
          avatarLetter: 'C',
          avatarColor: '#8B5CF6',
          text: 'El protocolo CRDT ya resolvió 10,000 mutaciones simultáneas en el test unitario sin desincronización.',
          time: 'Hace 3 días',
        },
        {
          id: 'comm-7-2',
          authorName: 'Sarah Chen',
          avatarLetter: 'S',
          avatarColor: '#10B981',
          text: 'Implementación certificada para despliegue.',
          time: 'Hace 2 días',
        },
      ],
      attachmentsCount: 3,
      attachments: [
        {
          id: 'att-10',
          name: 'yjs-webrtc-provider-benchmark.pdf',
          size: '980 KB',
          type: 'pdf',
          uploadedAt: 'Hace 1 semana',
        },
        {
          id: 'att-11',
          name: 'crdt-conflict-resolution-tests.ts',
          size: '34 KB',
          type: 'code',
          uploadedAt: 'Hace 5 días',
        },
        {
          id: 'att-12',
          name: 'topology-mesh-diagram.svg',
          size: '510 KB',
          type: 'image',
          uploadedAt: 'Hace 3 días',
        },
      ],
      assignee: { name: 'Carlos Ramos', avatarLetter: 'C', avatarColor: '#8B5CF6' },
    },
    {
      id: 'task-8',
      code: 'NEX-412',
      title: 'Modo oscuro Deep Focus palette',
      description: 'Implementar gama cromática nocturna con contrastes certificados WCAG AAA y fondos OLED.',
      column: 'done',
      priority: 'Normal',
      tags: ['UI', 'Accesibilidad'],
      subtasks: { completed: 2, total: 2 },
      commentsCount: 1,
      comments: [
        {
          id: 'comm-8-1',
          authorName: 'María Gómez',
          avatarLetter: 'M',
          avatarColor: '#EC4899',
          text: 'Verificado con el analizador de contraste de WebAIM: ratio de 14.2:1 para texto primario.',
          time: 'Hace 1 semana',
        },
      ],
      attachmentsCount: 1,
      attachments: [
        {
          id: 'att-13',
          name: 'deep-focus-palette-preview.png',
          size: '1.2 MB',
          type: 'image',
          uploadedAt: 'Hace 2 semanas',
        },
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

  // WebSocket simulation connection & real-time event subscription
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
            showAppToast(
              `🔔 ${event.actorName} movió tu tarea asignada "${targetTask.code}: ${targetTask.title}" a "${colLabels[targetCol]}".`,
              'success'
            );
          } else {
            showAppToast(
              `⚡ WS Sync: ${event.actorName} movió ${targetTask.code} a "${colLabels[targetCol]}"`,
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
          showAppToast(
            `⚡ WS Sync: ${event.actorName} reasignó ${targetTask.code} a ${newAssignee.name}`,
            'info'
          );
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
        showAppToast(`⚡ WS Sync: ${event.actorName} creó la tarea ${created.code}`, 'info');
      }
    });

    return () => {
      unsubscribeStatus();
      unsubscribeEvents();
      taskWebSocketService.disconnect();
    };
  }, []);

  // Initial Calendar Events (Google Calendar API ready)
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([
    {
      id: 'event-1',
      title: 'Daily Standup de Sprint 42',
      time: '09:30 - 10:00',
      startTime: '09:30 AM',
      endTime: '10:00 AM',
      day: 24,
      type: 'google_calendar',
      source: 'google_calendar',
      calendarId: 'primary',
      externalId: 'gcal_evt_4201',
      syncState: 'synced',
      start: '2024-10-24T09:30:00-05:00',
      end: '2024-10-24T10:00:00-05:00',
      timeZone: 'GMT-5',
      conferenceLink: 'https://meet.google.com/nex-daily-42',
      hasMeet: true,
      ceremonyType: 'daily',
      categoryLabel: 'Google Meet',
      subtitle: 'Sincronización diaria de bloqueos y avances',
    },
    {
      id: 'event-2',
      title: 'Review API Schema',
      time: '10:00 - 11:00',
      startTime: '10:00 AM',
      endTime: '11:00 AM',
      day: 22,
      type: 'nexus_core',
      source: 'nexus_core',
      calendarId: 'sprint-42@nexusboard.io',
      syncState: 'local',
      start: '2024-10-22T10:00:00-05:00',
      end: '2024-10-22T11:00:00-05:00',
      timeZone: 'GMT-5',
      categoryLabel: 'Arquitectura',
      subtitle: 'Revisión de contratos GraphQL y PKCE',
    },
    {
      id: 'event-3',
      title: 'Sprint Review & Demo Pizarrón',
      time: '11:00 - 12:30',
      startTime: '11:00 AM',
      endTime: '12:30 PM',
      day: 24,
      type: 'nexus_core',
      source: 'nexus_core',
      calendarId: 'sprint-42@nexusboard.io',
      syncState: 'pending',
      start: '2024-10-24T11:00:00-05:00',
      end: '2024-10-24T12:30:00-05:00',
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
      day: 23,
      type: 'google_calendar',
      source: 'google_calendar',
      calendarId: 'primary',
      externalId: 'gcal_evt_4204',
      syncState: 'synced',
      start: '2024-10-23T12:00:00-05:00',
      end: '2024-10-23T13:00:00-05:00',
      timeZone: 'GMT-5',
      completed: true,
    },
    {
      id: 'event-5',
      title: 'Coworking: Brainstorming UX',
      time: '14:00 - 15:00',
      startTime: '02:00 PM',
      endTime: '03:00 PM',
      day: 24,
      type: 'team_session',
      source: 'team_session',
      calendarId: 'team@nexusboard.io',
      syncState: 'synced',
      externalId: 'gcal_evt_4205',
      start: '2024-10-24T14:00:00-05:00',
      end: '2024-10-24T15:00:00-05:00',
      timeZone: 'GMT-5',
      conferenceLink: 'https://meet.google.com/nex-ux-sync',
      hasMeet: true,
      subtitle: 'Sala Virtual Cowork #2',
    },
  ]);

  // Initial Team Members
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

  // Workspaces State
  const [workspaces, setWorkspaces] = useState<Workspace[]>([
    {
      id: 'ws-core',
      name: 'Core Product Lab',
      subtitle: 'Equipo Principal',
      iconLetter: 'C',
      iconBg: 'bg-primary-container text-on-primary-container',
      isCowork: true,
      badge: 'Cowork Activo',
    },
    {
      id: 'ws-personal',
      name: 'Espacio Personal & Portfolio',
      subtitle: 'Modo Solo • Privado (Sin Cowork)',
      iconLetter: 'P',
      iconBg: 'bg-emerald-500/20 text-emerald-300',
      isCowork: false,
      badge: 'Solo Focus',
    },
    {
      id: 'ws-devops',
      name: 'DevOps & Infra Cloud',
      subtitle: 'Clústeres Kubernetes & CI/CD',
      iconLetter: 'D',
      iconBg: 'bg-sky-500/20 text-sky-300',
      isCowork: true,
      badge: 'Infra Lab',
    },
  ]);
  const [currentWorkspace, setCurrentWorkspace] = useState<Workspace>(workspaces[0]);

  const handleSelectWorkspace = (ws: Workspace) => {
    setCurrentWorkspace(ws);
  };

  const handleCreateWorkspace = (newWs: Omit<Workspace, 'id'>) => {
    const created: Workspace = {
      ...newWs,
      id: `ws-${Date.now()}`,
    };
    setWorkspaces((prev) => [...prev, created]);
    setCurrentWorkspace(created);
  };

  // Navigation router with strict spec transitions
  const navigateTo = (target: ScreenId, forcedTransition?: 'none' | 'slide_up' | 'push' | 'push_back') => {
    let chosenTransition: 'none' | 'slide_up' | 'push' | 'push_back' = 'none';

    if (forcedTransition) {
      chosenTransition = forcedTransition;
    } else if (target === 'cowork-equipo') {
      chosenTransition = 'slide_up';
    } else if (currentScreen === 'cowork-equipo') {
      chosenTransition = 'push_back';
    } else {
      chosenTransition = 'none';
    }

    setTransitionType(chosenTransition);
    setCurrentScreen(target);
  };

  // Add Task
  const handleAddTask = (newTask: Omit<KanbanTask, 'id'>) => {
    const id = `task-${Date.now()}`;
    const createdTask: KanbanTask = {
      ...newTask,
      id,
    };
    setKanbanTasks((prev) => [...prev, createdTask]);

    const wsEvent = taskWebSocketService.emitTaskCreated(createdTask, {
      name: currentUser.username,
      avatarLetter: currentUser.avatarLetter.slice(0, 1),
      avatarColor: currentUser.avatarColor,
    });
    setWsFeedEvents((prev) => [wsEvent, ...prev].slice(0, 20));
  };

  // Update Task Column
  const handleUpdateTaskColumn = (taskId: string, column: KanbanTask['column']) => {
    const task = kanbanTasks.find((t) => t.id === taskId);
    if (task) {
      const isAssignedToCurrentUser = task.assignee.name.toLowerCase().includes('juan') || task.assignee.name === currentUser.username;
      const becameReviewOrDone = (column === 'review' || column === 'done') && task.column !== column;

      if (isAssignedToCurrentUser && becameReviewOrDone) {
        const statusLabel = column === 'review' ? 'En Review' : 'Completado';
        showAppToast(`🔔 Notificación: Tu tarea asignada "${task.code}: ${task.title}" pasó a "${statusLabel}".`, 'success');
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

  // Reorder & move Kanban task cleanly to a specific index within target column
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
        // Insert after the last task of targetColumn (or at end if empty)
        const lastTarget = targetColTasks[targetColTasks.length - 1];
        if (!lastTarget) return [...remaining, updatedTask];
        const insertPos = remaining.findIndex((t) => t.id === lastTarget.id) + 1;
        return [
          ...remaining.slice(0, insertPos),
          updatedTask,
          ...remaining.slice(insertPos),
        ];
      }

      const anchorTask = targetColTasks[clampedIdx];
      const insertPos = remaining.findIndex((t) => t.id === anchorTask.id);
      return [
        ...remaining.slice(0, insertPos),
        updatedTask,
        ...remaining.slice(insertPos),
      ];
    });
  };

  // Update Task (full object including attachments)
  const handleUpdateTask = (updatedTask: KanbanTask) => {
    const oldTask = kanbanTasks.find((t) => t.id === updatedTask.id);
    if (oldTask) {
      const isAssignedToCurrentUser = updatedTask.assignee.name.toLowerCase().includes('juan') || updatedTask.assignee.name === currentUser.username;
      const becameReviewOrDone = (updatedTask.column === 'review' || updatedTask.column === 'done') && oldTask.column !== updatedTask.column;

      if (isAssignedToCurrentUser && becameReviewOrDone) {
        const statusLabel = updatedTask.column === 'review' ? 'En Review' : 'Completado';
        showAppToast(`🔔 Notificación: Tu tarea asignada "${updatedTask.code}: ${updatedTask.title}" pasó a "${statusLabel}".`, 'success');
      }

      const wsEvent = taskWebSocketService.emitTaskUpdated(updatedTask, {
        name: currentUser.username,
        avatarLetter: currentUser.avatarLetter.slice(0, 1),
        avatarColor: currentUser.avatarColor,
      });
      setWsFeedEvents((prev) => [wsEvent, ...prev].slice(0, 20));
    }

    setKanbanTasks((prev) =>
      prev.map((t) => (t.id === updatedTask.id ? updatedTask : t))
    );
  };

  // Add Attachment to a Task (used by ArchivosScreen)
  const handleAddAttachmentToTask = (taskId: string, attachment: TaskAttachment) => {
    setKanbanTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const nextAttachments = [attachment, ...(t.attachments || [])];
        return {
          ...t,
          attachments: nextAttachments,
          attachmentsCount: nextAttachments.length,
        };
      })
    );
  };

  // Change Task Assignee (synced via WebSocket)
  const handleAssignTask = (taskId: string, assignee: KanbanTask['assignee']) => {
    const task = kanbanTasks.find((t) => t.id === taskId);
    if (!task) return;

    setKanbanTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, assignee } : t))
    );

    const wsEvent = taskWebSocketService.emitAssigneeChanged(task, assignee, {
      name: currentUser.username,
      avatarLetter: currentUser.avatarLetter.slice(0, 1),
      avatarColor: currentUser.avatarColor,
    });
    setWsFeedEvents((prev) => [wsEvent, ...prev].slice(0, 20));
  };

  // Quick Assign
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
        t.code === taskIdOrCode || t.id === taskIdOrCode
          ? {
              ...t,
              assignee: newAssignee,
            }
          : t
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

  // Add Calendar Event
  const handleAddEvent = (newEvent: Omit<CalendarEvent, 'id'>) => {
    const id = `event-${Date.now()}`;
    setCalendarEvents((prev) => [...prev, { ...newEvent, id }]);
  };

  // Update Calendar Event
  const handleUpdateEvent = (updatedEvent: CalendarEvent) => {
    setCalendarEvents((prev) =>
      prev.map((ev) => (ev.id === updatedEvent.id ? updatedEvent : ev))
    );
  };

  // Delete Calendar Event
  const handleDeleteEvent = (eventId: string) => {
    setCalendarEvents((prev) => prev.filter((ev) => ev.id !== eventId));
  };

  // Batch update Calendar Events (e.g. Google Calendar sync state transition)
  const handleReplaceCalendarEvents = (nextEvents: CalendarEvent[]) => {
    setCalendarEvents(nextEvents);
  };

  // Restore snapshots for Undo actions from AI Command Bar
  const handleRestoreKanbanTasks = (prevTasks: KanbanTask[]) => {
    setKanbanTasks(prevTasks);
    showAppToast('Acción revertida en el tablero Kanban.', 'info');
  };

  const handleRestoreCalendarEvents = (prevEvents: CalendarEvent[]) => {
    setCalendarEvents(prevEvents);
    showAppToast('Evento revertido en la Agenda.', 'info');
  };

  // Apply batch proposed tasks from AI Assistant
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
      dueDate: '31 Oct',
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

  // Team Member Invite
  const handleInviteMember = (email: string, role: TeamMember['role']) => {
    const name = email.split('@')[0].replace('.', ' ');
    const initials = name
      .split(' ')
      .map((w) => w[0]?.toUpperCase() || '')
      .join('')
      .slice(0, 2) || 'US';

    const newMember: TeamMember = {
      id: `mem-${Date.now()}`,
      name: name.charAt(0).toUpperCase() + name.slice(1),
      email,
      role,
      avatarLetter: initials,
      avatarColor: '#3B82F6',
      statusText: 'Invitado recientemente',
      statusType: 'recent',
    };
    setTeamMembers((prev) => [...prev, newMember]);
  };

  // Update Member Role
  const handleUpdateMemberRole = (id: string, role: TeamMember['role']) => {
    setTeamMembers((prev) =>
      prev.map((m) => (m.id === id ? { ...m, role } : m))
    );
  };

  // Remove Team Member (non-owner)
  const handleRemoveMember = (id: string) => {
    setTeamMembers((prev) =>
      prev.filter((m) => m.id !== id || m.role === 'owner' || m.isCurrentUser)
    );
  };

  // Update Current User Profile and sync team entry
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

  // Helper for generic item creation from dashboard
  const handleCreateGenericItem = (type: string, title: string) => {
    if (type === 'task') {
      handleAddTask({
        code: `NEX-${Math.floor(100 + Math.random() * 900)}`,
        title,
        column: 'todo',
        priority: 'Alta',
        tags: ['General'],
        subtasks: { completed: 0, total: 2 },
        assignee: { name: 'Juan Martínez', avatarLetter: 'J', avatarColor: '#3B82F6' },
        dueDate: '30 Oct',
      });
    } else if (type === 'event') {
      handleAddEvent({
        title,
        time: '11:00 - 12:00',
        startTime: '11:00 AM',
        endTime: '12:00 PM',
        day: 24,
        type: 'nexus_core',
      });
    }
  };

  // Animation variants per navigation spec
  const getVariants = () => {
    if (transitionType === 'slide_up') {
      return {
        initial: { y: '100%', opacity: 0 },
        animate: { y: 0, opacity: 1 },
        exit: { y: '100%', opacity: 0 },
        transition: { type: 'spring' as const, damping: 28, stiffness: 220 },
      };
    }
    if (transitionType === 'push') {
      return {
        initial: { x: 30, opacity: 0 },
        animate: { x: 0, opacity: 1 },
        exit: { x: -30, opacity: 0 },
        transition: { duration: 0.22, ease: 'easeOut' as const },
      };
    }
    if (transitionType === 'push_back') {
      return {
        initial: { x: -30, opacity: 0 },
        animate: { x: 0, opacity: 1 },
        exit: { x: 30, opacity: 0 },
        transition: { duration: 0.22, ease: 'easeOut' as const },
      };
    }
    // none transition
    return {
      initial: { opacity: 1 },
      animate: { opacity: 1 },
      exit: { opacity: 1 },
      transition: { duration: 0 },
    };
  };

  const currentVariants = getVariants();

  if (currentScreen === 'auth') {
    return (
      <AuthScreen
        onLoginSuccess={(u) => {
          setCurrentUser(u);
          navigateTo('dashboard', 'none');
        }}
        onNavigate={navigateTo}
      />
    );
  }

  return (
    <div className="bg-surface text-on-surface font-body-md text-body-md selection:bg-primary-container selection:text-on-primary-container min-h-screen relative">
      {/* Global Fixed Sidebar Navigation */}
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

      {/* Main Content Area */}
      <div
        className={
          isFocusMode
            ? 'pl-0 transition-all duration-200'
            : sidebarCollapsed
              ? 'pl-0 lg:pl-16 transition-all duration-200'
              : 'pl-0 lg:pl-64 transition-all duration-200'
        }
      >
        {/* Global Fixed Header */}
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
          />
        )}

        {/* Floating Focus Mode Exit Pill */}
        {isFocusMode && (
          <div className="fixed top-4 right-4 z-50 bg-surface-container-high/95 backdrop-blur-md px-4 py-2 rounded-2xl shadow-2xl border border-primary/40 flex items-center gap-3 animate-fade-in text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-primary animate-ping"></span>
              <span className="font-semibold text-on-surface">Modo Focus Activo (Pantalla Completa)</span>
            </div>
            <button
              type="button"
              onClick={() => setIsFocusMode(false)}
              className="px-3 py-1.5 rounded-xl bg-primary text-on-primary font-bold hover:opacity-90 transition-opacity shadow"
            >
              Salir de Modo Focus (Esc)
            </button>
          </div>
        )}

        {/* Global Notification Toast Alert */}
        {appToast && (
          <div className="fixed top-20 right-6 z-[110] bg-surface-container-high/95 backdrop-blur-md px-4 py-3 rounded-2xl shadow-2xl border border-primary/50 flex items-center gap-3 animate-fade-in text-xs max-w-sm">
            <span className="material-symbols-outlined text-[20px] text-primary shrink-0">notifications_active</span>
            <p className="font-semibold text-on-surface leading-tight">{appToast.message}</p>
            <button
              type="button"
              onClick={() => setAppToast(null)}
              className="text-outline hover:text-on-surface ml-auto shrink-0"
            >
              ✕
            </button>
          </div>
        )}

        {/* Dynamic Screen Viewport with transitions */}
        <main className={isFocusMode ? 'w-full pt-0 min-h-screen bg-surface-container-lowest text-on-surface overflow-x-hidden' : 'w-full pt-16 min-h-screen bg-surface-container-lowest text-on-surface overflow-x-hidden'}>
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
        </main>
      </div>

      {/* Command Palette Modal (Cmd+K) */}
      {showCommandPalette && (
        <div className="fixed inset-0 z-[100] bg-surface-container-lowest/80 backdrop-blur-md flex items-start justify-center pt-24 p-4 animate-fade-in" onClick={() => setShowCommandPalette(false)}>
          <div className="w-full max-w-xl bg-surface-container-low rounded-2xl shadow-2xl border border-outline-variant/30 overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="px-4 py-3.5 border-b border-outline-variant/20 flex items-center gap-3 bg-surface-container-lowest">
              <span className="material-symbols-outlined text-primary text-[20px]">terminal</span>
              <input
                autoFocus
                type="text"
                placeholder="Escribe un comando o busca una vista (ej. Kanban, Pizarrón)..."
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                className="w-full bg-transparent text-on-surface placeholder:text-outline outline-none font-body-md text-sm"
              />
              <span className="px-1.5 py-0.5 rounded bg-surface-container-high text-outline text-[10px] font-mono">ESC</span>
            </div>

            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {commandItems.length === 0 ? (
                <div className="py-8 text-center text-outline text-xs">No se encontraron comandos o vistas.</div>
              ) : (
                commandItems.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={item.action}
                    className="w-full p-2.5 rounded-xl text-left hover:bg-primary-container/20 text-on-surface flex items-center justify-between transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-[18px] text-primary group-hover:scale-110 transition-transform">{item.icon}</span>
                      <span className="text-xs font-semibold">{item.label}</span>
                    </div>
                    <span className="text-[10px] font-mono text-outline opacity-60 group-hover:opacity-100">Seleccionar</span>
                  </button>
                ))
              )}
            </div>

            <div className="px-4 py-2 bg-surface-container-lowest border-t border-outline-variant/15 flex items-center justify-between text-[11px] text-outline">
              <span>Usa Cmd+K para abrir/cerrar</span>
              <span className="text-primary font-medium">Nexus Command Mesh</span>
            </div>
          </div>
        </div>
      )}

      {/* Global New Task Modal (Cmd+N) */}
      {showNewTaskModal && (
        <div className="fixed inset-0 z-[100] bg-surface-container-lowest/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in" onClick={() => setShowNewTaskModal(false)}>
          <div className="w-full max-w-lg bg-surface-container-low rounded-2xl shadow-2xl border border-outline-variant/30 p-6 flex flex-col gap-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center font-bold">
                  +
                </span>
                <div>
                  <h3 className="font-headline-md text-title-md text-on-surface font-semibold">
                    Nueva Tarea Global (Cmd+N)
                  </h3>
                  <p className="text-xs text-outline">Creación rápida de ticket en la columna Pendiente</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNewTaskModal(false)}
                className="text-outline hover:text-on-surface p-1.5 rounded-lg hover:bg-surface-container"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleGlobalTaskSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="font-label-sm text-label-sm uppercase text-outline font-semibold">Título de la Tarea</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="ej. Refactorizar arquitectura de autenticación"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  className="w-full bg-surface-container-lowest text-on-surface px-3 py-2.5 rounded-xl border border-outline-variant/30 focus:border-primary outline-none text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-label-sm text-label-sm uppercase text-outline font-semibold">Descripción</label>
                <textarea
                  rows={3}
                  placeholder="Detalles técnicos o requerimientos de la tarea..."
                  value={newTaskDesc}
                  onChange={(e) => setNewTaskDesc(e.target.value)}
                  className="w-full bg-surface-container-lowest text-on-surface px-3 py-2.5 rounded-xl border border-outline-variant/30 focus:border-primary outline-none text-sm resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-label-sm text-label-sm uppercase text-outline font-semibold">Prioridad</label>
                  <select
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value as any)}
                    className="w-full bg-surface-container-lowest text-on-surface px-3 py-2.5 rounded-xl border border-outline-variant/30 focus:border-primary outline-none text-xs"
                  >
                    <option value="Urgente">Urgente</option>
                    <option value="Alta">Alta</option>
                    <option value="Media">Media</option>
                    <option value="Normal">Normal</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="font-label-sm text-label-sm uppercase text-outline font-semibold">Asignatario</label>
                  <select
                    value={newTaskAssignee}
                    onChange={(e) => setNewTaskAssignee(e.target.value)}
                    className="w-full bg-surface-container-lowest text-on-surface px-3 py-2.5 rounded-xl border border-outline-variant/30 focus:border-primary outline-none text-xs"
                  >
                    <option value="Carlos Ramos">Carlos Ramos</option>
                    <option value="María Gómez">María Gómez</option>
                    <option value="Juan Martínez">Juan Martínez</option>
                    <option value="Sarah Chen">Sarah Chen</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setShowNewTaskModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface hover:bg-surface-container-highest text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-fixed hover:text-on-primary-fixed shadow-md"
                >
                  Crear Tarea
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
