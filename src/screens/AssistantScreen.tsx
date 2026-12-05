import React, { useState } from 'react';
import { ScreenId, KanbanTask } from '../types';

interface AssistantScreenProps {
  onNavigate: (screen: ScreenId) => void;
  onApplyKanbanBoard?: (tasks: Partial<KanbanTask>[]) => void;
}

interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  time: string;
  hasPreview?: boolean;
  meta?: string;
}

export const AssistantScreen: React.FC<AssistantScreenProps> = ({
  onNavigate,
  onApplyKanbanBoard,
}) => {
  const [selectedModel, setSelectedModel] = useState<'claude' | 'gpt4o' | 'local'>('claude');
  const [inputText, setInputText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      sender: 'user',
      text: 'Crea un tablero Kanban con 4 columnas y 5 tareas para la fase de arquitectura del sistema.',
      time: '10:42 AM',
    },
    {
      id: '2',
      sender: 'ai',
      text: '¡Entendido! He diseñado la estructura del tablero Kanban optimizada para la fase de arquitectura, distribuyendo las prioridades y estimaciones de esfuerzo según el backlog del sprint.',
      time: '10:42 AM',
      hasPreview: true,
      meta: 'Generación Completada • 0.84s',
    },
    {
      id: '3',
      sender: 'user',
      text: '¿Puedes añadir estimaciones de tiempo a cada tarjeta?',
      time: '10:43 AM',
    },
    {
      id: '4',
      sender: 'ai',
      text: '¡Actualizado de inmediato! He recalculado la capacidad y sumado los tiempos estimados a cada tarjeta visual, con un total acumulado de 35 horas. He sincronizado la previsualización superior con estos nuevos parámetros.',
      time: '10:43 AM',
      meta: 'Autoguardado en workspace • Hash #NB-ARC-892',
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
      assignee: { name: 'Juan Martínez', avatarLetter: 'J', avatarColor: '#3B82F6' },
    },
    {
      code: 'NEX-302',
      title: 'Benchmark de latencia Sync',
      column: 'todo',
      priority: 'Media',
      tags: ['Performance'],
      timeEstimate: '4h',
      subtasks: { completed: 0, total: 2 },
      assignee: { name: 'Carlos Ramos', avatarLetter: 'C', avatarColor: '#8B5CF6' },
    },
    {
      code: 'NEX-303',
      title: 'Setup de WebSockets CRDT',
      column: 'in_progress',
      priority: 'Urgente',
      tags: ['Realtime'],
      timeEstimate: '12h',
      subtasks: { completed: 1, total: 4 },
      assignee: { name: 'María Gómez', avatarLetter: 'M', avatarColor: '#EC4899' },
    },
    {
      code: 'NEX-304',
      title: 'Mapeo de endpoints GraphQL',
      column: 'review',
      priority: 'Media',
      tags: ['API Schema'],
      timeEstimate: '5h',
      subtasks: { completed: 2, total: 2 },
      assignee: { name: 'Sarah Chen', avatarLetter: 'S', avatarColor: '#10B981' },
    },
    {
      code: 'NEX-305',
      title: 'Definición de modelos C4',
      column: 'done',
      priority: 'Normal',
      tags: ['Docu'],
      timeEstimate: '8h',
      subtasks: { completed: 3, total: 3 },
      assignee: { name: 'Juan Martínez', avatarLetter: 'J', avatarColor: '#3B82F6' },
    },
  ];

  const handleSendMessage = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim()) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      sender: 'user',
      text: inputText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    const prompt = inputText;
    setInputText('');
    setIsGenerating(true);

    setTimeout(() => {
      let aiResponseText = `Procesé tu solicitud "${prompt}". He analizado el grafo de dependencias de NexusBoard y actualizado los diagramas contextuales.`;
      if (prompt.toLowerCase().includes('kanban')) {
        aiResponseText = `He recalculado el tablero y optimizado la carga de trabajo del sprint. Las 5 tareas de arquitectura están listas para desplegarse.`;
      } else if (prompt.toLowerCase().includes('resumen')) {
        aiResponseText = `Minuta del día generada: 4 hitos cubiertos, 1 bloqueo en auth resuelto temporalmente y sincronización de WebSockets programada a 60 FPS.`;
      } else if (prompt.toLowerCase().includes('mindmap')) {
        aiResponseText = `Se han añadido 4 ramas conceptuales adicionales en el módulo de Mapas Mentales.`;
      }

      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: aiResponseText,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        meta: 'Generación Completada • Inferencia 128 tok/s',
      };
      setMessages((prev) => [...prev, aiMsg]);
      setIsGenerating(false);
    }, 800);
  };

  const handleApplyToKanban = () => {
    if (onApplyKanbanBoard) {
      onApplyKanbanBoard(proposedTasks);
    }
    onNavigate('kanban');
  };

  return (
    <div className="flex flex-col w-full pb-16">
      <div className="relative w-full p-3.5 sm:p-space-lg flex flex-col gap-4 sm:gap-space-lg">
        {/* Ambient Glow Backdrops */}
        <div className="absolute -top-24 right-1/4 w-96 h-96 bg-primary-container/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute top-1/2 left-10 w-80 h-80 bg-tertiary-container/10 rounded-full blur-3xl pointer-events-none"></div>

        {/* Top Workspace Status Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-md bg-surface-container-low/80 backdrop-blur-md p-3.5 sm:p-space-md rounded-xl shadow-md border border-outline-variant/15">
          <div className="flex items-center gap-3 sm:gap-space-md min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-primary-container to-secondary-container flex items-center justify-center text-on-primary shadow-lg shadow-primary-container/20 shrink-0">
              <span className="material-symbols-outlined text-[22px]">smart_toy</span>
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex flex-wrap items-center gap-space-xs">
                <h1 className="font-headline-md text-title-md text-on-surface tracking-tight font-semibold">
                  Nexus AI Copilot
                </h1>
                <span className="px-space-xs py-0.5 rounded-full bg-tertiary-container text-on-tertiary-container font-label-sm text-label-sm flex items-center gap-1 font-semibold whitespace-nowrap shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-tertiary animate-ping"></span>
                  Deep Focus Engine v4.5 Activo
                </span>
              </div>
              <p className="font-body-md text-code-sm text-outline">
                Orquestador de agentes autónomos, síntesis contextual y generación de artefactos espaciales
              </p>
            </div>
          </div>

          {/* Model Switcher & Control Pills */}
          <div className="flex items-center gap-space-xs max-w-full">
            <div className="flex items-center bg-surface-container-highest p-1 rounded-lg border border-outline-variant/20 overflow-x-auto max-w-full">
              <button
                className={`px-space-sm py-1 rounded font-label-md text-label-md font-semibold flex items-center gap-1 transition-all whitespace-nowrap shrink-0 ${
                  selectedModel === 'claude'
                    ? 'bg-surface-container text-primary shadow-sm'
                    : 'text-outline hover:text-on-surface'
                }`}
                type="button"
                onClick={() => setSelectedModel('claude')}
              >
                <span className="material-symbols-outlined text-[15px]">neurology</span>
                Claude 3.5 Sonnet
              </button>
              <button
                className={`px-space-sm py-1 rounded font-label-md text-label-md flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                  selectedModel === 'gpt4o'
                    ? 'bg-surface-container text-primary shadow-sm font-semibold'
                    : 'text-outline hover:text-on-surface'
                }`}
                type="button"
                onClick={() => setSelectedModel('gpt4o')}
              >
                <span className="material-symbols-outlined text-[15px]">bolt</span>
                GPT-4o Omniflow
              </button>
              <button
                className={`px-space-sm py-1 rounded font-label-md text-label-md flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                  selectedModel === 'local'
                    ? 'bg-surface-container text-primary shadow-sm font-semibold'
                    : 'text-outline hover:text-on-surface'
                }`}
                type="button"
                onClick={() => setSelectedModel('local')}
              >
                <span className="material-symbols-outlined text-[15px]">arrow_upload_ready</span>
                Nexus Core Local
              </button>
            </div>
            <button
              className="w-8 h-8 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant flex items-center justify-center transition-colors border border-outline-variant/20 shrink-0"
              title="Ajustes de Inferencia"
              type="button"
            >
              <span className="material-symbols-outlined text-[18px]">tune</span>
            </button>
          </div>
        </div>

        {/* 2-Column Split Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-space-lg items-start">
          {/* Left Column: Main Interactive Conversation Stream (8 cols) */}
          <div className="lg:col-span-8 flex flex-col gap-space-lg">
            {/* Conversation Thread Card */}
            <div className="flex flex-col gap-space-lg bg-surface-container/60 backdrop-blur-xl p-3.5 sm:p-space-lg rounded-xl shadow-xl min-h-[420px] sm:min-h-[520px] border border-outline-variant/15">
              {/* Context Overline Indicator */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-space-xs border-b border-outline-variant/10">
                <div className="flex items-center gap-space-xs min-w-0">
                  <span className="material-symbols-outlined text-outline text-[16px] shrink-0">history</span>
                  <span className="font-label-sm text-label-sm uppercase tracking-wider text-outline font-semibold truncate">
                    Hilo de Trabajo: Fase 2 - Arquitectura NexusBoard Core
                  </span>
                </div>
                <span className="font-code-sm text-code-sm text-outline">
                  Contexto: 14.8k tokens cargados (92% disponible)
                </span>
              </div>

              {/* Message History */}
              {messages.map((msg) => (
                <div key={msg.id} className="w-full">
                  {msg.sender === 'user' ? (
                    <div className="flex items-start justify-end gap-space-sm">
                      <div className="flex flex-col items-end max-w-xl">
                        <div className="flex items-center gap-space-xs mb-1">
                          <span className="font-label-sm text-label-sm text-outline">Tú</span>
                          <span className="font-code-sm text-code-sm text-outline/70">{msg.time}</span>
                        </div>
                        <div className="p-space-md rounded-2xl rounded-tr-none bg-surface-container-highest text-on-surface font-body-md text-body-md shadow-md border border-outline-variant/15">
                          {msg.text}
                        </div>
                      </div>
                      <div className="w-8 h-8 rounded-full bg-secondary-container flex items-center justify-center text-on-secondary font-label-md text-label-md font-bold mt-1 shadow-sm">
                        TÚ
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-space-sm">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-primary-container to-tertiary-container flex items-center justify-center text-on-primary-container shadow-md shadow-primary-container/30 mt-1">
                        <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
                      </div>
                      <div className="flex flex-col gap-space-md max-w-full flex-1">
                        <div className="flex items-center gap-space-xs">
                          <span className="font-label-md text-label-md font-semibold text-primary">Nexus AI</span>
                          {msg.meta && (
                            <span className="px-space-xs py-0.2 rounded bg-surface-container-high text-tertiary font-code-sm text-code-sm">
                              {msg.meta}
                            </span>
                          )}
                          <span className="font-code-sm text-code-sm text-outline/70">{msg.time}</span>
                        </div>

                        {/* AI Natural Language Response */}
                        <div className="p-space-md rounded-2xl rounded-tl-none bg-surface-container-low text-on-surface font-body-md text-body-md shadow-inner flex flex-col gap-space-xs border border-outline-variant/15">
                          <p>{msg.text}</p>

                          {/* Accordion: Reasoning trace */}
                          <div className="mt-space-xs p-space-xs rounded bg-surface-container-lowest/60 text-outline font-code-sm text-code-sm flex items-center justify-between border border-outline-variant/10">
                            <span className="flex items-center gap-1">
                              <span className="material-symbols-outlined text-[14px] text-tertiary">check_circle</span>
                              Razonamiento: Mapeo de dependencias de flujo CRDT y WebSockets pre-configurados.
                            </span>
                            <button className="hover:text-on-surface transition-colors flex items-center gap-0.5">
                              Detalles <span className="material-symbols-outlined text-[14px]">expand_more</span>
                            </button>
                          </div>
                        </div>

                        {/* Interactive Preview Card: Kanban Artifact */}
                        {msg.hasPreview && (
                          <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-2xl relative overflow-hidden flex flex-col gap-space-md border border-outline-variant/20">
                            <div className="absolute -top-12 -right-12 w-48 h-48 bg-primary/10 rounded-full blur-2xl pointer-events-none"></div>

                            {/* Preview Header Bar */}
                            <div className="flex items-center justify-between pb-space-xs border-b border-outline-variant/10">
                              <div className="flex items-center gap-space-sm">
                                <div className="w-7 h-7 rounded-lg bg-surface-container-high flex items-center justify-center text-primary">
                                  <span className="material-symbols-outlined text-[18px]">view_kanban</span>
                                </div>
                                <div>
                                  <h4 className="font-title-md text-title-md text-on-surface font-semibold">
                                    Tablero Propuesto: Arquitectura NexusBoard Core
                                  </h4>
                                  <p className="font-body-md text-code-sm text-outline">
                                    Espacio asignado: Core Product Lab • 4 Columnas • 5 Tarjetas
                                  </p>
                                </div>
                              </div>
                              <span className="px-space-xs py-0.5 rounded bg-surface-container-high text-primary font-code-sm text-code-sm uppercase tracking-wider font-semibold">
                                Previsualización Live
                              </span>
                            </div>

                            {/* Mini Kanban Board Mockup (4 Columns) */}
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-space-sm">
                              {/* Col 1: Por Hacer */}
                              <div className="bg-surface-container-low p-space-sm rounded-lg flex flex-col gap-space-xs border border-outline-variant/10">
                                <div className="flex items-center justify-between pb-1">
                                  <span className="font-label-sm text-label-sm uppercase tracking-wide text-outline font-semibold">
                                    Por Hacer
                                  </span>
                                  <span className="w-5 h-5 rounded-full bg-surface-container-high text-outline text-code-sm font-code-sm flex items-center justify-center font-bold">
                                    2
                                  </span>
                                </div>
                                <div className="bg-surface-container p-space-xs rounded shadow-sm flex flex-col gap-1">
                                  <span className="font-label-md text-label-md text-on-surface font-medium leading-tight">
                                    Diseño de schema de datos
                                  </span>
                                  <div className="flex items-center justify-between mt-1">
                                    <span className="px-1.5 py-0.5 rounded bg-secondary-container text-on-secondary-container font-code-sm text-code-sm">
                                      PostgreSQL
                                    </span>
                                    <span className="font-code-sm text-code-sm text-outline flex items-center gap-0.5">
                                      <span className="material-symbols-outlined text-[12px]">schedule</span> 6h
                                    </span>
                                  </div>
                                </div>
                                <div className="bg-surface-container p-space-xs rounded shadow-sm flex flex-col gap-1">
                                  <span className="font-label-md text-label-md text-on-surface font-medium leading-tight">
                                    Benchmark de latencia Sync
                                  </span>
                                  <div className="flex items-center justify-between mt-1">
                                    <span className="px-1.5 py-0.5 rounded bg-surface-container-highest text-outline font-code-sm text-code-sm">
                                      Performance
                                    </span>
                                    <span className="font-code-sm text-code-sm text-outline flex items-center gap-0.5">
                                      <span className="material-symbols-outlined text-[12px]">schedule</span> 4h
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Col 2: En Proceso */}
                              <div className="bg-surface-container-low p-space-sm rounded-lg flex flex-col gap-space-xs border border-outline-variant/10">
                                <div className="flex items-center justify-between pb-1">
                                  <span className="font-label-sm text-label-sm uppercase tracking-wide text-primary font-semibold">
                                    En Proceso
                                  </span>
                                  <span className="w-5 h-5 rounded-full bg-primary/20 text-primary text-code-sm font-code-sm flex items-center justify-center font-bold">
                                    1
                                  </span>
                                </div>
                                <div className="bg-surface-container p-space-xs rounded shadow-sm flex flex-col gap-1">
                                  <span className="font-label-md text-label-md text-on-surface font-medium leading-tight">
                                    Setup de WebSockets CRDT
                                  </span>
                                  <div className="flex items-center justify-between mt-1">
                                    <span className="px-1.5 py-0.5 rounded bg-primary-container text-on-primary-container font-code-sm text-code-sm font-semibold">
                                      Realtime
                                    </span>
                                    <span className="font-code-sm text-code-sm text-outline flex items-center gap-0.5">
                                      <span className="material-symbols-outlined text-[12px]">schedule</span> 12h
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Col 3: En Review */}
                              <div className="bg-surface-container-low p-space-sm rounded-lg flex flex-col gap-space-xs border border-outline-variant/10">
                                <div className="flex items-center justify-between pb-1">
                                  <span className="font-label-sm text-label-sm uppercase tracking-wide text-outline font-semibold">
                                    En Review
                                  </span>
                                  <span className="w-5 h-5 rounded-full bg-surface-container-high text-outline text-code-sm font-code-sm flex items-center justify-center font-bold">
                                    1
                                  </span>
                                </div>
                                <div className="bg-surface-container p-space-xs rounded shadow-sm flex flex-col gap-1">
                                  <span className="font-label-md text-label-md text-on-surface font-medium leading-tight">
                                    Mapeo de endpoints GraphQL
                                  </span>
                                  <div className="flex items-center justify-between mt-1">
                                    <span className="px-1.5 py-0.5 rounded bg-surface-container-highest text-outline font-code-sm text-code-sm">
                                      API Schema
                                    </span>
                                    <span className="font-code-sm text-code-sm text-outline flex items-center gap-0.5">
                                      <span className="material-symbols-outlined text-[12px]">schedule</span> 5h
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Col 4: Listo */}
                              <div className="bg-surface-container-low p-space-sm rounded-lg flex flex-col gap-space-xs border border-outline-variant/10">
                                <div className="flex items-center justify-between pb-1">
                                  <span className="font-label-sm text-label-sm uppercase tracking-wide text-tertiary font-semibold">
                                    Listo
                                  </span>
                                  <span className="w-5 h-5 rounded-full bg-tertiary-container/30 text-tertiary text-code-sm font-code-sm flex items-center justify-center font-bold">
                                    1
                                  </span>
                                </div>
                                <div className="bg-surface-container p-space-xs rounded shadow-sm flex flex-col gap-1">
                                  <span className="font-label-md text-label-md text-on-surface font-medium leading-tight">
                                    Definición de modelos C4
                                  </span>
                                  <div className="flex items-center justify-between mt-1">
                                    <span className="px-1.5 py-0.5 rounded bg-tertiary-container text-on-tertiary-container font-code-sm text-code-sm font-semibold">
                                      Docu
                                    </span>
                                    <span className="font-code-sm text-code-sm text-outline flex items-center gap-0.5">
                                      <span className="material-symbols-outlined text-[12px]">schedule</span> 8h
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Preview Actions Call to Action */}
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-space-sm pt-space-xs bg-surface-container-low/50 p-space-sm rounded-lg border border-outline-variant/10">
                              <div className="flex items-center gap-space-xs text-outline font-code-sm text-code-sm">
                                <span className="material-symbols-outlined text-[16px] text-tertiary">check</span>
                                Total estimado del tablero: 35 horas de ingeniería
                              </div>
                              <div className="flex items-center gap-space-xs w-full sm:w-auto">
                                <button
                                  className="flex-1 sm:flex-none px-space-md py-2 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-label-md text-label-md font-semibold transition-colors flex items-center justify-center gap-1 shadow-sm border border-outline-variant/20"
                                  type="button"
                                  onClick={() => setShowEditModal(true)}
                                >
                                  <span className="material-symbols-outlined text-[16px]">edit_note</span>
                                  Editar antes de insertar
                                </button>
                                <button
                                  className="flex-1 sm:flex-none px-space-md py-2 rounded-lg bg-gradient-to-r from-primary-container via-primary-container to-secondary-container text-on-primary-container hover:shadow-[0_0_20px_rgba(128,131,255,0.45)] hover:text-white transition-all font-label-md text-label-md font-semibold flex items-center justify-center gap-1 shadow-md active:scale-95"
                                  type="button"
                                  onClick={handleApplyToKanban}
                                >
                                  <span className="material-symbols-outlined text-[18px]">bolt</span>
                                  Aplicar directamente al Proyecto (Crear en Kanban)
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {isGenerating && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-surface-container-low text-primary animate-pulse font-label-md">
                  <span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>
                  <span>Nexus AI está generando respuesta...</span>
                </div>
              )}
            </div>

            {/* Sticky Bottom Input Prompt Bar */}
            <div className="flex flex-col gap-space-xs bg-surface-container-low/90 backdrop-blur-xl p-space-md rounded-xl shadow-2xl relative border border-outline-variant/20">
              {/* Quick Command Shortcuts */}
              <div className="flex items-center gap-space-xs overflow-x-auto pb-1">
                <span className="text-outline font-label-sm text-label-sm uppercase tracking-wide mr-1 flex items-center gap-1 font-semibold">
                  <span className="material-symbols-outlined text-[14px]">terminal</span> Accesos:
                </span>
                <button
                  onClick={() => setInputText('/kanban Generar tablero para sprint')}
                  className="px-space-sm py-1 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-primary font-code-sm text-code-sm flex items-center gap-1 transition-colors border border-outline-variant/15"
                >
                  <span className="font-bold">/kanban</span> Crear Tablero
                </button>
                <button
                  onClick={() => setInputText('/resumen Minuta ejecutiva de la reunión')}
                  className="px-space-sm py-1 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-tertiary font-code-sm text-code-sm flex items-center gap-1 transition-colors border border-outline-variant/15"
                >
                  <span className="font-bold">/resumen</span> Minuta Rápida
                </button>
                <button
                  onClick={() => setInputText('/mindmap Estructura de componentes React')}
                  className="px-space-sm py-1 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-secondary font-code-sm text-code-sm flex items-center gap-1 transition-colors border border-outline-variant/15"
                >
                  <span className="font-bold">/mindmap</span> Árbol de Conceptos
                </button>
                <button
                  onClick={() => setInputText('/refactor Analizar cuellos de botella en backlog')}
                  className="px-space-sm py-1 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-outline font-code-sm text-code-sm flex items-center gap-1 transition-colors border border-outline-variant/15"
                >
                  <span className="font-bold">/refactor</span> Optimizar Tareas
                </button>
              </div>

              {/* Input Bar & Interactive Actions */}
              <form onSubmit={handleSendMessage} className="flex items-center gap-space-sm bg-surface-container-lowest/90 px-space-md py-space-sm rounded-lg shadow-inner focus-within:shadow-[0_0_15px_rgba(192,193,255,0.25)] transition-all border border-outline-variant/20 focus-within:border-primary">
                <button
                  type="button"
                  className="text-outline hover:text-primary transition-colors"
                  title="Adjuntar archivo o nota de pizarrón"
                  onClick={() => setInputText('Analizar notas adjuntas del pizarrón')}
                >
                  <span className="material-symbols-outlined text-[20px]">attach_file</span>
                </button>
                <input
                  className="flex-1 bg-transparent text-on-surface placeholder:text-outline font-body-md text-body-md outline-none"
                  placeholder="Escribe un comando o pide a Nexus AI que automatice tareas..."
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                />
                <div className="flex items-center gap-space-xs">
                  <button
                    className="w-8 h-8 rounded-lg text-outline hover:text-on-surface hover:bg-surface-container-high flex items-center justify-center transition-colors"
                    title="Dictar por voz"
                    type="button"
                    onClick={() => setInputText('Crear esquema de datos en PostgreSQL')}
                  >
                    <span className="material-symbols-outlined text-[19px]">mic</span>
                  </button>
                  <button
                    type="submit"
                    className="px-space-md py-1.5 rounded-lg bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary shadow-[0_0_16px_rgba(128,131,255,0.5)] font-label-md text-label-md font-bold flex items-center gap-1 transition-all active:scale-95"
                  >
                    <span>Enviar</span>
                    <span className="material-symbols-outlined text-[16px]">send</span>
                  </button>
                </div>
              </form>

              <div className="flex items-center justify-between px-space-xs">
                <span className="font-code-sm text-code-sm text-outline">
                  Pulsa <kbd className="px-1 py-0.5 rounded bg-surface-container-highest text-on-surface-variant font-code-sm">Enter</kbd> para generar o <kbd className="px-1 py-0.5 rounded bg-surface-container-highest text-on-surface-variant font-code-sm">Shift + Enter</kbd> para nueva línea
                </span>
                <span className="font-code-sm text-code-sm text-tertiary flex items-center gap-1 font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-tertiary"></span> Auto-sincronizado con Canvas
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Sidebar of Automations, Quick Templates & Active Agents (4 cols) */}
          <div className="lg:col-span-4 flex flex-col gap-space-lg">
            {/* Section: Active AI Agents */}
            <div className="bg-surface-container/60 backdrop-blur-xl p-space-md rounded-xl shadow-lg flex flex-col gap-space-md border border-outline-variant/15">
              <div className="flex items-center justify-between pb-space-xs border-b border-outline-variant/10">
                <div className="flex items-center gap-space-xs">
                  <span className="material-symbols-outlined text-tertiary text-[20px]">smart_toy</span>
                  <h3 className="font-headline-md text-title-md text-on-surface font-semibold">
                    Agentes Autónomos Activos
                  </h3>
                </div>
                <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse"></span>
              </div>

              {/* Agent 1: Nexus Tareas */}
              <div 
                onClick={() => onNavigate('kanban')}
                className="p-space-sm rounded-lg bg-surface-container-low hover:bg-surface-container-high transition-colors flex items-center justify-between group cursor-pointer shadow-sm border border-outline-variant/10"
              >
                <div className="flex items-center gap-space-sm">
                  <div className="w-9 h-9 rounded-lg bg-primary-container/20 text-primary flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">checklist</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-title-md text-label-md text-on-surface group-hover:text-primary transition-colors font-medium">
                      Nexus Tareas
                    </span>
                    <span className="font-body-md text-code-sm text-outline">Monitoreando estado del backlog</span>
                  </div>
                </div>
                <span className="px-space-xs py-0.5 rounded bg-tertiary-container/30 text-tertiary font-code-sm text-code-sm font-semibold">
                  Ejecutando
                </span>
              </div>

              {/* Agent 2: Nexus Calendario */}
              <div 
                onClick={() => onNavigate('agenda')}
                className="p-space-sm rounded-lg bg-surface-container-low hover:bg-surface-container-high transition-colors flex items-center justify-between group cursor-pointer shadow-sm border border-outline-variant/10"
              >
                <div className="flex items-center gap-space-sm">
                  <div className="w-9 h-9 rounded-lg bg-secondary-container/20 text-secondary flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">event_available</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-title-md text-label-md text-on-surface group-hover:text-secondary transition-colors font-medium">
                      Nexus Calendario
                    </span>
                    <span className="font-body-md text-code-sm text-outline">Sincronización Google Cal / Agenda</span>
                  </div>
                </div>
                <span className="px-space-xs py-0.5 rounded bg-surface-container-highest text-outline font-code-sm text-code-sm">
                  Standby
                </span>
              </div>

              {/* Agent 3: Nexus Arquitecto */}
              <div 
                onClick={() => onNavigate('mapas-mentales')}
                className="p-space-sm rounded-lg bg-surface-container-low hover:bg-surface-container-high transition-colors flex items-center justify-between group cursor-pointer shadow-sm border border-outline-variant/10"
              >
                <div className="flex items-center gap-space-sm">
                  <div className="w-9 h-9 rounded-lg bg-tertiary-container/20 text-tertiary flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">architecture</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-title-md text-label-md text-on-surface group-hover:text-tertiary transition-colors font-medium">
                      Nexus Arquitecto
                    </span>
                    <span className="font-body-md text-code-sm text-outline">Validación de esquemas C4</span>
                  </div>
                </div>
                <span className="px-space-xs py-0.5 rounded bg-tertiary-container/30 text-tertiary font-code-sm text-code-sm font-semibold">
                  Activo
                </span>
              </div>
            </div>

            {/* Section: Frequent Automations & Quick Triggers */}
            <div className="bg-surface-container/60 backdrop-blur-xl p-space-md rounded-xl shadow-lg flex flex-col gap-space-md border border-outline-variant/15">
              <div className="flex items-center justify-between pb-space-xs border-b border-outline-variant/10">
                <div className="flex items-center gap-space-xs">
                  <span className="material-symbols-outlined text-primary text-[20px]">bolt</span>
                  <h3 className="font-headline-md text-title-md text-on-surface font-semibold">
                    Acciones Frecuentes
                  </h3>
                </div>
                <span className="font-label-sm text-label-sm uppercase tracking-wide text-outline">
                  Plantillas 1-Click
                </span>
              </div>

              {/* Trigger 1: Notes to Tickets */}
              <div
                onClick={() => {
                  setInputText('Escanear notas adhesivas del Pizarrón y convertirlas en tickets');
                  handleSendMessage();
                }}
                className="p-space-sm rounded-lg bg-surface-container-low hover:bg-surface-container-high transition-all flex flex-col gap-1 cursor-pointer group shadow-sm border border-outline-variant/10"
              >
                <div className="flex items-center justify-between">
                  <span className="font-title-md text-label-md text-on-surface group-hover:text-primary transition-colors flex items-center gap-1.5 font-medium">
                    <span className="material-symbols-outlined text-[17px] text-primary">draw</span>
                    Convertir notas de pizarrón en tickets
                  </span>
                  <span className="material-symbols-outlined text-outline group-hover:translate-x-1 transition-transform text-[16px]">
                    arrow_forward
                  </span>
                </div>
                <p className="font-body-md text-code-sm text-outline">
                  Escanea formas y notas adhesivas del Pizarrón y genera automáticamente tareas con asignaciones en Kanban.
                </p>
              </div>

              {/* Trigger 2: Meet Minutes Synthesis */}
              <div
                onClick={() => {
                  setInputText('Sintetizar minuta ejecutiva de la última reunión de Google Meet');
                  handleSendMessage();
                }}
                className="p-space-sm rounded-lg bg-surface-container-low hover:bg-surface-container-high transition-all flex flex-col gap-1 cursor-pointer group shadow-sm border border-outline-variant/10"
              >
                <div className="flex items-center justify-between">
                  <span className="font-title-md text-label-md text-on-surface group-hover:text-tertiary transition-colors flex items-center gap-1.5 font-medium">
                    <span className="material-symbols-outlined text-[17px] text-tertiary">videocam</span>
                    Sintetizar minuta de Google Meet
                  </span>
                  <span className="material-symbols-outlined text-outline group-hover:translate-x-1 transition-transform text-[16px]">
                    arrow_forward
                  </span>
                </div>
                <p className="font-body-md text-code-sm text-outline">
                  Extrae compromisos, decisiones clave y genera resumen ejecutivo directo al canal de Cowork.
                </p>
              </div>

              {/* Trigger 3: Sprint Velocity Calculator */}
              <div
                onClick={() => {
                  setInputText('Calcular velocidad de sprint actual y estimar finalización');
                  handleSendMessage();
                }}
                className="p-space-sm rounded-lg bg-surface-container-low hover:bg-surface-container-high transition-all flex flex-col gap-1 cursor-pointer group shadow-sm border border-outline-variant/10"
              >
                <div className="flex items-center justify-between">
                  <span className="font-title-md text-label-md text-on-surface group-hover:text-secondary transition-colors flex items-center gap-1.5 font-medium">
                    <span className="material-symbols-outlined text-[17px] text-secondary">speed</span>
                    Calcular velocidad de sprint
                  </span>
                  <span className="material-symbols-outlined text-outline group-hover:translate-x-1 transition-transform text-[16px]">
                    arrow_forward
                  </span>
                </div>
                <p className="font-body-md text-code-sm text-outline">
                  Analiza los puntos de historia completados en los últimos 3 ciclos y ajusta estimaciones futuras.
                </p>
              </div>

              <button
                className="w-full py-2 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-outline hover:text-on-surface transition-colors font-label-md text-label-md font-semibold flex items-center justify-center gap-1 shadow-sm border border-outline-variant/20"
                type="button"
                onClick={() => setInputText('Crear automatización: cuando se mueva ticket a Done, notificar en Slack')}
              >
                <span className="material-symbols-outlined text-[16px]">add_circle</span>
                Crear Nueva Automatización Custom
              </button>
            </div>

            {/* Section: Mini Telemetry Widget */}
            <div className="bg-surface-container-low/70 backdrop-blur-md p-space-md rounded-xl shadow-md flex flex-col gap-space-sm border border-outline-variant/15">
              <div className="flex items-center justify-between">
                <span className="font-label-sm text-label-sm uppercase tracking-wide text-outline font-semibold">
                  Rendimiento de Inferencia
                </span>
                <span className="font-code-sm text-code-sm text-tertiary font-bold">128 tok/s</span>
              </div>
              {/* Sparkline Mini Visual */}
              <div className="h-10 w-full flex items-end gap-1 pt-2">
                <div className="flex-1 bg-primary/20 hover:bg-primary/50 transition-colors rounded-t h-4"></div>
                <div className="flex-1 bg-primary/20 hover:bg-primary/50 transition-colors rounded-t h-6"></div>
                <div className="flex-1 bg-primary/20 hover:bg-primary/50 transition-colors rounded-t h-5"></div>
                <div className="flex-1 bg-primary/40 hover:bg-primary/70 transition-colors rounded-t h-8"></div>
                <div className="flex-1 bg-primary/30 hover:bg-primary/60 transition-colors rounded-t h-7"></div>
                <div className="flex-1 bg-tertiary hover:bg-tertiary-fixed transition-colors rounded-t h-10"></div>
              </div>
              <div className="flex items-center justify-between text-outline font-code-sm text-code-sm">
                <span>Latencia: 42ms</span>
                <span>Uptime: 99.98%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Editar antes de insertar */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-surface-container-lowest/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-surface-container-low rounded-xl p-space-lg shadow-2xl border border-outline-variant/30 flex flex-col gap-space-md animate-fade-in">
            <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
              <h3 className="font-headline-md text-title-md text-on-surface font-semibold">
                Editar Tareas Propuestas
              </h3>
              <button
                onClick={() => setShowEditModal(false)}
                className="text-outline hover:text-on-surface p-1 rounded"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {proposedTasks.map((t, idx) => (
                <div key={idx} className="p-2 rounded bg-surface-container flex items-center justify-between">
                  <span className="font-code-sm text-primary font-bold">{t.code}</span>
                  <span className="font-body-md text-on-surface flex-1 px-3 truncate">{t.title}</span>
                  <span className="text-outline text-code-sm">{t.timeEstimate}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowEditModal(false)}
                className="px-space-md py-2 rounded-lg bg-surface-container-high text-on-surface font-label-md"
              >
                Cerrar
              </button>
              <button
                onClick={() => {
                  setShowEditModal(false);
                  handleApplyToKanban();
                }}
                className="px-space-md py-2 rounded-lg bg-primary text-on-primary font-label-md font-semibold hover:bg-primary-fixed hover:text-on-primary-fixed"
              >
                Confirmar e Insertar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
