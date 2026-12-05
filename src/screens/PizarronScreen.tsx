import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ScreenId, CalendarEvent } from '../types';

interface PizarronScreenProps {
  onNavigate: (screen: ScreenId) => void;
  onAddEvent?: (event: Omit<CalendarEvent, 'id'>) => void;
  isFocusMode?: boolean;
  onToggleFocusMode?: () => void;
}

interface StickyNoteItem {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  bgClass: string;
  tag: string;
  title: string;
  content: string;
  author: string;
  authorLetter: string;
  authorColor: string;
  time: string;
  rotation?: string;
  linkedAgendaEventId?: string;
  isCritical?: boolean;
}

interface CanvasShape {
  id: string;
  type: 'rect' | 'circle' | 'diamond' | 'hexagon' | 'triangle' | 'database' | 'star' | 'cloud';
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  color: string;
  bgColor?: string;
  isCritical?: boolean;
}

interface SystemNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  badge: string;
  statusLabel: string;
  title: string;
  subtitle: string;
  icon: string;
  accentColor: string;
  time: string;
}

interface CanvasImageItem {
  id: string;
  src: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  naturalWidth: number;
  naturalHeight: number;
  rotation: number;
  locked?: boolean;
  zIndex: number;
}

interface DrawnStroke {
  id: string;
  path: string;
  color: string;
  width: number;
}

interface ConnectionLine {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
}

interface BoxBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface BoardSnapshot {
  systemNodes: SystemNode[];
  stickyNotes: StickyNoteItem[];
  shapes: CanvasShape[];
  images: CanvasImageItem[];
  connections: ConnectionLine[];
  drawnStrokes: DrawnStroke[];
}

type ActiveTool =
  | 'select'
  | 'pan'
  | 'note'
  | 'rect'
  | 'circle'
  | 'diamond'
  | 'hexagon'
  | 'triangle'
  | 'database'
  | 'star'
  | 'cloud'
  | 'pen'
  | 'eraser'
  | 'connect';

const PEN_COLORS = [
  { name: 'Blanco', hex: '#f8fafc' },
  { name: 'Cian', hex: '#38bdf8' },
  { name: 'Esmeralda', hex: '#34d399' },
  { name: 'Ámbar', hex: '#fbbf24' },
  { name: 'Coral', hex: '#fb7185' },
  { name: 'Violeta', hex: '#a78bfa' },
];

const PEN_WIDTHS = [
  { label: 'Fino', value: 2 },
  { label: 'Medio', value: 4 },
  { label: 'Grueso', value: 7 },
];

const INITIAL_SYSTEM_NODES: SystemNode[] = [
  {
    id: 'crdt-sync',
    x: 84,
    y: 112,
    width: 256,
    height: 152,
    badge: 'Protocolo',
    statusLabel: 'Sync activo',
    title: 'CRDT Sync P2P',
    subtitle: 'Resolución determinista sin colisiones.',
    icon: 'sync',
    accentColor: '#38bdf8',
    time: 'Hace 2 min',
  },
  {
    id: 'core-engine',
    x: 424,
    y: 332,
    width: 268,
    height: 146,
    badge: 'SYS-CORE',
    statusLabel: 'Activo 100%',
    title: 'Nexus 2.0 Core',
    subtitle: 'Cluster Primario eu-west-1',
    icon: 'memory',
    accentColor: '#818cf8',
    time: 'En vivo',
  },
];

const INITIAL_STICKY_NOTES: StickyNoteItem[] = [
  {
    id: 'sticky-amber',
    x: 424,
    y: 104,
    width: 268,
    height: 178,
    color: '#fbbf24',
    bgClass: 'bg-[#131926]/85 text-slate-100 border-amber-400/35',
    tag: 'QA Critical',
    title: 'PRIORIDAD SPRINT:',
    content: 'Optimizar sincronización WebSocket a <50ms para soportar 20 usuarios en el mismo pizarron.',
    author: 'Juan Martínez',
    authorLetter: 'J',
    authorColor: '#3B82F6',
    time: 'Hace 12 min',
    rotation: 'rotate-0',
    isCritical: true,
  },
  {
    id: 'sticky-cyan',
    x: 780,
    y: 104,
    width: 268,
    height: 178,
    color: '#38bdf8',
    bgClass: 'bg-[#111724]/85 text-slate-100 border-white/10',
    tag: 'Diseño Tokens',
    title: 'TOKENS FIGMA:',
    content: 'Verificar la exportación de variables de color con modo oscuro Deep Focus.',
    author: 'María Gómez',
    authorLetter: 'M',
    authorColor: '#EC4899',
    time: 'Hace 25 min',
    rotation: 'rotate-0',
  },
  {
    id: 'sticky-emerald',
    x: 424,
    y: 526,
    width: 268,
    height: 178,
    color: '#34d399',
    bgClass: 'bg-[#111724]/85 text-slate-100 border-white/10',
    tag: 'Mesh Sync',
    title: 'LATENCIA P2P:',
    content: 'El canal WebRTC peer-to-peer mantiene jitter menor a 8ms en conexiones locales.',
    author: 'Carlos Ramos',
    authorLetter: 'C',
    authorColor: '#8B5CF6',
    time: 'Hace 5 min',
    rotation: 'rotate-0',
  },
];

const INITIAL_SHAPES: CanvasShape[] = [
  {
    id: 'shape-4',
    type: 'database',
    x: 112,
    y: 318,
    width: 200,
    height: 116,
    label: 'PostgreSQL Cloud SQL',
    color: '#a855f7',
  },
  {
    id: 'shape-1',
    type: 'rect',
    x: 102,
    y: 486,
    width: 220,
    height: 108,
    label: 'Edge CDN Ingress (Cloudflare)',
    color: '#818cf8',
  },
  {
    id: 'shape-3',
    type: 'diamond',
    x: 804,
    y: 336,
    width: 220,
    height: 118,
    label: 'Gateway Auth Router',
    color: '#f43f5e',
    isCritical: true,
  },
  {
    id: 'shape-2',
    type: 'circle',
    x: 834,
    y: 506,
    width: 160,
    height: 152,
    label: 'Worker Pool (Go Microservice)',
    color: '#38bdf8',
  },
];

const INITIAL_CONNECTIONS: ConnectionLine[] = [
  { id: 'conn-1', fromId: 'crdt-sync', toId: 'sticky-amber', label: 'Sync CRDT' },
  { id: 'conn-2', fromId: 'core-engine', toId: 'sticky-emerald', label: 'P2P Mesh' },
  { id: 'conn-3', fromId: 'crdt-sync', toId: 'core-engine', label: 'Estado' },
  { id: 'conn-4', fromId: 'shape-4', toId: 'core-engine', label: 'Persistencia' },
  { id: 'conn-5', fromId: 'core-engine', toId: 'shape-3', label: 'Auth' },
  { id: 'conn-6', fromId: 'shape-3', toId: 'sticky-cyan', label: 'Tokens' },
];

const MAX_HISTORY = 50;

export const PizarronScreen: React.FC<PizarronScreenProps> = ({
  onNavigate: _onNavigate,
  onAddEvent,
  isFocusMode = false,
  onToggleFocusMode,
}) => {
  const [zoom, setZoom] = useState<number>(1.0);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });

  const [selectedElement, setSelectedElement] = useState<string>('');
  const [showInspector, setShowInspector] = useState<boolean>(false);
  const [openNoteMenuId, setOpenNoteMenuId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<ActiveTool>('select');
  const [showShapesMenu, setShowShapesMenu] = useState<boolean>(false);
  const [showImageModal, setShowImageModal] = useState<boolean>(false);
  const [imageUrlInput, setImageUrlInput] = useState<string>('');
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [notificationMsg, setNotificationMsg] = useState<string | null>(null);

  const [systemNodes, setSystemNodes] = useState<SystemNode[]>(INITIAL_SYSTEM_NODES);
  const [stickyNotes, setStickyNotes] = useState<StickyNoteItem[]>(INITIAL_STICKY_NOTES);
  const [shapes, setShapes] = useState<CanvasShape[]>(INITIAL_SHAPES);
  const [images, setImages] = useState<CanvasImageItem[]>([]);
  const [connections, setConnections] = useState<ConnectionLine[]>(INITIAL_CONNECTIONS);
  const [connectingFromId, setConnectingFromId] = useState<string | null>(null);

  // Pen freehand drawing state
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentStroke, setCurrentStroke] = useState<string | null>(null);
  const [drawnStrokes, setDrawnStrokes] = useState<DrawnStroke[]>([]);
  const [penColor, setPenColor] = useState<string>('#38bdf8');
  const [penWidth, setPenWidth] = useState<number>(4);

  // Undo / Redo real history stack
  const [past, setPast] = useState<BoardSnapshot[]>([]);
  const [future, setFuture] = useState<BoardSnapshot[]>([]);

  // Inline editing state
  const [editingId, setEditingId] = useState<string | null>(null);

  // Connection & Offline persistence state
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [isForcedOffline, setIsForcedOffline] = useState<boolean>(false);
  const [lastSaved, setLastSaved] = useState<string>('Sincronizado');

  // Dragging & resizing state
  const [draggingItem, setDraggingItem] = useState<{
    id: string;
    type: 'note' | 'shape' | 'system' | 'image';
    startMouseX: number;
    startMouseY: number;
    initX: number;
    initY: number;
  } | null>(null);

  const [resizingItem, setResizingItem] = useState<{
    id: string;
    type: 'note' | 'shape' | 'image';
    handle: 'nw' | 'ne' | 'sw' | 'se';
    startMouseX: number;
    startMouseY: number;
    initX: number;
    initY: number;
    initWidth: number;
    initHeight: number;
    aspectRatio?: number;
  } | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const preGestureSnapshotRef = useRef<BoardSnapshot | null>(null);
  const gestureChangedRef = useRef<boolean>(false);

  const showToast = useCallback((msg: string) => {
    setNotificationMsg(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setNotificationMsg(null), 2800);
  }, []);

  const createSnapshot = useCallback(
    (): BoardSnapshot => ({
      systemNodes: systemNodes.map((n) => ({ ...n })),
      stickyNotes: stickyNotes.map((n) => ({ ...n })),
      shapes: shapes.map((s) => ({ ...s })),
      images: images.map((img) => ({ ...img })),
      connections: connections.map((c) => ({ ...c })),
      drawnStrokes: drawnStrokes.map((s) => ({ ...s })),
    }),
    [systemNodes, stickyNotes, shapes, images, connections, drawnStrokes]
  );

  const latestSnapshotRef = useRef<BoardSnapshot>(createSnapshot());
  useEffect(() => {
    latestSnapshotRef.current = createSnapshot();
  }, [createSnapshot]);

  const applySnapshot = useCallback((snap: BoardSnapshot) => {
    setSystemNodes(snap.systemNodes);
    setStickyNotes(snap.stickyNotes);
    setShapes(snap.shapes);
    setImages(snap.images);
    setConnections(snap.connections);
    setDrawnStrokes(snap.drawnStrokes);
  }, []);

  const recordHistory = useCallback((snapshotOverride?: BoardSnapshot) => {
    const snap = snapshotOverride ?? latestSnapshotRef.current;
    setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snap]);
    setFuture([]);
  }, []);

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      const current = latestSnapshotRef.current;
      setFuture((prevFuture) => [current, ...prevFuture.slice(0, MAX_HISTORY - 1)]);
      applySnapshot(previous);
      setSelectedElement('');
      setShowInspector(false);
      showToast('Acción deshecha');
      return prevPast.slice(0, -1);
    });
  }, [applySnapshot, showToast]);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      const current = latestSnapshotRef.current;
      setPast((prevPast) => [...prevPast.slice(-(MAX_HISTORY - 1)), current]);
      applySnapshot(next);
      setSelectedElement('');
      setShowInspector(false);
      showToast('Acción rehecha');
      return prevFuture.slice(1);
    });
  }, [applySnapshot, showToast]);

  // Load saved state from localStorage
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    try {
      const saved = localStorage.getItem('nexus_pizarron_state_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.layoutVersion >= 2) {
          if (Array.isArray(parsed.systemNodes)) setSystemNodes(parsed.systemNodes);
          if (Array.isArray(parsed.stickyNotes)) setStickyNotes(parsed.stickyNotes);
          if (Array.isArray(parsed.shapes)) setShapes(parsed.shapes);
          if (Array.isArray(parsed.images)) setImages(parsed.images);
          if (Array.isArray(parsed.drawnStrokes)) setDrawnStrokes(parsed.drawnStrokes);
          if (Array.isArray(parsed.connections)) setConnections(parsed.connections);
        }
      }
    } catch (e) {
      console.error('Failed to load offline Pizarron state', e);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleSaveLocal = () => {
    try {
      const dataToSave = {
        layoutVersion: 3,
        systemNodes,
        stickyNotes,
        shapes,
        images,
        drawnStrokes,
        connections,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem('nexus_pizarron_state_v1', JSON.stringify(dataToSave));
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setLastSaved(`Guardado ${timeStr}`);
      showToast('Cambios del pizarrón guardados localmente');
    } catch {
      showToast('Error al guardar localmente');
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const dataToSave = {
          layoutVersion: 3,
          systemNodes,
          stickyNotes,
          shapes,
          images,
          drawnStrokes,
          connections,
          updatedAt: new Date().toISOString(),
        };
        localStorage.setItem('nexus_pizarron_state_v1', JSON.stringify(dataToSave));
      } catch {
        // ignore storage quota errors
      }
    }, 1200);
    return () => clearTimeout(timer);
  }, [systemNodes, stickyNotes, shapes, images, drawnStrokes, connections]);

  // Helper: insert an image at canvas coordinates (measuring natural dimensions)
  const insertImageOnCanvas = useCallback(
    (src: string, name: string, targetCanvasX?: number, targetCanvasY?: number) => {
      const probe = new Image();
      const finalizeInsert = (natW: number, natH: number) => {
        const safeW = natW > 0 ? natW : 320;
        const safeH = natH > 0 ? natH : 220;
        const maxWidth = 360;
        const scale = safeW > maxWidth ? maxWidth / safeW : 1;
        const width = Math.max(140, Math.round(safeW * scale));
        const height = Math.max(96, Math.round(safeH * scale));

        const viewportW = canvasRef.current?.clientWidth || window.innerWidth;
        const viewportH = canvasRef.current?.clientHeight || window.innerHeight - 64;

        const centerX =
          targetCanvasX !== undefined
            ? targetCanvasX - width / 2
            : (viewportW / 2 - pan.x) / zoom - width / 2;
        const centerY =
          targetCanvasY !== undefined
            ? targetCanvasY - height / 2
            : (viewportH / 2 - pan.y) / zoom - height / 2;

        const newId = `img-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const maxZ = latestSnapshotRef.current.images.reduce((m, i) => Math.max(m, i.zIndex), 22);

        const newImage: CanvasImageItem = {
          id: newId,
          src,
          name: name || 'Imagen del pizarrón',
          x: Math.round(centerX),
          y: Math.round(centerY),
          width,
          height,
          naturalWidth: safeW,
          naturalHeight: safeH,
          rotation: 0,
          locked: false,
          zIndex: maxZ + 1,
        };

        recordHistory();
        setImages((prev) => [...prev, newImage]);
        setSelectedElement(newId);
        setShowInspector(false);
        setActiveTool('select');
        setShowImageModal(false);
        showToast('Imagen añadida al pizarrón');
      };

      probe.onload = () => finalizeInsert(probe.naturalWidth, probe.naturalHeight);
      probe.onerror = () => {
        if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:image/')) {
          finalizeInsert(320, 220);
        } else {
          showToast('No se pudo cargar la imagen');
        }
      };
      probe.src = src;
    },
    [pan.x, pan.y, zoom, recordHistory, showToast]
  );

  const handleImageFiles = useCallback(
    (files: FileList | File[], dropCanvasX?: number, dropCanvasY?: number) => {
      const fileArray = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (fileArray.length === 0) {
        showToast('Selecciona un archivo de imagen válido (PNG, JPG, WebP, SVG)');
        return;
      }

      fileArray.forEach((file, idx) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            const offset = idx * 32;
            insertImageOnCanvas(
              reader.result,
              file.name,
              dropCanvasX !== undefined ? dropCanvasX + offset : undefined,
              dropCanvasY !== undefined ? dropCanvasY + offset : undefined
            );
          }
        };
        reader.readAsDataURL(file);
      });
    },
    [insertImageOnCanvas, showToast]
  );

  // Keyboard shortcuts: Undo / Redo / Delete / Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if (isTyping) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (e.key === 'Escape') {
        setConnectingFromId(null);
        setShowShapesMenu(false);
        setShowImageModal(false);
        setOpenNoteMenuId(null);
        setActiveTool('select');
        setSelectedElement('');
        setShowInspector(false);
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElement && !editingId) {
        if (selectedElement !== 'core-engine' && selectedElement !== 'crdt-sync') {
          e.preventDefault();
          recordHistory();
          setStickyNotes((prev) => prev.filter((n) => n.id !== selectedElement));
          setShapes((prev) => prev.filter((s) => s.id !== selectedElement));
          setImages((prev) => prev.filter((img) => img.id !== selectedElement));
          setConnections((prev) =>
            prev.filter((c) => c.fromId !== selectedElement && c.toId !== selectedElement)
          );
          setSelectedElement('');
          setShowInspector(false);
          showToast('Elemento eliminado');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, handleRedo, selectedElement, editingId, recordHistory, showToast]);

  // Clipboard Ctrl/Cmd + V image paste support
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      const isTyping =
        activeEl?.tagName === 'INPUT' ||
        activeEl?.tagName === 'TEXTAREA' ||
        activeEl?.isContentEditable;

      if (isTyping) return;

      const items = e.clipboardData?.items;
      if (!items) return;

      const pastedFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) pastedFiles.push(file);
        }
      }

      if (pastedFiles.length > 0) {
        e.preventDefault();
        handleImageFiles(pastedFiles);
        return;
      }

      const text = e.clipboardData?.getData('text/plain')?.trim();
      if (text && /^(https?:\/\/.+\.(png|jpe?g|webp|gif|svg)(\?.*)?|data:image\/.+)$/i.test(text)) {
        e.preventDefault();
        insertImageOnCanvas(text, 'Imagen pegada');
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handleImageFiles, insertImageOnCanvas]);

  // Center / Fit viewport on all canvas elements
  const centerViewOnContent = useCallback(
    (
      targetSystemNodes = systemNodes,
      targetNotes = stickyNotes,
      targetShapes = shapes,
      targetImages = images,
      fitToScreen = false,
      silent = false
    ) => {
      const allBoxes: BoxBounds[] = [
        ...targetSystemNodes.map((n) => ({ x: n.x, y: n.y, width: n.width, height: n.height })),
        ...targetNotes.map((n) => ({
          x: n.x,
          y: n.y,
          width: n.width || 268,
          height: n.height || 178,
        })),
        ...targetShapes.map((s) => ({ x: s.x, y: s.y, width: s.width, height: s.height })),
        ...targetImages.map((img) => ({ x: img.x, y: img.y, width: img.width, height: img.height })),
      ];

      if (allBoxes.length === 0) {
        setZoom(1.0);
        setPan({ x: 0, y: 0 });
        return;
      }

      const minX = Math.min(...allBoxes.map((b) => b.x));
      const minY = Math.min(...allBoxes.map((b) => b.y));
      const maxX = Math.max(...allBoxes.map((b) => b.x + b.width));
      const maxY = Math.max(...allBoxes.map((b) => b.y + b.height));

      const contentW = Math.max(200, maxX - minX);
      const contentH = Math.max(200, maxY - minY);
      const contentCenterX = (minX + maxX) / 2;
      const contentCenterY = (minY + maxY) / 2;

      const viewportWidth = canvasRef.current?.clientWidth || window.innerWidth;
      const viewportHeight = canvasRef.current?.clientHeight || window.innerHeight - 64;

      const nextZoom = fitToScreen
        ? Number(
            Math.min(
              1.15,
              Math.max(0.45, Math.min((viewportWidth - 140) / contentW, (viewportHeight - 180) / contentH))
            ).toFixed(2)
          )
        : 1.0;

      const nextPanX = Math.round(viewportWidth / 2 - contentCenterX * nextZoom);
      const nextPanY = Math.round(viewportHeight / 2 - contentCenterY * nextZoom + 22);

      setZoom(nextZoom);
      setPan({ x: nextPanX, y: nextPanY });
      if (!silent) {
        showToast(fitToScreen ? 'Vista ajustada al contenido' : 'Zoom restablecido al 100%');
      }
    },
    [systemNodes, stickyNotes, shapes, images, showToast]
  );

  // Auto-arrange all nodes (including images) into a clean grid flow
  const handleAutoOrganize = () => {
    type NodeRef =
      | { kind: 'system' | 'note' | 'shape' | 'image'; id: string; width: number; height: number };

    const orderedRefs: NodeRef[] = [
      ...systemNodes.map((n) => ({ kind: 'system' as const, id: n.id, width: n.width, height: n.height })),
      ...stickyNotes.map((n) => ({
        kind: 'note' as const,
        id: n.id,
        width: n.width || 268,
        height: n.height || 178,
      })),
      ...shapes.map((s) => ({ kind: 'shape' as const, id: s.id, width: s.width, height: s.height })),
      ...images.map((img) => ({
        kind: 'image' as const,
        id: img.id,
        width: img.width,
        height: img.height,
      })),
    ];

    if (orderedRefs.length === 0) return;

    recordHistory();

    const cols = orderedRefs.length <= 4 ? 2 : 3;
    const colWidth = Math.max(280, ...orderedRefs.map((r) => r.width));
    const colGap = 72;
    const rowGap = 52;
    const startX = 92;
    let currentY = 112;

    const nextPositions = new Map<string, { x: number; y: number }>();

    for (let i = 0; i < orderedRefs.length; i += cols) {
      const rowItems = orderedRefs.slice(i, i + cols);
      const maxRowHeight = Math.max(...rowItems.map((item) => item.height));

      rowItems.forEach((item, colIdx) => {
        const cellX = startX + colIdx * (colWidth + colGap);
        const centeredX = cellX + Math.round((colWidth - item.width) / 2);
        const centeredY = currentY + Math.round((maxRowHeight - item.height) / 2);
        nextPositions.set(item.id, { x: centeredX, y: centeredY });
      });

      currentY += maxRowHeight + rowGap;
    }

    const updatedSystem = systemNodes.map((n) => {
      const pos = nextPositions.get(n.id);
      return pos ? { ...n, x: pos.x, y: pos.y } : n;
    });
    const updatedNotes = stickyNotes.map((n) => {
      const pos = nextPositions.get(n.id);
      return pos ? { ...n, x: pos.x, y: pos.y, rotation: 'rotate-0' } : n;
    });
    const updatedShapes = shapes.map((s) => {
      const pos = nextPositions.get(s.id);
      return pos ? { ...s, x: pos.x, y: pos.y } : s;
    });
    const updatedImages = images.map((img) => {
      const pos = nextPositions.get(img.id);
      return pos ? { ...img, x: pos.x, y: pos.y } : img;
    });

    setSystemNodes(updatedSystem);
    setStickyNotes(updatedNotes);
    setShapes(updatedShapes);
    setImages(updatedImages);
    setOpenNoteMenuId(null);

    centerViewOnContent(updatedSystem, updatedNotes, updatedShapes, updatedImages, true, true);
    showToast('Elementos organizados en cuadrícula limpia');
  };

  // Canvas Mouse Down
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    setOpenNoteMenuId(null);
    setShowShapesMenu(false);
    setShowImageModal(false);

    if (activeTool === 'pen') {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = Math.round((e.clientX - rect.left - pan.x) / zoom);
      const y = Math.round((e.clientY - rect.top - pan.y) / zoom);
      preGestureSnapshotRef.current = createSnapshot();
      setIsDrawing(true);
      setCurrentStroke(`M ${x} ${y}`);
      return;
    }

    if (activeTool === 'note') {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = Math.round((e.clientX - rect.left - pan.x) / zoom);
      const y = Math.round((e.clientY - rect.top - pan.y) / zoom);
      addStickyNoteAt(x - 134, y - 89);
      setActiveTool('select');
      return;
    }

    if (
      ['rect', 'circle', 'diamond', 'hexagon', 'triangle', 'database', 'star', 'cloud'].includes(
        activeTool
      )
    ) {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = Math.round((e.clientX - rect.left - pan.x) / zoom);
      const y = Math.round((e.clientY - rect.top - pan.y) / zoom);
      addShapeAt(activeTool as CanvasShape['type'], x - 95, y - 56);
      setActiveTool('select');
      return;
    }

    if (
      activeTool === 'pan' ||
      target.id === 'canvas-viewport' ||
      target.id === 'spatial-plane' ||
      e.button === 1 ||
      e.altKey
    ) {
      if (target.id === 'canvas-viewport' || target.id === 'spatial-plane') {
        setSelectedElement('');
        setShowInspector(false);
      }
      setIsPanning(true);
      setStartPan({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (resizingItem) {
      const deltaX = (e.clientX - resizingItem.startMouseX) / zoom;
      const deltaY = (e.clientY - resizingItem.startMouseY) / zoom;
      if (Math.abs(deltaX) > 2 || Math.abs(deltaY) > 2) {
        gestureChangedRef.current = true;
      }

      if (resizingItem.type === 'image') {
        const ratio = resizingItem.aspectRatio || resizingItem.initWidth / resizingItem.initHeight;
        let nextWidth = resizingItem.initWidth;
        let nextHeight = resizingItem.initHeight;
        let nextX = resizingItem.initX;
        let nextY = resizingItem.initY;

        if (resizingItem.handle === 'se') {
          nextWidth = Math.max(80, Math.round(resizingItem.initWidth + deltaX));
          nextHeight = Math.max(60, Math.round(nextWidth / ratio));
        } else if (resizingItem.handle === 'sw') {
          nextWidth = Math.max(80, Math.round(resizingItem.initWidth - deltaX));
          nextHeight = Math.max(60, Math.round(nextWidth / ratio));
          nextX = Math.round(resizingItem.initX + (resizingItem.initWidth - nextWidth));
        } else if (resizingItem.handle === 'ne') {
          nextWidth = Math.max(80, Math.round(resizingItem.initWidth + deltaX));
          nextHeight = Math.max(60, Math.round(nextWidth / ratio));
          nextY = Math.round(resizingItem.initY + (resizingItem.initHeight - nextHeight));
        } else if (resizingItem.handle === 'nw') {
          nextWidth = Math.max(80, Math.round(resizingItem.initWidth - deltaX));
          nextHeight = Math.max(60, Math.round(nextWidth / ratio));
          nextX = Math.round(resizingItem.initX + (resizingItem.initWidth - nextWidth));
          nextY = Math.round(resizingItem.initY + (resizingItem.initHeight - nextHeight));
        }

        setImages((prev) =>
          prev.map((img) =>
            img.id === resizingItem.id
              ? { ...img, x: nextX, y: nextY, width: nextWidth, height: nextHeight }
              : img
          )
        );
        return;
      }

      const newWidth = Math.max(140, Math.round(resizingItem.initWidth + deltaX));
      const newHeight = Math.max(96, Math.round(resizingItem.initHeight + deltaY));

      if (resizingItem.type === 'note') {
        setStickyNotes((prev) =>
          prev.map((n) => (n.id === resizingItem.id ? { ...n, width: newWidth, height: newHeight } : n))
        );
      } else {
        setShapes((prev) =>
          prev.map((s) => (s.id === resizingItem.id ? { ...s, width: newWidth, height: newHeight } : s))
        );
      }
      return;
    }

    if (draggingItem) {
      const deltaX = (e.clientX - draggingItem.startMouseX) / zoom;
      const deltaY = (e.clientY - draggingItem.startMouseY) / zoom;
      if (Math.abs(deltaX) > 2 || Math.abs(deltaY) > 2) {
        gestureChangedRef.current = true;
      }
      const newX = Math.round(draggingItem.initX + deltaX);
      const newY = Math.round(draggingItem.initY + deltaY);

      if (draggingItem.type === 'note') {
        setStickyNotes((prev) => prev.map((n) => (n.id === draggingItem.id ? { ...n, x: newX, y: newY } : n)));
      } else if (draggingItem.type === 'shape') {
        setShapes((prev) => prev.map((s) => (s.id === draggingItem.id ? { ...s, x: newX, y: newY } : s)));
      } else if (draggingItem.type === 'image') {
        setImages((prev) => prev.map((img) => (img.id === draggingItem.id ? { ...img, x: newX, y: newY } : img)));
      } else {
        setSystemNodes((prev) => prev.map((n) => (n.id === draggingItem.id ? { ...n, x: newX, y: newY } : n)));
      }
      return;
    }

    if (isDrawing && currentStroke) {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = Math.round((e.clientX - rect.left - pan.x) / zoom);
      const y = Math.round((e.clientY - rect.top - pan.y) / zoom);
      setCurrentStroke((prev) => `${prev} L ${x} ${y}`);
      return;
    }

    if (isPanning) {
      setPan({
        x: e.clientX - startPan.x,
        y: e.clientY - startPan.y,
      });
    }
  };

  const handleMouseUp = () => {
    if (draggingItem) {
      if (gestureChangedRef.current && preGestureSnapshotRef.current) {
        recordHistory(preGestureSnapshotRef.current);
      }
      preGestureSnapshotRef.current = null;
      gestureChangedRef.current = false;
      setDraggingItem(null);
    }

    if (resizingItem) {
      if (gestureChangedRef.current && preGestureSnapshotRef.current) {
        recordHistory(preGestureSnapshotRef.current);
      }
      preGestureSnapshotRef.current = null;
      gestureChangedRef.current = false;
      setResizingItem(null);
    }

    if (isDrawing && currentStroke) {
      setIsDrawing(false);
      if (currentStroke.includes('L')) {
        if (preGestureSnapshotRef.current) {
          recordHistory(preGestureSnapshotRef.current);
        } else {
          recordHistory();
        }
        setDrawnStrokes((prev) => [
          ...prev,
          {
            id: `stroke-${Date.now()}`,
            path: currentStroke,
            color: penColor,
            width: penWidth,
          },
        ]);
      }
      preGestureSnapshotRef.current = null;
      setCurrentStroke(null);
    }
    setIsPanning(false);
  };

  const handleDeleteStroke = (strokeId: string) => {
    recordHistory();
    setDrawnStrokes((prev) => prev.filter((s) => s.id !== strokeId));
    showToast('Trazo eliminado');
  };

  const handleDeleteConnection = (connId: string) => {
    recordHistory();
    setConnections((prev) => prev.filter((c) => c.id !== connId));
    showToast('Conexión eliminada');
  };

  // Zoom controls
  const handleZoomIn = () => setZoom((prev) => Math.min(2.0, Number((prev + 0.15).toFixed(2))));
  const handleZoomOut = () => setZoom((prev) => Math.max(0.4, Number((prev - 0.15).toFixed(2))));
  const handleZoomReset = () => centerViewOnContent(systemNodes, stickyNotes, shapes, images, false, false);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = 0.1;
    if (e.deltaY < 0) {
      setZoom((prev) => Math.min(2.0, Number((prev + zoomFactor).toFixed(2))));
    } else {
      setZoom((prev) => Math.max(0.4, Number((prev - zoomFactor).toFixed(2))));
    }
  };

  // Add Sticky Note
  const addStickyNoteAt = (
    x: number,
    y: number,
    color = '#fbbf24',
    bgClass = 'bg-[#111724]/85 text-slate-100 border-white/10'
  ) => {
    recordHistory();
    const newId = `sticky-${Date.now()}`;
    const newNote: StickyNoteItem = {
      id: newId,
      x: Math.max(40, x),
      y: Math.max(88, y),
      width: 268,
      height: 178,
      color,
      bgClass,
      tag: 'Idea Pizarrón',
      title: 'NUEVA NOTA:',
      content: 'Haz doble clic o usa el inspector para editar el contenido...',
      author: 'Tú',
      authorLetter: 'T',
      authorColor: '#818cf8',
      time: 'Justo ahora',
      rotation: 'rotate-0',
    };

    setStickyNotes((prev) => [...prev, newNote]);
    setSelectedElement(newId);
    setShowInspector(true);
    showToast('Nota añadida');
  };

  // Add Shape
  const addShapeAt = (type: CanvasShape['type'], x: number, y: number) => {
    recordHistory();
    const newId = `shape-${Date.now()}`;
    const labels: Record<CanvasShape['type'], string> = {
      rect: 'Microservicio Core',
      circle: 'Nodo Worker P2P',
      diamond: 'Decisión / Gateway',
      hexagon: 'Contenedor K8s',
      triangle: 'Alerta / Ingress',
      database: 'Base de Datos',
      star: 'Hito Clave',
      cloud: 'Cloud Bucket S3',
    };
    const colors: Record<CanvasShape['type'], string> = {
      rect: '#818cf8',
      circle: '#38bdf8',
      diamond: '#f43f5e',
      hexagon: '#34d399',
      triangle: '#fbbf24',
      database: '#a855f7',
      star: '#fb923c',
      cloud: '#38bdf8',
    };

    const newShape: CanvasShape = {
      id: newId,
      type,
      x: Math.max(40, x),
      y: Math.max(88, y),
      width: type === 'circle' || type === 'star' ? 156 : 196,
      height: type === 'circle' || type === 'star' ? 148 : 112,
      label: labels[type],
      color: colors[type],
      isCritical: type === 'diamond',
    };

    setShapes((prev) => [...prev, newShape]);
    setSelectedElement(newId);
    setShowShapesMenu(false);
    setShowInspector(true);
    showToast('Nodo añadido al pizarrón');
  };

  const addShape = (type: CanvasShape['type']) => {
    const offset = shapes.length * 24;
    const spawnX = Math.round((-pan.x + 420 + (offset % 160)) / zoom);
    const spawnY = Math.round((-pan.y + 240 + (offset % 120)) / zoom);
    addShapeAt(type, spawnX, spawnY);
  };

  // Duplicate Selected Note
  const handleDuplicate = (targetNote?: StickyNoteItem) => {
    const target = targetNote || stickyNotes.find((n) => n.id === selectedElement);
    if (target) {
      recordHistory();
      const clone: StickyNoteItem = {
        ...target,
        id: `sticky-${Date.now()}`,
        x: target.x + 36,
        y: target.y + 36,
        time: 'Justo ahora',
      };
      setStickyNotes((prev) => [...prev, clone]);
      setSelectedElement(clone.id);
      setOpenNoteMenuId(null);
      showToast('Nota duplicada');
    }
  };

  // Delete Selected Element
  const handleDelete = (targetId?: string) => {
    const idToDelete = targetId || selectedElement;
    if (!idToDelete) {
      showToast('Selecciona un elemento para eliminar');
      return;
    }
    if (idToDelete === 'core-engine' || idToDelete === 'crdt-sync') {
      showToast('Los nodos base de arquitectura están protegidos');
      return;
    }
    recordHistory();
    setStickyNotes((prev) => prev.filter((n) => n.id !== idToDelete));
    setShapes((prev) => prev.filter((s) => s.id !== idToDelete));
    setImages((prev) => prev.filter((img) => img.id !== idToDelete));
    setConnections((prev) => prev.filter((c) => c.fromId !== idToDelete && c.toId !== idToDelete));
    if (selectedElement === idToDelete) {
      setSelectedElement('');
      setShowInspector(false);
    }
    setOpenNoteMenuId(null);
    showToast('Elemento eliminado');
  };

  // Link Sticky Note with Agenda
  const handleLinkWithAgenda = (note: StickyNoteItem) => {
    if (onAddEvent) {
      onAddEvent({
        title: `[Pizarrón] ${note.title} ${note.content.substring(0, 30)}...`,
        time: '10:00 - 11:00',
        startTime: '10:00 AM',
        endTime: '11:00 AM',
        day: 24,
        type: 'nexus_core',
      });
      showToast('Nota vinculada a la Agenda (Día 24)');
    } else {
      showToast('Agenda enlazada con éxito');
    }
    setOpenNoteMenuId(null);
  };

  // Generate AI Architecture Node
  const handleGenerateAI = () => {
    recordHistory();
    const newId = `sticky-ai-${Date.now()}`;
    const allY = [
      ...systemNodes.map((n) => n.y + n.height),
      ...stickyNotes.map((n) => n.y + (n.height || 178)),
      ...shapes.map((s) => s.y + s.height),
      ...images.map((img) => img.y + img.height),
    ];
    const minX = Math.min(
      ...systemNodes.map((n) => n.x),
      ...stickyNotes.map((n) => n.x),
      ...shapes.map((s) => s.x)
    );
    const maxY = allY.length ? Math.max(...allY) : 200;

    const aiNote: StickyNoteItem = {
      id: newId,
      x: Math.max(84, Number.isFinite(minX) ? minX : 84),
      y: maxY + 48,
      width: 268,
      height: 184,
      color: '#a855f7',
      bgClass: 'bg-[#131728]/90 text-slate-100 border-purple-400/35',
      tag: 'Nexus AI',
      title: 'SÍNTESIS INTELIGENTE:',
      content:
        'Arquitectura CRDT balanceada. Se sugiere desacoplar el nodo de Auth Engine y distribuir los canales WebSocket con Redis Sentinel.',
      author: 'Nexus IA',
      authorLetter: 'AI',
      authorColor: '#a855f7',
      time: 'Generado con IA',
      rotation: 'rotate-0',
    };

    setStickyNotes((prev) => [...prev, aiNote]);
    setSelectedElement(newId);
    setShowInspector(true);
    showToast('Nexus AI sintetizó un nuevo nodo de arquitectura');
  };

  // Handle connect click on any node/shape/image
  const handleConnectClick = (elementId: string) => {
    if (!connectingFromId) {
      setConnectingFromId(elementId);
      showToast('Conector: selecciona el elemento destino');
    } else if (connectingFromId !== elementId) {
      const exists = connections.some(
        (c) =>
          (c.fromId === connectingFromId && c.toId === elementId) ||
          (c.fromId === elementId && c.toId === connectingFromId)
      );
      if (!exists) {
        recordHistory();
        setConnections((prev) => [
          ...prev,
          { id: `conn-${Date.now()}`, fromId: connectingFromId, toId: elementId, label: 'Relación' },
        ]);
        showToast('Conexión creada');
      } else {
        showToast('Estos elementos ya están conectados');
      }
      setConnectingFromId(null);
      setActiveTool('select');
    }
  };

  // Image contextual actions
  const handleRotateImage = (id: string) => {
    recordHistory();
    setImages((prev) =>
      prev.map((img) => (img.id === id ? { ...img, rotation: (img.rotation + 90) % 360 } : img))
    );
  };

  const handleToggleImageLock = (id: string) => {
    recordHistory();
    setImages((prev) =>
      prev.map((img) => (img.id === id ? { ...img, locked: !img.locked } : img))
    );
  };

  const handleResetImageSize = (id: string) => {
    recordHistory();
    setImages((prev) =>
      prev.map((img) => {
        if (img.id !== id) return img;
        const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
        const targetW = Math.min(360, Math.max(220, img.naturalWidth));
        return {
          ...img,
          width: Math.round(targetW),
          height: Math.round(targetW / ratio),
          rotation: 0,
        };
      })
    );
    showToast('Tamaño de imagen ajustado');
  };

  const handleImageLayer = (id: string, direction: 'front' | 'back') => {
    recordHistory();
    setImages((prev) => {
      if (prev.length === 0) return prev;
      const zs = prev.map((i) => i.zIndex);
      const targetZ = direction === 'front' ? Math.max(...zs, 22) + 1 : Math.max(15, Math.min(...zs, 20) - 1);
      return prev.map((img) => (img.id === id ? { ...img, zIndex: targetZ } : img));
    });
    showToast(direction === 'front' ? 'Imagen traída al frente' : 'Imagen enviada atrás');
  };

  // Resolve bounding box of any element by ID
  const getElementBounds = (id: string): BoxBounds => {
    const sys = systemNodes.find((n) => n.id === id);
    if (sys) return { x: sys.x, y: sys.y, width: sys.width, height: sys.height };
    const note = stickyNotes.find((n) => n.id === id);
    if (note) return { x: note.x, y: note.y, width: note.width || 268, height: note.height || 178 };
    const shape = shapes.find((s) => s.id === id);
    if (shape) return { x: shape.x, y: shape.y, width: shape.width, height: shape.height };
    const img = images.find((i) => i.id === id);
    if (img) return { x: img.x, y: img.y, width: img.width, height: img.height };
    return { x: 400, y: 300, width: 200, height: 120 };
  };

  const getSmoothConnectorPath = (fromBox: BoxBounds, toBox: BoxBounds) => {
    const fromCx = fromBox.x + fromBox.width / 2;
    const fromCy = fromBox.y + fromBox.height / 2;
    const toCx = toBox.x + toBox.width / 2;
    const toCy = toBox.y + toBox.height / 2;

    const dx = toCx - fromCx;
    const dy = toCy - fromCy;

    let startX = fromCx;
    let startY = fromCy;
    let endX = toCx;
    let endY = toCy;
    let c1x = fromCx;
    let c1y = fromCy;
    let c2x = toCx;
    let c2y = toCy;

    if (Math.abs(dx) >= Math.abs(dy)) {
      const dir = dx >= 0 ? 1 : -1;
      startX = dir > 0 ? fromBox.x + fromBox.width : fromBox.x;
      startY = fromCy;
      endX = dir > 0 ? toBox.x : toBox.x + toBox.width;
      endY = toCy;
      const offset = Math.max(48, Math.abs(endX - startX) * 0.45);
      c1x = startX + dir * offset;
      c1y = startY;
      c2x = endX - dir * offset;
      c2y = endY;
    } else {
      const dir = dy >= 0 ? 1 : -1;
      startX = fromCx;
      startY = dir > 0 ? fromBox.y + fromBox.height : fromBox.y;
      endX = toCx;
      endY = dir > 0 ? toBox.y : toBox.y + toBox.height;
      const offset = Math.max(40, Math.abs(endY - startY) * 0.45);
      c1x = startX;
      c1y = startY + dir * offset;
      c2x = endX;
      c2y = endY - dir * offset;
    }

    const midX = 0.125 * startX + 0.375 * c1x + 0.375 * c2x + 0.125 * endX;
    const midY = 0.125 * startY + 0.375 * c1y + 0.375 * c2y + 0.125 * endY;

    return {
      path: `M ${startX} ${startY} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${endX} ${endY}`,
      midX,
      midY,
    };
  };

  // Drag & Drop image files directly onto canvas
  const handleDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer?.types?.includes('Files')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!isDraggingFile) setIsDraggingFile(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget === e.target) {
      setIsDraggingFile(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (!e.dataTransfer?.files || e.dataTransfer.files.length === 0) return;

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dropX = Math.round((e.clientX - rect.left - pan.x) / zoom);
    const dropY = Math.round((e.clientY - rect.top - pan.y) / zoom);
    handleImageFiles(e.dataTransfer.files, dropX, dropY);
  };

  const selectedNote = stickyNotes.find((n) => n.id === selectedElement);
  const selectedShape = shapes.find((s) => s.id === selectedElement);
  const selectedSystemNode = systemNodes.find((n) => n.id === selectedElement);
  const selectedImage = images.find((img) => img.id === selectedElement);
  const isShapeToolActive = [
    'rect',
    'circle',
    'diamond',
    'hexagon',
    'triangle',
    'database',
    'star',
    'cloud',
  ].includes(activeTool);

  return (
    <div
      className={`flex flex-col w-full relative select-none overflow-hidden bg-[#070b14] ${
        isFocusMode ? 'h-screen' : 'h-[calc(100vh-4rem)]'
      }`}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Hidden File Input for Image Uploads */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleImageFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Drag & Drop Overlay */}
      {isDraggingFile && (
        <div className="absolute inset-0 z-50 bg-indigo-950/50 backdrop-blur-sm border-2 border-dashed border-indigo-400/70 m-3 rounded-2xl flex items-center justify-center pointer-events-none">
          <div className="px-6 py-4 rounded-xl bg-slate-900/90 border border-white/15 shadow-2xl flex items-center gap-3 text-slate-100">
            <span className="material-symbols-outlined text-[24px] text-indigo-400">add_photo_alternate</span>
            <div>
              <div className="text-sm font-semibold">Suelta la imagen para insertarla en el pizarrón</div>
              <div className="text-xs text-slate-400">PNG, JPG, WebP o SVG</div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {notificationMsg && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-xl bg-slate-900/95 backdrop-blur-xl text-slate-100 shadow-2xl flex items-center gap-2 border border-white/10 animate-fade-in text-xs font-medium pointer-events-none">
          <span className="material-symbols-outlined text-[15px] text-indigo-400">info</span>
          <span>{notificationMsg}</span>
        </div>
      )}

      {/* ================= CANVAS VIEWPORT ================= */}
      <div
        ref={canvasRef}
        id="canvas-viewport"
        onMouseDown={handleCanvasMouseDown}
        onWheel={handleWheel}
        className={`absolute inset-0 overflow-hidden ${
          activeTool === 'pan' || isPanning
            ? 'cursor-grabbing'
            : activeTool === 'pen'
              ? 'cursor-crosshair'
              : activeTool === 'eraser'
                ? 'cursor-not-allowed'
                : activeTool === 'note' || isShapeToolActive
                  ? 'cursor-copy'
                  : 'cursor-default'
        }`}
      >
        {/* Subtle Ambient Depth */}
        <div className="absolute -top-40 left-1/4 w-[520px] h-[520px] bg-indigo-500/[0.05] rounded-full blur-[140px] pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-[460px] h-[460px] bg-sky-500/[0.04] rounded-full blur-[130px] pointer-events-none" />

        {/* Scalable & Pannable Canvas Plane with Subtle Dot Grid */}
        <div
          id="spatial-plane"
          className="absolute inset-0 origin-top-left transition-transform duration-75 ease-out"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.16) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
            width: '5000px',
            height: '4000px',
          }}
        >
          {/* SVG Discreet Connections & Freehand Strokes */}
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none z-10"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <marker id="arrow-muted" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="rgba(148, 163, 184, 0.5)" />
              </marker>
              <marker id="arrow-active" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="rgba(129, 140, 248, 0.85)" />
              </marker>
            </defs>

            {/* Smooth Bezier Connections */}
            {connections.map((conn) => {
              const fromBox = getElementBounds(conn.fromId);
              const toBox = getElementBounds(conn.toId);
              const { path, midX, midY } = getSmoothConnectorPath(fromBox, toBox);
              const isHighlighted = selectedElement === conn.fromId || selectedElement === conn.toId;

              return (
                <g key={conn.id}>
                  <path
                    d={path}
                    fill="none"
                    stroke={isHighlighted ? 'rgba(129, 140, 248, 0.72)' : 'rgba(148, 163, 184, 0.25)'}
                    strokeWidth={isHighlighted ? 2 : 1.5}
                    markerEnd={isHighlighted ? 'url(#arrow-active)' : 'url(#arrow-muted)'}
                    className={
                      activeTool === 'eraser'
                        ? 'cursor-pointer pointer-events-auto hover:stroke-rose-400 transition-colors'
                        : 'transition-colors'
                    }
                    onClick={(e) => {
                      if (activeTool === 'eraser') {
                        e.stopPropagation();
                        handleDeleteConnection(conn.id);
                      }
                    }}
                  />
                  {conn.label && (
                    <g transform={`translate(${midX}, ${midY})`}>
                      <rect
                        x={-(conn.label.length * 3.4 + 8)}
                        y={-9}
                        width={conn.label.length * 6.8 + 16}
                        height={18}
                        rx={5}
                        fill="rgba(11, 16, 27, 0.88)"
                        stroke={isHighlighted ? 'rgba(129, 140, 248, 0.35)' : 'rgba(255, 255, 255, 0.08)'}
                        strokeWidth={1}
                      />
                      <text
                        x={0}
                        y={3.5}
                        fill={isHighlighted ? '#c7d2fe' : '#94a3b8'}
                        fontSize="10"
                        fontWeight="500"
                        textAnchor="middle"
                        className="select-none"
                      >
                        {conn.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Freehand Drawn Strokes */}
            {drawnStrokes.map((s) => (
              <path
                key={s.id}
                d={s.path}
                fill="none"
                stroke={s.color}
                strokeWidth={s.width}
                strokeLinecap="round"
                strokeLinejoin="round"
                className={
                  activeTool === 'eraser'
                    ? 'cursor-pointer hover:opacity-35 transition-opacity pointer-events-auto'
                    : ''
                }
                onClick={(e) => {
                  if (activeTool === 'eraser') {
                    e.stopPropagation();
                    handleDeleteStroke(s.id);
                  }
                }}
              />
            ))}

            {currentStroke && (
              <path
                d={currentStroke}
                fill="none"
                stroke={penColor}
                strokeWidth={penWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>

          {/* ================= CANVAS IMAGES (DRAGGABLE, PROPORTIONAL RESIZE, ROTATABLE, LOCKABLE) ================= */}
          {images.map((img) => {
            const isSelected = selectedElement === img.id;
            const isConnectSource = connectingFromId === img.id;
            const isBroken = brokenImages[img.id];

            return (
              <div
                key={img.id}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setOpenNoteMenuId(null);

                  if (activeTool === 'eraser') {
                    handleDelete(img.id);
                    return;
                  }

                  setSelectedElement(img.id);
                  setShowInspector(false);

                  if (activeTool === 'connect') {
                    handleConnectClick(img.id);
                    return;
                  }

                  if (img.locked) return;

                  preGestureSnapshotRef.current = createSnapshot();
                  gestureChangedRef.current = false;
                  setDraggingItem({
                    id: img.id,
                    type: 'image',
                    startMouseX: e.clientX,
                    startMouseY: e.clientY,
                    initX: img.x,
                    initY: img.y,
                  });
                }}
                className={`group absolute rounded-xl backdrop-blur-xl transition-shadow border ${
                  activeTool === 'eraser'
                    ? 'hover:border-rose-400 hover:ring-2 hover:ring-rose-500/30 cursor-pointer'
                    : img.locked
                      ? 'cursor-default'
                      : 'cursor-grab active:cursor-grabbing'
                } ${
                  isConnectSource
                    ? 'border-sky-400 ring-2 ring-sky-400/35'
                    : isSelected
                      ? 'border-indigo-400/90 ring-2 ring-indigo-500/35 shadow-[0_14px_38px_rgba(79,70,229,0.22)]'
                      : 'border-white/10 hover:border-white/25 shadow-[0_10px_30px_rgba(0,0,0,0.45)]'
                }`}
                style={{
                  left: `${img.x}px`,
                  top: `${img.y}px`,
                  width: `${img.width}px`,
                  height: `${img.height}px`,
                  zIndex: isSelected ? img.zIndex + 10 : img.zIndex,
                }}
              >
                {/* Contextual Lightweight Floating Bar on Selected Image */}
                {isSelected && (
                  <div
                    onMouseDown={(e) => e.stopPropagation()}
                    className="absolute -top-11 left-1/2 -translate-x-1/2 flex items-center gap-0.5 px-1.5 py-1 rounded-xl bg-slate-900/95 backdrop-blur-xl border border-white/15 shadow-2xl z-50 whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => handleResetImageSize(img.id)}
                      className="h-7 px-2 rounded-lg text-[11px] font-medium text-slate-200 hover:bg-white/[0.08] flex items-center gap-1 transition-colors"
                      title="Ajustar tamaño"
                    >
                      <span className="material-symbols-outlined text-[14px] text-indigo-400">
                        aspect_ratio
                      </span>
                      <span>Ajustar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRotateImage(img.id)}
                      className="h-7 w-7 rounded-lg text-slate-200 hover:bg-white/[0.08] flex items-center justify-center transition-colors"
                      title="Rotar 90°"
                    >
                      <span className="material-symbols-outlined text-[15px]">rotate_right</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleImageLayer(img.id, 'front')}
                      className="h-7 w-7 rounded-lg text-slate-200 hover:bg-white/[0.08] flex items-center justify-center transition-colors"
                      title="Traer al frente"
                    >
                      <span className="material-symbols-outlined text-[15px]">flip_to_front</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleImageLayer(img.id, 'back')}
                      className="h-7 w-7 rounded-lg text-slate-200 hover:bg-white/[0.08] flex items-center justify-center transition-colors"
                      title="Enviar atrás"
                    >
                      <span className="material-symbols-outlined text-[15px]">flip_to_back</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTool('connect');
                        setConnectingFromId(img.id);
                        showToast('Conector: selecciona el elemento destino');
                      }}
                      className="h-7 w-7 rounded-lg text-slate-200 hover:bg-white/[0.08] flex items-center justify-center transition-colors"
                      title="Conectar con otro nodo o nota"
                    >
                      <span className="material-symbols-outlined text-[15px]">trending_flat</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleImageLock(img.id)}
                      className={`h-7 w-7 rounded-lg flex items-center justify-center transition-colors ${
                        img.locked
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'text-slate-200 hover:bg-white/[0.08]'
                      }`}
                      title={img.locked ? 'Desbloquear posición' : 'Bloquear posición'}
                    >
                      <span className="material-symbols-outlined text-[15px]">
                        {img.locked ? 'lock' : 'lock_open'}
                      </span>
                    </button>
                    <div className="w-px h-4 bg-white/10 mx-0.5" />
                    <button
                      type="button"
                      onClick={() => handleDelete(img.id)}
                      className="h-7 w-7 rounded-lg text-rose-400 hover:bg-rose-500/20 flex items-center justify-center transition-colors"
                      title="Eliminar imagen"
                    >
                      <span className="material-symbols-outlined text-[15px]">delete</span>
                    </button>
                  </div>
                )}

                {/* Image Content Container */}
                <div className="w-full h-full rounded-[11px] overflow-hidden bg-[#0b101b] flex items-center justify-center relative">
                  {isBroken ? (
                    <div className="flex flex-col items-center justify-center gap-1.5 p-4 text-center text-slate-400">
                      <span className="material-symbols-outlined text-[24px] text-slate-500">
                        broken_image
                      </span>
                      <span className="text-[11px] font-medium truncate max-w-full">{img.name}</span>
                    </div>
                  ) : (
                    <img
                      src={img.src}
                      alt={img.name}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      onError={() => setBrokenImages((prev) => ({ ...prev, [img.id]: true }))}
                      className="w-full h-full object-contain pointer-events-none transition-transform duration-150"
                      style={{ transform: `rotate(${img.rotation}deg)` }}
                    />
                  )}

                  {img.locked && (
                    <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-slate-950/80 border border-white/10 text-amber-300 flex items-center gap-1 text-[10px]">
                      <span className="material-symbols-outlined text-[12px]">lock</span>
                    </span>
                  )}
                </div>

                {/* 4-Corner Proportional Resize Handles */}
                {isSelected && !img.locked && (
                  <>
                    {(['nw', 'ne', 'sw', 'se'] as const).map((handle) => {
                      const posClass =
                        handle === 'nw'
                          ? '-top-1.5 -left-1.5 cursor-nwse-resize'
                          : handle === 'ne'
                            ? '-top-1.5 -right-1.5 cursor-nesw-resize'
                            : handle === 'sw'
                              ? '-bottom-1.5 -left-1.5 cursor-nesw-resize'
                              : '-bottom-1.5 -right-1.5 cursor-nwse-resize';

                      return (
                        <div
                          key={handle}
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            preGestureSnapshotRef.current = createSnapshot();
                            gestureChangedRef.current = false;
                            setResizingItem({
                              id: img.id,
                              type: 'image',
                              handle,
                              startMouseX: e.clientX,
                              startMouseY: e.clientY,
                              initX: img.x,
                              initY: img.y,
                              initWidth: img.width,
                              initHeight: img.height,
                              aspectRatio: img.width / Math.max(1, img.height),
                            });
                          }}
                          className={`absolute w-3 h-3 rounded-sm bg-white border-2 border-indigo-500 shadow ${posClass}`}
                          title="Redimensionar manteniendo proporción"
                        />
                      );
                    })}
                  </>
                )}
              </div>
            );
          })}

          {/* ================= SYSTEM ARCHITECTURE NODES ================= */}
          {systemNodes.map((node) => {
            const isSelected = selectedElement === node.id;
            const isConnectSource = connectingFromId === node.id;

            return (
              <div
                key={node.id}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setOpenNoteMenuId(null);

                  if (activeTool === 'eraser') {
                    handleDelete(node.id);
                    return;
                  }

                  setSelectedElement(node.id);
                  setShowInspector(true);

                  if (activeTool === 'connect') {
                    handleConnectClick(node.id);
                    return;
                  }

                  preGestureSnapshotRef.current = createSnapshot();
                  gestureChangedRef.current = false;
                  setDraggingItem({
                    id: node.id,
                    type: 'system',
                    startMouseX: e.clientX,
                    startMouseY: e.clientY,
                    initX: node.x,
                    initY: node.y,
                  });
                }}
                className={`absolute rounded-xl bg-[#0f1624]/85 backdrop-blur-xl p-4 z-20 cursor-grab active:cursor-grabbing transition-all border ${
                  isConnectSource
                    ? 'border-sky-400 ring-2 ring-sky-400/30'
                    : isSelected
                      ? 'border-indigo-400/80 ring-2 ring-indigo-500/30 bg-[#131c2e]/95 shadow-[0_12px_32px_rgba(79,70,229,0.2)]'
                      : 'border-white/10 hover:border-white/20 shadow-[0_8px_28px_rgba(0,0,0,0.42)]'
                }`}
                style={{
                  left: `${node.x}px`,
                  top: `${node.y}px`,
                  width: `${node.width}px`,
                  minHeight: `${node.height}px`,
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/10 text-slate-200">
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: node.accentColor }}
                    />
                    <span>{node.badge}</span>
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums shrink-0">{node.time}</span>
                </div>

                <div className="flex items-start gap-3">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border border-white/10 bg-white/[0.04]"
                    style={{ color: node.accentColor }}
                  >
                    <span className="material-symbols-outlined text-[18px]">{node.icon}</span>
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-slate-100 leading-tight truncate">
                      {node.title}
                    </h4>
                    <p className="text-xs text-slate-400 mt-1 leading-snug">{node.subtitle}</p>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    {node.statusLabel}
                  </span>
                  <span className="text-slate-500">Nodo Core</span>
                </div>
              </div>
            );
          })}

          {/* ================= VECTOR SHAPES ON CANVAS ================= */}
          {shapes.map((s) => {
            const isSelected = selectedElement === s.id;
            const isConnectSource = connectingFromId === s.id;
            const isEditing = editingId === s.id;
            const isCritical = Boolean(s.isCritical);

            return (
              <div
                key={s.id}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setOpenNoteMenuId(null);

                  if (activeTool === 'eraser') {
                    handleDelete(s.id);
                    return;
                  }

                  setSelectedElement(s.id);
                  setShowInspector(true);

                  if (activeTool === 'connect') {
                    handleConnectClick(s.id);
                    return;
                  }

                  preGestureSnapshotRef.current = createSnapshot();
                  gestureChangedRef.current = false;
                  setDraggingItem({
                    id: s.id,
                    type: 'shape',
                    startMouseX: e.clientX,
                    startMouseY: e.clientY,
                    initX: s.x,
                    initY: s.y,
                  });
                }}
                onDoubleClick={() => {
                  preGestureSnapshotRef.current = createSnapshot();
                  setEditingId(s.id);
                }}
                className={`absolute p-3.5 transition-all flex flex-col items-center justify-center text-center z-20 border backdrop-blur-xl ${
                  s.type === 'circle' ? 'rounded-full' : 'rounded-xl'
                } ${
                  activeTool === 'eraser'
                    ? 'hover:border-rose-400 hover:ring-2 hover:ring-rose-500/30 cursor-pointer'
                    : 'cursor-grab active:cursor-grabbing'
                } ${
                  isConnectSource
                    ? 'border-sky-400 ring-2 ring-sky-400/30 bg-[#131c2e]/95'
                    : isSelected
                      ? 'border-indigo-400/80 ring-2 ring-indigo-500/30 bg-[#131c2e]/95 shadow-[0_12px_32px_rgba(79,70,229,0.2)]'
                      : isCritical
                        ? 'border-rose-400/35 bg-[#121623]/85 hover:border-rose-400/60 shadow-[0_8px_28px_rgba(0,0,0,0.42)]'
                        : 'border-white/10 bg-[#0f1624]/85 hover:border-white/20 shadow-[0_8px_28px_rgba(0,0,0,0.42)]'
                }`}
                style={{
                  left: `${s.x}px`,
                  top: `${s.y}px`,
                  width: `${s.width}px`,
                  height: `${s.height}px`,
                }}
              >
                <div className="flex items-center gap-1.5 mb-1.5 text-[11px] font-medium text-slate-400">
                  <span className="material-symbols-outlined text-[16px]" style={{ color: s.color }}>
                    {s.type === 'circle'
                      ? 'circle'
                      : s.type === 'diamond'
                        ? 'diamond'
                        : s.type === 'hexagon'
                          ? 'hexagon'
                          : s.type === 'triangle'
                            ? 'change_history'
                            : s.type === 'database'
                              ? 'dns'
                              : s.type === 'star'
                                ? 'star'
                                : s.type === 'cloud'
                                  ? 'cloud'
                                  : 'crop_square'}
                  </span>
                  <span className="capitalize">{s.type === 'rect' ? 'servicio' : s.type}</span>
                </div>

                {isEditing ? (
                  <input
                    autoFocus
                    type="text"
                    value={s.label}
                    onChange={(e) => {
                      const val = e.target.value;
                      setShapes((prev) => prev.map((sh) => (sh.id === s.id ? { ...sh, label: val } : sh)));
                    }}
                    onBlur={() => {
                      if (preGestureSnapshotRef.current) {
                        recordHistory(preGestureSnapshotRef.current);
                        preGestureSnapshotRef.current = null;
                      }
                      setEditingId(null);
                    }}
                    className="w-full bg-slate-950/70 text-slate-100 text-center px-2 py-1 rounded border border-white/15 text-xs outline-none focus:border-indigo-400"
                  />
                ) : (
                  <span className="text-xs font-semibold text-slate-100 leading-snug px-1">{s.label}</span>
                )}

                {isSelected && (
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      preGestureSnapshotRef.current = createSnapshot();
                      gestureChangedRef.current = false;
                      setResizingItem({
                        id: s.id,
                        type: 'shape',
                        handle: 'se',
                        startMouseX: e.clientX,
                        startMouseY: e.clientY,
                        initX: s.x,
                        initY: s.y,
                        initWidth: s.width,
                        initHeight: s.height,
                      });
                    }}
                    className="absolute bottom-1 right-1 w-4 h-4 bg-indigo-500 rounded cursor-se-resize flex items-center justify-center shadow"
                    title="Arrastra para redimensionar"
                  >
                    <span className="material-symbols-outlined text-[10px] text-white">open_in_full</span>
                  </div>
                )}
              </div>
            );
          })}

          {/* ================= STICKY NOTES ON CANVAS ================= */}
          {stickyNotes.map((note) => {
            const isSelected = selectedElement === note.id;
            const isConnectSource = connectingFromId === note.id;
            const isEditing = editingId === note.id;
            const isCritical =
              Boolean(note.isCritical) ||
              note.tag.toLowerCase().includes('critical') ||
              note.color === '#f87171';
            const isMenuOpen = openNoteMenuId === note.id;

            return (
              <div
                key={note.id}
                onMouseDown={(e) => {
                  e.stopPropagation();

                  if (activeTool === 'eraser') {
                    handleDelete(note.id);
                    return;
                  }

                  setSelectedElement(note.id);
                  setShowInspector(true);

                  if (activeTool === 'connect') {
                    handleConnectClick(note.id);
                    return;
                  }

                  preGestureSnapshotRef.current = createSnapshot();
                  gestureChangedRef.current = false;
                  setDraggingItem({
                    id: note.id,
                    type: 'note',
                    startMouseX: e.clientX,
                    startMouseY: e.clientY,
                    initX: note.x,
                    initY: note.y,
                  });
                }}
                onDoubleClick={() => {
                  preGestureSnapshotRef.current = createSnapshot();
                  setEditingId(note.id);
                }}
                className={`group absolute p-4 rounded-xl backdrop-blur-xl transition-all z-20 border flex flex-col justify-between ${
                  activeTool === 'eraser'
                    ? 'hover:border-rose-400 hover:ring-2 hover:ring-rose-500/30 cursor-pointer'
                    : 'cursor-grab active:cursor-grabbing'
                } ${
                  isConnectSource
                    ? 'border-sky-400 ring-2 ring-sky-400/30 bg-[#131c2e]/95'
                    : isSelected
                      ? 'border-indigo-400/80 ring-2 ring-indigo-500/30 bg-[#131c2e]/95 shadow-[0_14px_36px_rgba(79,70,229,0.2)]'
                      : isCritical
                        ? 'border-amber-400/35 bg-[#131826]/85 hover:border-amber-400/60 shadow-[0_8px_28px_rgba(0,0,0,0.42)]'
                        : 'border-white/10 bg-[#0f1624]/85 hover:border-white/20 shadow-[0_8px_28px_rgba(0,0,0,0.42)]'
                }`}
                style={{
                  left: `${note.x}px`,
                  top: `${note.y}px`,
                  width: `${note.width || 268}px`,
                  minHeight: `${note.height || 178}px`,
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/10 text-slate-200 truncate">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: note.color }}
                      />
                      <span className="truncate">{note.tag}</span>
                    </span>

                    <div className="flex items-center gap-1 shrink-0 relative">
                      <span className="text-[11px] text-slate-400 tabular-nums">{note.time}</span>
                      <button
                        type="button"
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedElement(note.id);
                          setOpenNoteMenuId(isMenuOpen ? null : note.id);
                        }}
                        className={`p-0.5 rounded text-slate-400 hover:text-slate-100 hover:bg-white/10 transition-opacity ${
                          isSelected || isMenuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                        title="Opciones de nota"
                      >
                        <span className="material-symbols-outlined text-[16px]">more_horiz</span>
                      </button>

                      {isMenuOpen && (
                        <div
                          onMouseDown={(e) => e.stopPropagation()}
                          className="absolute top-full right-0 mt-1.5 w-44 rounded-xl bg-[#0d1320]/95 backdrop-blur-xl border border-white/10 shadow-2xl p-1 z-50 text-xs"
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleLinkWithAgenda(note);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg text-left text-slate-200 hover:bg-white/[0.07] flex items-center gap-2 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[15px] text-indigo-400">
                              event_upcoming
                            </span>
                            <span>Vincular Agenda</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              preGestureSnapshotRef.current = createSnapshot();
                              setEditingId(note.id);
                              setOpenNoteMenuId(null);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg text-left text-slate-200 hover:bg-white/[0.07] flex items-center gap-2 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[15px] text-slate-400">edit</span>
                            <span>Editar contenido</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDuplicate(note);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg text-left text-slate-200 hover:bg-white/[0.07] flex items-center gap-2 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[15px] text-slate-400">
                              content_copy
                            </span>
                            <span>Duplicar</span>
                          </button>
                          <div className="my-1 border-t border-white/10" />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(note.id);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg text-left text-rose-400 hover:bg-rose-500/15 flex items-center gap-2 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[15px]">delete</span>
                            <span>Eliminar</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <h5 className="font-semibold text-xs tracking-wide mb-1 text-slate-100">{note.title}</h5>

                  {isEditing ? (
                    <textarea
                      autoFocus
                      rows={3}
                      value={note.content}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStickyNotes((prev) =>
                          prev.map((n) => (n.id === note.id ? { ...n, content: val } : n))
                        );
                      }}
                      onBlur={() => {
                        if (preGestureSnapshotRef.current) {
                          recordHistory(preGestureSnapshotRef.current);
                          preGestureSnapshotRef.current = null;
                        }
                        setEditingId(null);
                      }}
                      className="w-full bg-slate-950/70 text-slate-100 p-2 rounded-lg border border-white/15 text-xs outline-none focus:border-indigo-400 resize-none"
                    />
                  ) : (
                    <p className="text-xs leading-relaxed text-slate-300">{note.content}</p>
                  )}
                </div>

                <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-white/[0.08] text-[11px] text-slate-400">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <div
                      className="w-4 h-4 rounded-full text-white flex items-center justify-center font-semibold text-[9px] shrink-0"
                      style={{ backgroundColor: note.authorColor }}
                    >
                      {note.authorLetter}
                    </div>
                    <span className="truncate">{note.author}</span>
                  </div>

                  {isSelected && (
                    <button
                      type="button"
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleLinkWithAgenda(note);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-400/25 text-[10px] font-medium transition-colors shrink-0"
                      title="Vincular con la Agenda"
                    >
                      <span className="material-symbols-outlined text-[12px]">event_upcoming</span>
                      <span>Vincular Agenda</span>
                    </button>
                  )}
                </div>

                {isSelected && (
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      preGestureSnapshotRef.current = createSnapshot();
                      gestureChangedRef.current = false;
                      setResizingItem({
                        id: note.id,
                        type: 'note',
                        handle: 'se',
                        startMouseX: e.clientX,
                        startMouseY: e.clientY,
                        initX: note.x,
                        initY: note.y,
                        initWidth: note.width || 268,
                        initHeight: note.height || 178,
                      });
                    }}
                    className="absolute bottom-1 right-1 w-4 h-4 bg-indigo-500 rounded cursor-se-resize flex items-center justify-center shadow"
                    title="Arrastra para redimensionar nota"
                  >
                    <span className="material-symbols-outlined text-[10px] text-white">open_in_full</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ================= UNIFIED MIRO-STYLE TOP TOOLBAR ================= */}
      <div className="absolute top-2.5 sm:top-4 left-2.5 right-2.5 sm:left-4 sm:right-4 z-40 flex flex-col items-start gap-2 pointer-events-none select-none">
        <div className="pointer-events-auto w-full flex flex-wrap lg:flex-nowrap items-center justify-between gap-1.5 sm:gap-2 px-2 py-1.5 rounded-2xl bg-slate-900/85 backdrop-blur-xl shadow-2xl border border-white/10">
          {/* Primary Canvas Tools */}
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setActiveTool('select');
                setConnectingFromId(null);
              }}
              className={`h-8 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTool === 'select'
                  ? 'bg-indigo-500 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
              }`}
              title="Seleccionar y mover elementos"
            >
              <span className="material-symbols-outlined text-[16px]">near_me</span>
              <span>Seleccionar</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTool('pan');
                setConnectingFromId(null);
              }}
              className={`h-8 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTool === 'pan'
                  ? 'bg-indigo-500 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
              }`}
              title="Mover lienzo (Mano)"
            >
              <span className="material-symbols-outlined text-[16px]">pan_tool</span>
              <span>Mover</span>
            </button>

            <div className="w-px h-5 bg-white/10 mx-1 shrink-0" />

            <button
              type="button"
              onClick={() => {
                setActiveTool('note');
                setShowShapesMenu(false);
                setShowImageModal(false);
                showToast('Haz clic en el lienzo para colocar una nota');
              }}
              className={`h-8 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTool === 'note'
                  ? 'bg-indigo-500 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
              }`}
              title="Crear nota adhesiva"
            >
              <span className="material-symbols-outlined text-[16px]">sticky_note_2</span>
              <span>Nota</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowShapesMenu((prev) => !prev);
                setShowImageModal(false);
              }}
              className={`h-8 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showShapesMenu || isShapeToolActive
                  ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-400/30'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
              }`}
              title="Crear nodo o forma"
            >
              <span className="material-symbols-outlined text-[16px]">category</span>
              <span>Nodo</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTool('connect');
                setConnectingFromId(null);
                setShowShapesMenu(false);
                setShowImageModal(false);
                showToast('Conectar: selecciona el origen y luego el destino');
              }}
              className={`h-8 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTool === 'connect'
                  ? 'bg-indigo-500 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
              }`}
              title="Conectar nodos, notas o imágenes"
            >
              <span className="material-symbols-outlined text-[16px]">trending_flat</span>
              <span>Conectar</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTool((prev) => (prev === 'pen' ? 'select' : 'pen'));
                setShowShapesMenu(false);
                setShowImageModal(false);
              }}
              className={`h-8 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTool === 'pen'
                  ? 'bg-indigo-500 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
              }`}
              title="Lápiz de dibujo libre"
            >
              <span className="material-symbols-outlined text-[16px]">draw</span>
              <span>Lápiz</span>
              <span
                className="w-2 h-2 rounded-full border border-white/30 shrink-0"
                style={{ backgroundColor: penColor }}
              />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowImageModal((prev) => !prev);
                setShowShapesMenu(false);
              }}
              className={`h-8 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showImageModal
                  ? 'bg-indigo-500 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
              }`}
              title="Insertar imagen (archivo, URL, arrastrar o Ctrl+V)"
            >
              <span className="material-symbols-outlined text-[16px]">image</span>
              <span>Imagen</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTool((prev) => (prev === 'eraser' ? 'select' : 'eraser'));
                setShowShapesMenu(false);
                setShowImageModal(false);
                showToast('Modo borrar: haz clic en cualquier trazo, enlace, nota o imagen');
              }}
              className={`h-8 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTool === 'eraser'
                  ? 'bg-rose-500/85 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
              }`}
              title="Borrar elementos, enlaces o trazos"
            >
              <span className="material-symbols-outlined text-[16px]">ink_eraser</span>
              <span>Borrar</span>
            </button>
          </div>

          {/* Right Group: History, Organize, AI, Focus, Status & Save */}
          <div className="flex flex-wrap items-center gap-1 shrink-0 sm:pl-2 sm:border-l sm:border-white/10">
            <button
              type="button"
              onClick={handleUndo}
              disabled={past.length === 0}
              className={`h-8 w-8 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                past.length > 0
                  ? 'text-slate-200 hover:text-white hover:bg-white/[0.08]'
                  : 'text-slate-600 cursor-not-allowed opacity-50'
              }`}
              title="Deshacer (Ctrl/Cmd + Z)"
              aria-label="Deshacer"
            >
              <span className="material-symbols-outlined text-[17px]">undo</span>
            </button>

            <button
              type="button"
              onClick={handleRedo}
              disabled={future.length === 0}
              className={`h-8 w-8 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                future.length > 0
                  ? 'text-slate-200 hover:text-white hover:bg-white/[0.08]'
                  : 'text-slate-600 cursor-not-allowed opacity-50'
              }`}
              title="Rehacer (Ctrl/Cmd + Shift + Z)"
              aria-label="Rehacer"
            >
              <span className="material-symbols-outlined text-[17px]">redo</span>
            </button>

            <div className="w-px h-5 bg-white/10 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={handleAutoOrganize}
              className="h-8 px-2.5 rounded-xl text-slate-200 hover:text-white hover:bg-white/[0.07] flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              title="Auto-organizar elementos en cuadrícula"
            >
              <span className="material-symbols-outlined text-[16px] text-indigo-400">grid_view</span>
              <span className="hidden xl:inline">Auto-organizar</span>
            </button>

            <button
              type="button"
              onClick={handleGenerateAI}
              className="h-8 px-2 sm:px-2.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-400/25 flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              title="Generar nodo de arquitectura con IA"
            >
              <span className="material-symbols-outlined text-[16px]">auto_awesome</span>
              <span className="hidden sm:inline">Generar con IA</span>
              <span className="sm:hidden">IA</span>
            </button>

            {onToggleFocusMode && (
              <button
                type="button"
                onClick={onToggleFocusMode}
                className={`h-8 w-8 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                  isFocusMode
                    ? 'bg-indigo-500 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
                }`}
                title={isFocusMode ? 'Salir de Modo Focus' : 'Modo Focus'}
              >
                <span className="material-symbols-outlined text-[17px]">fullscreen</span>
              </button>
            )}

            <div className="w-px h-5 bg-white/10 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={() => {
                setIsForcedOffline(!isForcedOffline);
                showToast(
                  !isForcedOffline
                    ? 'Modo sin conexión activado (guardado local)'
                    : 'Conectado a Nexus Cloud'
                );
              }}
              className="h-8 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.07] transition-colors whitespace-nowrap shrink-0"
              title="Estado de conexión"
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isOnline && !isForcedOffline ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <span>{isOnline && !isForcedOffline ? 'En Línea' : 'Sin Conexión'}</span>
            </button>

            <button
              type="button"
              onClick={handleSaveLocal}
              className="h-8 px-3 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              title={`Guardar pizarrón (${lastSaved})`}
            >
              <span className="material-symbols-outlined text-[15px]">save</span>
              <span>Guardar</span>
            </button>
          </div>
        </div>

        {/* Nodo / Shapes Popover */}
        {showShapesMenu && (
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="pointer-events-auto ml-0 sm:ml-44 w-52 max-w-[calc(100vw-1.5rem)] rounded-xl bg-[#0d1320]/95 backdrop-blur-xl shadow-2xl border border-white/10 p-1.5 flex flex-col gap-0.5 z-50 text-xs animate-fade-in"
          >
            <button
              type="button"
              onClick={() => addShape('rect')}
              className="px-2.5 py-1.5 rounded-lg text-left hover:bg-white/[0.07] text-slate-200 flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[16px] text-indigo-400">crop_square</span>
              <span>Microservicio</span>
            </button>
            <button
              type="button"
              onClick={() => addShape('circle')}
              className="px-2.5 py-1.5 rounded-lg text-left hover:bg-white/[0.07] text-slate-200 flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[16px] text-sky-400">circle</span>
              <span>Worker P2P</span>
            </button>
            <button
              type="button"
              onClick={() => addShape('diamond')}
              className="px-2.5 py-1.5 rounded-lg text-left hover:bg-white/[0.07] text-slate-200 flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[16px] text-rose-400">diamond</span>
              <span>Decisión / Gateway</span>
            </button>
            <button
              type="button"
              onClick={() => addShape('hexagon')}
              className="px-2.5 py-1.5 rounded-lg text-left hover:bg-white/[0.07] text-slate-200 flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[16px] text-emerald-400">hexagon</span>
              <span>Contenedor K8s</span>
            </button>
            <button
              type="button"
              onClick={() => addShape('database')}
              className="px-2.5 py-1.5 rounded-lg text-left hover:bg-white/[0.07] text-slate-200 flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[16px] text-purple-400">dns</span>
              <span>Base de Datos</span>
            </button>
            <button
              type="button"
              onClick={() => addShape('star')}
              className="px-2.5 py-1.5 rounded-lg text-left hover:bg-white/[0.07] text-slate-200 flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[16px] text-amber-400">star</span>
              <span>Hito Clave</span>
            </button>
          </div>
        )}

        {/* Imagen Insert Popover */}
        {showImageModal && (
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="pointer-events-auto ml-0 sm:ml-72 w-80 max-w-[calc(100vw-1.5rem)] rounded-xl bg-[#0d1320]/95 backdrop-blur-xl shadow-2xl border border-white/10 p-3.5 z-50 space-y-3 text-xs animate-fade-in"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-100">Añadir imagen al pizarrón</span>
              <button
                type="button"
                onClick={() => setShowImageModal(false)}
                className="text-slate-400 hover:text-slate-100 p-0.5 rounded"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-2.5 px-3 rounded-lg border border-dashed border-white/20 hover:border-indigo-400/60 bg-white/[0.03] hover:bg-indigo-500/10 text-slate-200 flex items-center justify-center gap-2 transition-colors font-medium"
            >
              <span className="material-symbols-outlined text-[18px] text-indigo-400">upload_file</span>
              <span>Subir desde dispositivo (PNG, JPG, WebP, SVG)</span>
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const cleanUrl = imageUrlInput.trim();
                if (!cleanUrl) return;
                insertImageOnCanvas(cleanUrl, 'Imagen externa');
                setImageUrlInput('');
              }}
              className="space-y-1.5"
            >
              <label className="text-[11px] text-slate-400 block">O pegar URL de imagen</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="url"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="https://ejemplo.com/diagrama.png"
                  className="flex-1 bg-[#070b14] border border-white/10 focus:border-indigo-400 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs whitespace-nowrap"
                >
                  Insertar
                </button>
              </div>
            </form>

            <p className="text-[11px] text-slate-400 leading-snug">
              También puedes arrastrar archivos al lienzo o pegar con Ctrl/Cmd + V.
            </p>
          </div>
        )}

        {/* Pen Sub-Bar (Color Palette + Stroke Widths) */}
        {activeTool === 'pen' && (
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 sm:gap-3 px-3 py-1.5 rounded-xl bg-slate-900/90 backdrop-blur-xl border border-white/10 shadow-xl animate-fade-in max-w-full">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-400 mr-1">Color</span>
              {PEN_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setPenColor(c.hex)}
                  className={`w-5 h-5 rounded-full border-2 transition-transform ${
                    penColor === c.hex
                      ? 'scale-110 border-white ring-2 ring-indigo-400/50'
                      : 'border-white/20 hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                  aria-label={`Color ${c.name}`}
                />
              ))}
            </div>

            <div className="w-px h-4 bg-white/10" />

            <div className="flex items-center gap-1">
              <span className="text-[11px] font-medium text-slate-400 mr-1">Grosor</span>
              {PEN_WIDTHS.map((w) => (
                <button
                  key={w.value}
                  type="button"
                  onClick={() => setPenWidth(w.value)}
                  className={`h-7 px-2 rounded-lg flex items-center gap-1.5 text-[11px] font-medium transition-colors ${
                    penWidth === w.value
                      ? 'bg-indigo-500/25 text-indigo-200 border border-indigo-400/40'
                      : 'text-slate-300 hover:bg-white/[0.06]'
                  }`}
                  title={`Trazo ${w.label.toLowerCase()}`}
                >
                  <span
                    className="rounded-full inline-block"
                    style={{
                      width: `${w.value + 3}px`,
                      height: `${w.value + 3}px`,
                      backgroundColor: penColor,
                    }}
                  />
                  <span>{w.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ================= BOTTOM LEFT ZOOM & FIT-TO-SCREEN DOCK ================= */}
      <div className="absolute bottom-3 left-3 sm:bottom-5 sm:left-5 z-40 flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-900/85 backdrop-blur-xl shadow-2xl border border-white/10 select-none">
        <button
          className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-100 flex items-center justify-center hover:bg-white/[0.07] transition-colors"
          type="button"
          onClick={handleZoomOut}
          title="Alejar zoom"
        >
          <span className="material-symbols-outlined text-[16px]">remove</span>
        </button>
        <button
          className="px-2 font-mono tabular-nums text-xs font-semibold text-slate-200 hover:text-indigo-300 transition-colors"
          type="button"
          onClick={handleZoomReset}
          title="Restablecer zoom al 100%"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-100 flex items-center justify-center hover:bg-white/[0.07] transition-colors"
          type="button"
          onClick={handleZoomIn}
          title="Acercar zoom"
        >
          <span className="material-symbols-outlined text-[16px]">add</span>
        </button>

        <div className="w-px h-4 bg-white/10 mx-1" />

        <button
          type="button"
          onClick={() => centerViewOnContent(systemNodes, stickyNotes, shapes, images, true, false)}
          className="h-7 px-2 sm:px-2.5 rounded-lg text-slate-200 hover:text-white hover:bg-white/[0.08] flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap"
          title="Ajustar vista a todo el contenido"
        >
          <span className="material-symbols-outlined text-[15px] text-indigo-400">fit_screen</span>
          <span className="hidden sm:inline">Ajustar a pantalla</span>
        </button>
      </div>

      {/* ================= FLOATING MINI-MAP (BOTTOM RIGHT) ================= */}
      <div className="hidden md:flex absolute bottom-5 right-5 z-40 w-44 h-28 rounded-xl bg-slate-900/80 backdrop-blur-xl p-2 shadow-2xl flex-col justify-between border border-white/10 select-none pointer-events-auto">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] font-medium text-slate-400 tracking-wide">Mapa del lienzo</span>
          <span className="text-[10px] font-mono tabular-nums text-slate-500">
            {systemNodes.length + stickyNotes.length + shapes.length + images.length} elem.
          </span>
        </div>

        <div
          className="relative w-full h-16 rounded-lg bg-[#070b14] overflow-hidden border border-white/10 cursor-pointer"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const clickX = e.clientX - rect.left;
            const clickY = e.clientY - rect.top;
            const targetCanvasX = (clickX / rect.width) * 2000;
            const targetCanvasY = (clickY / rect.height) * 1400;
            const viewportW = canvasRef.current?.clientWidth || window.innerWidth;
            const viewportH = canvasRef.current?.clientHeight || window.innerHeight;
            setPan({
              x: -(targetCanvasX * zoom) + viewportW / 2,
              y: -(targetCanvasY * zoom) + viewportH / 2,
            });
          }}
        >
          {systemNodes.map((n) => (
            <div
              key={`mini-sys-${n.id}`}
              className="absolute w-2 h-1.5 rounded-sm bg-indigo-400/80"
              style={{
                left: `${Math.max(2, Math.min(156, (n.x / 2000) * 160))}px`,
                top: `${Math.max(2, Math.min(58, (n.y / 1400) * 64))}px`,
              }}
            />
          ))}
          {stickyNotes.map((note) => (
            <div
              key={`mini-note-${note.id}`}
              className="absolute w-1.5 h-1.5 rounded-sm"
              style={{
                left: `${Math.max(2, Math.min(156, (note.x / 2000) * 160))}px`,
                top: `${Math.max(2, Math.min(58, (note.y / 1400) * 64))}px`,
                backgroundColor: note.color || '#fbbf24',
              }}
            />
          ))}
          {shapes.map((shape) => (
            <div
              key={`mini-shape-${shape.id}`}
              className="absolute w-1.5 h-1.5 rounded-full"
              style={{
                left: `${Math.max(2, Math.min(156, (shape.x / 2000) * 160))}px`,
                top: `${Math.max(2, Math.min(58, (shape.y / 1400) * 64))}px`,
                backgroundColor: shape.color || '#38bdf8',
              }}
            />
          ))}
          {images.map((img) => (
            <div
              key={`mini-img-${img.id}`}
              className="absolute w-2 h-1.5 rounded-sm bg-slate-300/70"
              style={{
                left: `${Math.max(2, Math.min(156, (img.x / 2000) * 160))}px`,
                top: `${Math.max(2, Math.min(58, (img.y / 1400) * 64))}px`,
              }}
            />
          ))}
        </div>
      </div>

      {/* ================= CONTEXTUAL INSPECTOR PANEL (WHEN NODE/NOTE SELECTED) ================= */}
      {(selectedNote || selectedShape || selectedSystemNode) && !selectedImage && showInspector && (
        <div className="absolute inset-x-3 bottom-16 top-auto max-h-[52vh] overflow-y-auto sm:inset-x-auto sm:bottom-auto sm:top-20 sm:right-4 sm:w-72 sm:max-h-[calc(100vh-10rem)] z-40 rounded-xl bg-slate-900/90 backdrop-blur-xl shadow-2xl border border-white/10 p-4 flex flex-col gap-3 animate-fade-in text-xs select-none custom-scrollbar">
          <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
            <span className="font-semibold text-slate-100 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-indigo-400">tune</span>
              <span>
                {selectedNote
                  ? 'Propiedades de Nota'
                  : selectedShape
                    ? 'Propiedades de Nodo'
                    : 'Nodo de Arquitectura'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setShowInspector(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/[0.06]"
              title="Cerrar inspector"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>

          {selectedSystemNode && (
            <div className="space-y-2.5">
              <div>
                <div className="text-[11px] text-slate-400 mb-0.5">Identificador</div>
                <div className="text-slate-100 font-semibold">{selectedSystemNode.title}</div>
                <p className="text-slate-400 mt-1 leading-relaxed">{selectedSystemNode.subtitle}</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-white/10 text-[11px]">
                <span className="text-slate-400">Estado</span>
                <span className="text-emerald-400 font-medium">{selectedSystemNode.statusLabel}</span>
              </div>
            </div>
          )}

          {selectedNote && (
            <>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-400">Etiqueta</label>
                <input
                  type="text"
                  value={selectedNote.tag}
                  onFocus={() => {
                    preGestureSnapshotRef.current = createSnapshot();
                  }}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStickyNotes((prev) =>
                      prev.map((n) => (n.id === selectedNote.id ? { ...n, tag: val } : n))
                    );
                  }}
                  onBlur={() => {
                    if (preGestureSnapshotRef.current) {
                      recordHistory(preGestureSnapshotRef.current);
                      preGestureSnapshotRef.current = null;
                    }
                  }}
                  className="w-full bg-[#070b14] px-2.5 py-1.5 rounded-lg border border-white/10 text-slate-100 text-xs outline-none focus:border-indigo-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-400">Contenido</label>
                <textarea
                  rows={3}
                  value={selectedNote.content}
                  onFocus={() => {
                    preGestureSnapshotRef.current = createSnapshot();
                  }}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStickyNotes((prev) =>
                      prev.map((n) => (n.id === selectedNote.id ? { ...n, content: val } : n))
                    );
                  }}
                  onBlur={() => {
                    if (preGestureSnapshotRef.current) {
                      recordHistory(preGestureSnapshotRef.current);
                      preGestureSnapshotRef.current = null;
                    }
                  }}
                  className="w-full bg-[#070b14] px-2.5 py-1.5 rounded-lg border border-white/10 text-slate-100 text-xs outline-none focus:border-indigo-400 resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-slate-400">Acento visual</label>
                <div className="flex items-center gap-2">
                  {[
                    { hex: '#fbbf24', critical: true },
                    { hex: '#34d399', critical: false },
                    { hex: '#38bdf8', critical: false },
                    { hex: '#a855f7', critical: false },
                    { hex: '#f87171', critical: true },
                  ].map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => {
                        recordHistory();
                        setStickyNotes((prev) =>
                          prev.map((n) =>
                            n.id === selectedNote.id ? { ...n, color: c.hex, isCritical: c.critical } : n
                          )
                        );
                      }}
                      className={`w-5 h-5 rounded-full border-2 transition-transform ${
                        selectedNote.color === c.hex
                          ? 'scale-110 border-white'
                          : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleLinkWithAgenda(selectedNote)}
                className="w-full py-2 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-400/25 font-medium flex items-center justify-center gap-1.5 transition-colors"
              >
                <span className="material-symbols-outlined text-[15px]">event_upcoming</span>
                <span>Vincular Agenda</span>
              </button>
            </>
          )}

          {selectedShape && (
            <>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-400">Etiqueta del nodo</label>
                <input
                  type="text"
                  value={selectedShape.label}
                  onFocus={() => {
                    preGestureSnapshotRef.current = createSnapshot();
                  }}
                  onChange={(e) => {
                    const val = e.target.value;
                    setShapes((prev) =>
                      prev.map((s) => (s.id === selectedShape.id ? { ...s, label: val } : s))
                    );
                  }}
                  onBlur={() => {
                    if (preGestureSnapshotRef.current) {
                      recordHistory(preGestureSnapshotRef.current);
                      preGestureSnapshotRef.current = null;
                    }
                  }}
                  className="w-full bg-[#070b14] px-2.5 py-1.5 rounded-lg border border-white/10 text-slate-100 text-xs outline-none focus:border-indigo-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-slate-400">Color del icono</label>
                <div className="flex items-center gap-2">
                  {['#34d399', '#38bdf8', '#818cf8', '#f43f5e', '#fbbf24', '#a855f7'].map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => {
                        recordHistory();
                        setShapes((prev) =>
                          prev.map((s) => (s.id === selectedShape.id ? { ...s, color: col } : s))
                        );
                      }}
                      className={`w-5 h-5 rounded-full border-2 transition-transform ${
                        selectedShape.color === col
                          ? 'scale-110 border-white'
                          : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          {(selectedNote || selectedShape) && (
            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              {selectedNote && (
                <button
                  type="button"
                  onClick={() => handleDuplicate(selectedNote)}
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 font-medium transition-colors"
                >
                  Duplicar
                </button>
              )}
              <button
                type="button"
                onClick={() => handleDelete()}
                className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-medium transition-colors ml-auto"
              >
                Eliminar
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
