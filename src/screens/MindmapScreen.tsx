import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { ScreenId } from '../types';
import {
  AiDiagramType,
  DiagramEdge,
  DiagramNode,
  DiagramProject,
  DiagramTemplate,
  EdgeLineStyle,
  EdgeMarker,
  EdgeRouting,
  NodeKind,
  PortDirection,
  ShapeCatalogItem,
} from '../types/diagram';
import { DIAGRAM_TEMPLATES, SHAPE_CATALOG } from '../data/diagramTemplates';
import {
  AlignmentGuide,
  applyHierarchicalAutoLayout,
  buildDiagramSvgString,
  buildMermaidCode,
  computeEdgeGeometry,
  computeSnapAndGuides,
  findEnclosingContainer,
  getPortPoint,
  isContainerKind,
  recomputeContainerBounds,
} from '../utils/diagramLayout';
import { DiagramNodeCard } from '../components/mindmap/DiagramNodeCard';
import { ShapeLibrarySidebar } from '../components/mindmap/ShapeLibrarySidebar';
import { DiagramInspector } from '../components/mindmap/DiagramInspector';
import {
  AiDiagramModal,
  MermaidExportModal,
  TemplatesModal,
} from '../components/mindmap/DiagramModals';

interface MindmapScreenProps {
  onNavigate: (screen: ScreenId) => void;
}

interface GraphSnapshot {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

function getDefaultDimensions(kind: NodeKind): { width: number; height: number } {
  const match = SHAPE_CATALOG.find((s) => s.kind === kind);
  if (match) {
    return { width: match.defaultWidth, height: match.defaultHeight };
  }
  return { width: 236, height: 128 };
}

export const MindmapScreen: React.FC<MindmapScreenProps> = () => {
  // Initial projects seeded from templates
  const [projects, setProjects] = useState<DiagramProject[]>(() =>
    DIAGRAM_TEMPLATES.slice(0, 4).map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      category: t.category,
      nodes: t.nodes.map((n) => ({ ...n })),
      edges: t.edges.map((e) => ({ ...e })),
    }))
  );
  const [activeProjectId, setActiveProjectId] = useState<string>(
    DIAGRAM_TEMPLATES[0].id
  );

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0],
    [projects, activeProjectId]
  );

  // Undo / Redo Stacks per session
  const [past, setPast] = useState<GraphSnapshot[]>([]);
  const [future, setFuture] = useState<GraphSnapshot[]>([]);

  // Viewport Pan & Zoom
  const [zoom, setZoom] = useState<number>(0.92);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 40, y: 20 });
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);
  const [isLibraryOpen, setIsLibraryOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  // Selection State
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Dragging State
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number }>({
    x: 0,
    y: 0,
    panX: 0,
    panY: 0,
  });

  const dragNodeRef = useRef<{
    nodeId: string;
    startClientX: number;
    startClientY: number;
    origPositions: Map<string, { x: number; y: number }>;
    snapshotBefore: GraphSnapshot;
    moved: boolean;
  } | null>(null);

  const [alignmentGuides, setAlignmentGuides] = useState<AlignmentGuide[]>([]);

  // Port-to-port connection drag state
  const [connectingFrom, setConnectingFrom] = useState<{
    nodeId: string;
    port: PortDirection;
    pointerWorld: { x: number; y: number };
  } | null>(null);

  // UI Popovers & Modals
  const [showTemplatesModal, setShowTemplatesModal] = useState<boolean>(false);
  const [showAiModal, setShowAiModal] = useState<boolean>(false);
  const [showExportMenu, setShowExportMenu] = useState<boolean>(false);
  const [showMermaidModal, setShowMermaidModal] = useState<boolean>(false);
  const [mermaidCode, setMermaidCode] = useState<string>('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // AI Generator State
  const [aiType, setAiType] = useState<AiDiagramType>('auto');
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const canvasViewportRef = useRef<HTMLDivElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const updateActiveGraph = useCallback(
    (
      updater: (prev: GraphSnapshot) => GraphSnapshot,
      recordHistory = true
    ) => {
      setProjects((prevProjects) =>
        prevProjects.map((proj) => {
          if (proj.id !== activeProjectId) return proj;
          const current: GraphSnapshot = {
            nodes: proj.nodes,
            edges: proj.edges,
          };
          if (recordHistory) {
            setPast((p) => [...p.slice(-39), current]);
            setFuture([]);
          }
          const next = updater(current);
          return { ...proj, nodes: next.nodes, edges: next.edges };
        })
      );
    },
    [activeProjectId]
  );

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [
      { nodes: activeProject.nodes, edges: activeProject.edges },
      ...f.slice(0, 39),
    ]);
    setProjects((prev) =>
      prev.map((p) =>
        p.id === activeProjectId
          ? { ...p, nodes: previous.nodes, edges: previous.edges }
          : p
      )
    );
    showToast('Deshacer aplicado');
  }, [past, activeProject, activeProjectId, showToast]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [
      ...p.slice(-39),
      { nodes: activeProject.nodes, edges: activeProject.edges },
    ]);
    setProjects((prev) =>
      prev.map((p) =>
        p.id === activeProjectId
          ? { ...p, nodes: next.nodes, edges: next.edges }
          : p
      )
    );
    showToast('Rehacer aplicado');
  }, [future, activeProject, activeProjectId, showToast]);

  const selectedNode = useMemo(
    () => activeProject.nodes.find((n) => n.id === selectedNodeId) || null,
    [activeProject.nodes, selectedNodeId]
  );

  const selectedEdge = useMemo(
    () => activeProject.edges.find((e) => e.id === selectedEdgeId) || null,
    [activeProject.edges, selectedEdgeId]
  );

  const parentContainer = useMemo(() => {
    if (!selectedNode?.parentId) return null;
    return activeProject.nodes.find((n) => n.id === selectedNode.parentId) || null;
  }, [selectedNode, activeProject.nodes]);

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      updateActiveGraph((prev) => ({
        nodes: prev.nodes
          .filter((n) => n.id !== nodeId)
          .map((n) => (n.parentId === nodeId ? { ...n, parentId: undefined } : n)),
        edges: prev.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
      }));
      setSelectedNodeId((cur) => (cur === nodeId ? null : cur));
      showToast('Nodo eliminado');
    },
    [updateActiveGraph, showToast]
  );

  const handleDeleteEdge = useCallback(
    (edgeId: string) => {
      updateActiveGraph((prev) => ({
        ...prev,
        edges: prev.edges.filter((e) => e.id !== edgeId),
      }));
      setSelectedEdgeId((cur) => (cur === edgeId ? null : cur));
      showToast('Conector eliminado');
    },
    [updateActiveGraph, showToast]
  );

  const handleDuplicateNode = useCallback(
    (nodeId: string) => {
      const target = activeProject.nodes.find((n) => n.id === nodeId);
      if (!target) return;
      const clone: DiagramNode = {
        ...target,
        id: `n-${Date.now()}`,
        title: `${target.title} (Copia)`,
        x: target.x + 36,
        y: target.y + 36,
        fields: target.fields?.map((f) => ({ ...f, id: `f-${Date.now()}-${Math.random()}` })),
        attributes: target.attributes ? [...target.attributes] : undefined,
        methods: target.methods ? [...target.methods] : undefined,
        tags: target.tags ? [...target.tags] : undefined,
      };
      updateActiveGraph((prev) => ({
        ...prev,
        nodes: recomputeContainerBounds([...prev.nodes, clone]),
      }));
      setSelectedNodeId(clone.id);
      setSelectedEdgeId(null);
      showToast('Nodo duplicado');
    },
    [activeProject.nodes, updateActiveGraph, showToast]
  );

  // Keyboard shortcuts: Undo, Redo, Delete, Duplicate, Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isEditingText =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        (e.target as HTMLElement)?.isContentEditable;

      if (isEditingText) return;

      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        (meta && e.key.toLowerCase() === 'y') ||
        (meta && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        handleRedo();
      } else if (meta && e.key.toLowerCase() === 'd' && selectedNodeId) {
        e.preventDefault();
        handleDuplicateNode(selectedNodeId);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedNodeId) {
          e.preventDefault();
          handleDeleteNode(selectedNodeId);
        } else if (selectedEdgeId) {
          e.preventDefault();
          handleDeleteEdge(selectedEdgeId);
        }
      } else if (e.key === 'Escape') {
        setSelectedNodeId(null);
        setSelectedEdgeId(null);
        setConnectingFrom(null);
        setShowExportMenu(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleUndo,
    handleRedo,
    handleDuplicateNode,
    handleDeleteNode,
    handleDeleteEdge,
    selectedNodeId,
    selectedEdgeId,
  ]);

  // Close export dropdown on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  // Coordinate conversions between screen clientX/Y and canvas world X/Y
  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = canvasViewportRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      return {
        x: (clientX - centerX - pan.x) / zoom,
        y: (clientY - centerY - pan.y) / zoom,
      };
    },
    [pan, zoom]
  );

  // Create node from Shape Library item
  const createNodeFromCatalog = useCallback(
    (item: ShapeCatalogItem, worldPos?: { x: number; y: number }) => {
      const pos = worldPos || {
        x: -pan.x / zoom - item.defaultWidth / 2 + (Math.random() * 40 - 20),
        y: -pan.y / zoom - item.defaultHeight / 2 + (Math.random() * 40 - 20),
      };

      const snappedX = snapToGrid ? Math.round(pos.x / 16) * 16 : pos.x;
      const snappedY = snapToGrid ? Math.round(pos.y / 16) * 16 : pos.y;

      const newNode: DiagramNode = {
        id: `n-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        kind: item.kind,
        title: item.preset?.title || item.label,
        description: item.preset?.description || '',
        x: snappedX,
        y: snappedY,
        width: item.defaultWidth,
        height: item.defaultHeight,
        color: item.defaultColor,
        icon: item.preset?.icon || item.icon,
        tags: item.preset?.tags ? [...item.preset.tags] : undefined,
        progress: item.preset?.progress,
        fields: item.preset?.fields
          ? item.preset.fields.map((f, idx) => ({
              ...f,
              id: `f-${Date.now()}-${idx}`,
            }))
          : undefined,
        stereotype: item.preset?.stereotype,
        attributes: item.preset?.attributes
          ? [...item.preset.attributes]
          : undefined,
        methods: item.preset?.methods ? [...item.preset.methods] : undefined,
        technology: item.preset?.technology,
        c4Variant: item.preset?.c4Variant,
        c4ContainerSubType: item.preset?.c4ContainerSubType,
        c4Level: item.preset?.c4Level,
      };

      const container = findEnclosingContainer(newNode, activeProject.nodes);
      if (container) {
        newNode.parentId = container.id;
      }

      updateActiveGraph((prev) => ({
        ...prev,
        nodes: recomputeContainerBounds([...prev.nodes, newNode]),
      }));
      setSelectedNodeId(newNode.id);
      setSelectedEdgeId(null);
      showToast(`Añadido: ${item.label}`);
    },
    [activeProject.nodes, pan, zoom, snapToGrid, updateActiveGraph, showToast]
  );

  // Canvas Drag & Drop from Shape Sidebar
  const handleDropShape = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('application/nexus-shape');
    if (!raw) return;
    try {
      const item = JSON.parse(raw) as ShapeCatalogItem;
      const world = clientToWorld(e.clientX, e.clientY);
      createNodeFromCatalog(item, {
        x: world.x - item.defaultWidth / 2,
        y: world.y - item.defaultHeight / 2,
      });
    } catch {
      // Ignore malformed drop payload
    }
  };

  // Node Pointer Down (Start Drag)
  const handlePointerDownNode = (e: React.PointerEvent, node: DiagramNode) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    setSelectedNodeId(node.id);
    setSelectedEdgeId(null);

    const origPositions = new Map<string, { x: number; y: number }>();
    origPositions.set(node.id, { x: node.x, y: node.y });

    // If dragging a container, move all children with it as a block
    if (isContainerKind(node.kind)) {
      for (const child of activeProject.nodes) {
        if (child.parentId === node.id) {
          origPositions.set(child.id, { x: child.x, y: child.y });
        }
      }
    }

    dragNodeRef.current = {
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origPositions,
      snapshotBefore: {
        nodes: activeProject.nodes.map((n) => ({ ...n })),
        edges: activeProject.edges.map((ed) => ({ ...ed })),
      },
      moved: false,
    };
  };

  // Canvas Background Pointer Down (Start Pan)
  const handlePointerDownCanvas = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  // Global Canvas Pointer Move (Dragging Node, Connecting Port, or Panning)
  const handlePointerMoveCanvas = (e: React.PointerEvent<HTMLDivElement>) => {
    if (connectingFrom) {
      setConnectingFrom((prev) =>
        prev
          ? { ...prev, pointerWorld: clientToWorld(e.clientX, e.clientY) }
          : null
      );
      return;
    }

    if (dragNodeRef.current) {
      const drag = dragNodeRef.current;
      const dx = (e.clientX - drag.startClientX) / zoom;
      const dy = (e.clientY - drag.startClientY) / zoom;
      if (Math.hypot(dx, dy) > 2) drag.moved = true;

      const movingOrig = drag.origPositions.get(drag.nodeId);
      const movingNode = activeProject.nodes.find((n) => n.id === drag.nodeId);
      if (!movingOrig || !movingNode) return;

      const rawX = movingOrig.x + dx;
      const rawY = movingOrig.y + dy;

      const { x: snappedX, y: snappedY, guides } = isContainerKind(
        movingNode.kind
      )
        ? {
            x: snapToGrid ? Math.round(rawX / 16) * 16 : rawX,
            y: snapToGrid ? Math.round(rawY / 16) * 16 : rawY,
            guides: [],
          }
        : computeSnapAndGuides(
            movingNode,
            rawX,
            rawY,
            activeProject.nodes,
            snapToGrid
          );

      setAlignmentGuides(guides);

      const finalDx = snappedX - movingOrig.x;
      const finalDy = snappedY - movingOrig.y;

      updateActiveGraph(
        (prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) => {
            const orig = drag.origPositions.get(n.id);
            if (!orig) return n;
            return { ...n, x: orig.x + finalDx, y: orig.y + finalDy };
          }),
        }),
        false
      );
      return;
    }

    if (isPanning) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setPan({
        x: panStartRef.current.panX + dx,
        y: panStartRef.current.panY + dy,
      });
    }
  };

  // Global Canvas Pointer Up (Commit drag + container containment + history)
  const handlePointerUpCanvas = () => {
    setIsPanning(false);
    setAlignmentGuides([]);

    if (connectingFrom) {
      setConnectingFrom(null);
    }

    if (dragNodeRef.current) {
      const drag = dragNodeRef.current;
      dragNodeRef.current = null;

      if (drag.moved) {
        // Record history snapshot from before drag started, and resolve parentId containment
        setPast((p) => [...p.slice(-39), drag.snapshotBefore]);
        setFuture([]);

        setProjects((prevProjects) =>
          prevProjects.map((proj) => {
            if (proj.id !== activeProjectId) return proj;
            const movedNode = proj.nodes.find((n) => n.id === drag.nodeId);
            let nextNodes = proj.nodes;

            if (movedNode && !isContainerKind(movedNode.kind)) {
              const container = findEnclosingContainer(movedNode, proj.nodes);
              const nextParentId = container?.id;
              if (movedNode.parentId !== nextParentId) {
                nextNodes = nextNodes.map((n) =>
                  n.id === movedNode.id ? { ...n, parentId: nextParentId } : n
                );
              }
            }

            return {
              ...proj,
              nodes: recomputeContainerBounds(nextNodes),
            };
          })
        );
      }
    }
  };

  // Start & Complete Port Connection
  const handleStartPortConnect = (
    e: React.PointerEvent,
    nodeId: string,
    port: PortDirection
  ) => {
    const node = activeProject.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    const pt = getPortPoint(node, port);
    setConnectingFrom({
      nodeId,
      port,
      pointerWorld: pt,
    });
  };

  const handleCompletePortConnect = (
    _e: React.PointerEvent,
    targetNodeId: string,
    targetPort: PortDirection
  ) => {
    if (!connectingFrom || connectingFrom.nodeId === targetNodeId) {
      setConnectingFrom(null);
      return;
    }

    const srcNode = activeProject.nodes.find(
      (n) => n.id === connectingFrom.nodeId
    );
    const tgtNode = activeProject.nodes.find((n) => n.id === targetNodeId);
    const isMindmapEdge =
      srcNode &&
      tgtNode &&
      (srcNode.kind === 'mindmap_card' || srcNode.kind === 'radial') &&
      (tgtNode.kind === 'mindmap_card' || tgtNode.kind === 'radial');

    const newEdge: DiagramEdge = {
      id: `e-${Date.now()}`,
      source: connectingFrom.nodeId,
      target: targetNodeId,
      sourcePort: connectingFrom.port,
      targetPort,
      routing: isMindmapEdge ? 'bezier' : 'orthogonal',
      lineStyle: 'solid',
      markerEnd: 'filled_arrow',
      label: srcNode?.kind.startsWith('c4_') ? 'Usa' : undefined,
      techLabel: srcNode?.kind.startsWith('c4_') ? '[HTTPS]' : undefined,
    };

    updateActiveGraph((prev) => ({
      ...prev,
      edges: [...prev.edges, newEdge],
    }));
    setSelectedEdgeId(newEdge.id);
    setSelectedNodeId(null);
    setConnectingFrom(null);
    showToast('Conexión creada');
  };

  // Auto-Layout & Fit to Screen
  const handleAutoLayout = useCallback(() => {
    const arranged = applyHierarchicalAutoLayout(
      activeProject.nodes,
      activeProject.edges
    );
    updateActiveGraph(() => arranged);
    setPan({ x: 30, y: 10 });
    setZoom(0.88);
    showToast('Auto-Layout jerárquico aplicado');
  }, [activeProject.nodes, activeProject.edges, updateActiveGraph, showToast]);

  const handleFitScreen = useCallback(() => {
    if (activeProject.nodes.length === 0) {
      setPan({ x: 0, y: 0 });
      setZoom(1);
      return;
    }
    const rect = canvasViewportRef.current?.getBoundingClientRect();
    const viewW = rect?.width || 1100;
    const viewH = rect?.height || 700;

    const minX = Math.min(...activeProject.nodes.map((n) => n.x));
    const minY = Math.min(...activeProject.nodes.map((n) => n.y));
    const maxX = Math.max(...activeProject.nodes.map((n) => n.x + n.width));
    const maxY = Math.max(...activeProject.nodes.map((n) => n.y + n.height));

    const contentW = Math.max(200, maxX - minX);
    const contentH = Math.max(200, maxY - minY);
    const nextZoom = Math.min(
      1.15,
      Math.max(0.4, Math.min((viewW - 340) / contentW, (viewH - 180) / contentH))
    );
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    setZoom(Number(nextZoom.toFixed(2)));
    setPan({ x: -cx * nextZoom, y: -cy * nextZoom });
  }, [activeProject.nodes]);

  // Apply Template
  const handleApplyTemplate = (tpl: DiagramTemplate) => {
    const existing = projects.find((p) => p.id === tpl.id);
    if (existing) {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === tpl.id
            ? {
                ...p,
                nodes: tpl.nodes.map((n) => ({ ...n })),
                edges: tpl.edges.map((e) => ({ ...e })),
              }
            : p
        )
      );
      setActiveProjectId(tpl.id);
    } else {
      const nextProj: DiagramProject = {
        id: tpl.id,
        title: tpl.title,
        description: tpl.description,
        category: tpl.category,
        nodes: tpl.nodes.map((n) => ({ ...n })),
        edges: tpl.edges.map((e) => ({ ...e })),
      };
      setProjects((prev) => [...prev, nextProj]);
      setActiveProjectId(tpl.id);
    }
    setPast([]);
    setFuture([]);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setShowTemplatesModal(false);
    setPan({ x: 30, y: 10 });
    setZoom(0.86);
    showToast(`Plantilla cargada: ${tpl.title}`);
  };

  // AI Diagram Generation
  const handleAiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    setIsGenerating(true);
    setAiError(null);

    try {
      const res = await fetch('/api/mindmap/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: aiPrompt.trim(),
          diagramType: aiType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Error generando diagrama con Gemini');
      }

      const rawNodes: any[] = Array.isArray(data.nodes) ? data.nodes : [];
      const rawEdges: any[] = Array.isArray(data.edges) ? data.edges : [];
      if (rawNodes.length === 0) {
        throw new Error('La IA no devolvió nodos válidos. Intenta detallar un poco más.');
      }

      const normalizedNodes: DiagramNode[] = rawNodes.map((rn, idx) => {
        const kind: NodeKind = (rn.kind as NodeKind) || 'mindmap_card';
        const dims = getDefaultDimensions(kind);
        return {
          id: String(rn.id || `ai-n-${idx}`),
          kind,
          title: String(rn.title || 'Nodo IA'),
          description: rn.description ? String(rn.description) : undefined,
          technology: rn.technology ? String(rn.technology) : undefined,
          c4Variant: rn.c4Variant === 'external' ? 'external' : 'internal',
          color: String(rn.color || '#6366f1'),
          icon: rn.icon ? String(rn.icon) : undefined,
          parentId: rn.parentId ? String(rn.parentId) : undefined,
          tags: Array.isArray(rn.tags) ? rn.tags.map(String) : undefined,
          progress: typeof rn.progress === 'number' ? rn.progress : undefined,
          fields: Array.isArray(rn.fields)
            ? rn.fields.map((f: any, fIdx: number) => ({
                id: `f-${idx}-${fIdx}`,
                name: String(f.name || 'col'),
                type: String(f.type || 'TEXT'),
                isPrimary: Boolean(f.isPrimary),
                isForeign: Boolean(f.isForeign),
              }))
            : undefined,
          attributes: Array.isArray(rn.attributes)
            ? rn.attributes.map(String)
            : undefined,
          methods: Array.isArray(rn.methods) ? rn.methods.map(String) : undefined,
          x: 0,
          y: 0,
          width: dims.width,
          height:
            kind === 'erd_table' && Array.isArray(rn.fields)
              ? Math.max(dims.height, 68 + rn.fields.length * 32)
              : dims.height,
        };
      });

      const nodeIds = new Set(normalizedNodes.map((n) => n.id));
      const normalizedEdges: DiagramEdge[] = rawEdges
        .filter((re) => nodeIds.has(String(re.source)) && nodeIds.has(String(re.target)))
        .map((re, idx) => ({
          id: String(re.id || `ai-e-${idx}`),
          source: String(re.source),
          target: String(re.target),
          routing: (['bezier', 'orthogonal', 'straight'].includes(re.routing)
            ? re.routing
            : aiType === 'mindmap'
            ? 'bezier'
            : 'orthogonal') as EdgeRouting,
          lineStyle: (re.lineStyle === 'dashed' ? 'dashed' : 'solid') as EdgeLineStyle,
          markerEnd: ([
            'arrow',
            'filled_arrow',
            'hollow_triangle',
            'diamond',
            'none',
          ].includes(re.markerEnd)
            ? re.markerEnd
            : 'filled_arrow') as EdgeMarker,
          label: re.label ? String(re.label) : undefined,
          techLabel: re.techLabel ? String(re.techLabel) : undefined,
          cardinality: re.cardinality ? String(re.cardinality) : undefined,
        }));

      const arranged = applyHierarchicalAutoLayout(normalizedNodes, normalizedEdges);

      const newProjId = `ai-${Date.now()}`;
      const newProj: DiagramProject = {
        id: newProjId,
        title: String(data.title || 'Diagrama IA'),
        description: String(data.description || aiPrompt.trim()),
        category: aiType === 'mindmap' ? 'general' : 'engineering',
        nodes: arranged.nodes,
        edges: arranged.edges,
      };

      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(newProjId);
      setPast([]);
      setFuture([]);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setPan({ x: 30, y: 10 });
      setZoom(0.86);
      setShowAiModal(false);
      setAiPrompt('');
      showToast(`✨ Diagrama "${newProj.title}" generado con Auto-Layout`);
    } catch (err: any) {
      setAiError(err?.message || 'No se pudo generar el diagrama.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Multi-Format Exports
  const handleExportPng = async () => {
    setShowExportMenu(false);
    const el = document.getElementById('hybrid-diagram-canvas');
    if (!el) return;
    try {
      showToast('Generando imagen PNG...');
      const canvas = await html2canvas(el, {
        scale: 2,
        backgroundColor: '#090d16',
        useCORS: true,
      });
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = `${activeProject.title
        .toLowerCase()
        .replace(/\s+/g, '_')}.png`;
      link.click();
      showToast('PNG exportado con éxito');
    } catch {
      showToast('Error al exportar PNG');
    }
  };

  const handleExportSvg = () => {
    setShowExportMenu(false);
    const svgString = buildDiagramSvgString(
      activeProject.nodes,
      activeProject.edges,
      activeProject.title
    );
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeProject.title
      .toLowerCase()
      .replace(/\s+/g, '_')}.svg`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('SVG vectorial exportado');
  };

  const handleExportJson = () => {
    setShowExportMenu(false);
    const json = JSON.stringify(activeProject, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeProject.title
      .toLowerCase()
      .replace(/\s+/g, '_')}.nexus.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Respaldo JSON descargado');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
          throw new Error('Formato inválido');
        }
        const id = `imp-${Date.now()}`;
        const imported: DiagramProject = {
          id,
          title: String(parsed.title || file.name.replace(/\.json$/i, '')),
          description: String(parsed.description || 'Diagrama importado'),
          category: parsed.category === 'general' ? 'general' : 'engineering',
          nodes: parsed.nodes,
          edges: parsed.edges,
        };
        setProjects((prev) => [imported, ...prev]);
        setActiveProjectId(id);
        setSelectedNodeId(null);
        setSelectedEdgeId(null);
        showToast(`Importado: ${imported.title}`);
      } catch {
        showToast('El archivo JSON no tiene estructura válida de diagrama');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleOpenMermaid = () => {
    setShowExportMenu(false);
    setMermaidCode(
      buildMermaidCode(
        activeProject.nodes,
        activeProject.edges,
        activeProject.title
      )
    );
    setShowMermaidModal(true);
  };

  // Search matching
  const q = searchQuery.trim().toLowerCase();
  const isSearching = q.length > 0;
  const nodeMatchesSearch = (n: DiagramNode) =>
    n.title.toLowerCase().includes(q) ||
    (n.description || '').toLowerCase().includes(q) ||
    (n.technology || '').toLowerCase().includes(q) ||
    (n.tags || []).some((t) => t.toLowerCase().includes(q));

  // Ordered nodes: Containers render below non-containers
  const orderedNodes = useMemo(() => {
    const containers = activeProject.nodes.filter((n) => isContainerKind(n.kind));
    const regular = activeProject.nodes.filter((n) => !isContainerKind(n.kind));
    return [...containers, ...regular];
  }, [activeProject.nodes]);

  const childCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of activeProject.nodes) {
      if (n.parentId) {
        map.set(n.parentId, (map.get(n.parentId) || 0) + 1);
      }
    }
    return map;
  }, [activeProject.nodes]);

  const nodeMap = useMemo(
    () => new Map(activeProject.nodes.map((n) => [n.id, n])),
    [activeProject.nodes]
  );

  // Selected Edge Popover screen coordinates
  const selectedEdgePopoverPos = useMemo(() => {
    if (!selectedEdge) return null;
    const s = nodeMap.get(selectedEdge.source);
    const t = nodeMap.get(selectedEdge.target);
    if (!s || !t) return null;
    const { labelPoint } = computeEdgeGeometry(selectedEdge, s, t);
    const rect = canvasViewportRef.current?.getBoundingClientRect();
    const w = rect?.width || 1100;
    const h = rect?.height || 700;
    const sx = w / 2 + pan.x + labelPoint.x * zoom;
    const sy = h / 2 + pan.y + labelPoint.y * zoom;
    return {
      left: Math.max(290, Math.min(w - 360, sx - 160)),
      top: Math.max(82, Math.min(h - 210, sy + 20)),
    };
  }, [selectedEdge, nodeMap, pan, zoom]);

  // Mini-map bounding box calculation
  const minimapBounds = useMemo(() => {
    if (activeProject.nodes.length === 0) {
      return { minX: -500, minY: -350, width: 1000, height: 700 };
    }
    const minX = Math.min(...activeProject.nodes.map((n) => n.x)) - 120;
    const minY = Math.min(...activeProject.nodes.map((n) => n.y)) - 120;
    const maxX = Math.max(...activeProject.nodes.map((n) => n.x + n.width)) + 120;
    const maxY = Math.max(...activeProject.nodes.map((n) => n.y + n.height)) + 120;
    return {
      minX,
      minY,
      width: Math.max(600, maxX - minX),
      height: Math.max(420, maxY - minY),
    };
  }, [activeProject.nodes]);

  return (
    <div className="relative w-full h-[calc(100vh-4rem)] bg-[#090d16] text-slate-100 overflow-hidden select-none">
      {/* Hidden JSON import input */}
      <input
        ref={jsonFileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportJson}
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#131b30]/95 backdrop-blur-xl border border-indigo-400/40 shadow-2xl text-xs font-semibold text-white flex items-center gap-2 animate-fade-in">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* TOP FLOATING COMMAND TOOLBAR (never inside overflow-x-auto so dropdowns don't clip) */}
      <div className="absolute top-2.5 sm:top-3.5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1rem)] sm:w-auto max-w-[96%] flex flex-wrap justify-center items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-2xl bg-[#0e1424]/92 backdrop-blur-2xl border border-white/10 shadow-2xl">
        {/* Project Selector */}
        <select
          value={activeProject.id}
          onChange={(e) => {
            setActiveProjectId(e.target.value);
            setPast([]);
            setFuture([]);
            setSelectedNodeId(null);
            setSelectedEdgeId(null);
          }}
          className="max-w-[205px] bg-[#161f36] text-white px-2.5 py-1.5 rounded-xl text-xs font-semibold outline-none border border-white/10 focus:border-indigo-400 truncate"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>

        <div className="w-px h-5 bg-white/10 shrink-0" />

        {/* Templates */}
        <button
          type="button"
          onClick={() => setShowTemplatesModal(true)}
          className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-100 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <span className="material-symbols-outlined text-[16px] text-indigo-300">
            dashboard_customize
          </span>
          <span>Plantillas</span>
        </button>

        {/* Generate with AI */}
        <button
          type="button"
          onClick={() => {
            setAiError(null);
            setShowAiModal(true);
          }}
          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-indigo-500/20 hover:opacity-95 whitespace-nowrap shrink-0 transition-all"
        >
          <span className="material-symbols-outlined text-[16px]">
            auto_awesome
          </span>
          <span>Generar con IA</span>
        </button>

        {/* Hierarchical Auto-Layout */}
        <button
          type="button"
          onClick={handleAutoLayout}
          className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-100 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          title="Ordenar jerárquicamente sin cruces"
        >
          <span className="material-symbols-outlined text-[16px] text-sky-300">
            account_tree
          </span>
          <span>Auto-Layout</span>
        </button>

        <div className="w-px h-5 bg-white/10 shrink-0" />

        {/* Undo / Redo / Snap */}
        <button
          type="button"
          disabled={past.length === 0}
          onClick={handleUndo}
          className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-35 text-slate-200 flex items-center justify-center shrink-0"
          title="Deshacer (Ctrl+Z)"
        >
          <span className="material-symbols-outlined text-[16px]">undo</span>
        </button>
        <button
          type="button"
          disabled={future.length === 0}
          onClick={handleRedo}
          className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-35 text-slate-200 flex items-center justify-center shrink-0"
          title="Rehacer (Ctrl+Y)"
        >
          <span className="material-symbols-outlined text-[16px]">redo</span>
        </button>
        <button
          type="button"
          onClick={() => setSnapToGrid((s) => !s)}
          className={`px-2 py-1.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
            snapToGrid
              ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200'
              : 'bg-white/5 border-white/10 text-slate-400'
          }`}
          title="Ajuste magnético a cuadrícula"
        >
          <span className="material-symbols-outlined text-[15px]">grid_on</span>
          <span>Snap</span>
        </button>

        {/* Search */}
        <div className="relative flex items-center shrink-0">
          <span className="material-symbols-outlined absolute left-2 text-slate-400 text-[15px]">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar nodos..."
            className="w-28 focus:w-36 transition-all bg-[#161f36] text-white pl-7 pr-2 py-1.5 rounded-xl text-xs border border-white/10 focus:border-indigo-400 outline-none"
          />
        </div>

        {/* Multi-Format Export Dropdown */}
        <div ref={exportMenuRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setShowExportMenu((v) => !v)}
            className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[16px] text-emerald-400">
              ios_share
            </span>
            <span>Exportar</span>
            <span className="material-symbols-outlined text-[14px] text-slate-400">
              expand_more
            </span>
          </button>

          {showExportMenu && (
            <div className="absolute right-0 top-11 w-56 rounded-2xl bg-[#111829]/98 backdrop-blur-2xl border border-white/15 shadow-2xl p-1.5 z-50 space-y-1 animate-fade-in">
              <button
                type="button"
                onClick={handleExportPng}
                className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-slate-100 hover:bg-white/10 flex items-center gap-2.5"
              >
                <span className="material-symbols-outlined text-[16px] text-emerald-400">
                  image
                </span>
                <span>Exportar PNG (2x)</span>
              </button>
              <button
                type="button"
                onClick={handleExportSvg}
                className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-slate-100 hover:bg-white/10 flex items-center gap-2.5"
              >
                <span className="material-symbols-outlined text-[16px] text-sky-400">
                  polyline
                </span>
                <span>Exportar SVG Vectorial</span>
              </button>
              <button
                type="button"
                onClick={handleOpenMermaid}
                className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-slate-100 hover:bg-white/10 flex items-center gap-2.5"
              >
                <span className="material-symbols-outlined text-[16px] text-purple-400">
                  code
                </span>
                <span>Código Mermaid (.mmd)</span>
              </button>
              <div className="h-px bg-white/10 my-1" />
              <button
                type="button"
                onClick={handleExportJson}
                className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-slate-100 hover:bg-white/10 flex items-center gap-2.5"
              >
                <span className="material-symbols-outlined text-[16px] text-amber-400">
                  data_object
                </span>
                <span>Exportar JSON Editable</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExportMenu(false);
                  jsonFileInputRef.current?.click();
                }}
                className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-slate-300 hover:bg-white/10 flex items-center gap-2.5"
              >
                <span className="material-symbols-outlined text-[16px] text-slate-400">
                  upload_file
                </span>
                <span>Importar JSON</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* LEFT COLLAPSIBLE SHAPE LIBRARY SIDEBAR */}
      <ShapeLibrarySidebar
        isOpen={isLibraryOpen}
        onToggleOpen={() => setIsLibraryOpen((v) => !v)}
        onInsertShape={(item) => createNodeFromCatalog(item)}
      />

      {/* RIGHT CONTEXTUAL INSPECTOR (visible only when node or edge selected) */}
      <DiagramInspector
        selectedNode={selectedNode}
        selectedEdge={selectedEdge}
        parentContainer={parentContainer}
        onUpdateNode={(nodeId, patch) => {
          updateActiveGraph((prev) => ({
            ...prev,
            nodes: prev.nodes.map((n) =>
              n.id === nodeId ? { ...n, ...patch } : n
            ),
          }));
        }}
        onDuplicateNode={handleDuplicateNode}
        onDeleteNode={handleDeleteNode}
        onDetachFromParent={(nodeId) => {
          updateActiveGraph((prev) => ({
            ...prev,
            nodes: prev.nodes.map((n) =>
              n.id === nodeId ? { ...n, parentId: undefined } : n
            ),
          }));
          showToast('Nodo desacoplado del contenedor');
        }}
        onUpdateEdge={(edgeId, patch) => {
          updateActiveGraph((prev) => ({
            ...prev,
            edges: prev.edges.map((ed) =>
              ed.id === edgeId ? { ...ed, ...patch } : ed
            ),
          }));
        }}
        onReverseEdge={(edgeId) => {
          updateActiveGraph((prev) => ({
            ...prev,
            edges: prev.edges.map((ed) =>
              ed.id === edgeId
                ? {
                    ...ed,
                    source: ed.target,
                    target: ed.source,
                    sourcePort: ed.targetPort,
                    targetPort: ed.sourcePort,
                  }
                : ed
            ),
          }));
        }}
        onDeleteEdge={handleDeleteEdge}
        onClose={() => {
          setSelectedNodeId(null);
          setSelectedEdgeId(null);
        }}
      />

      {/* INFINITE DIAGRAMMING CANVAS */}
      <div
        id="hybrid-diagram-canvas"
        ref={canvasViewportRef}
        onPointerDown={handlePointerDownCanvas}
        onPointerMove={handlePointerMoveCanvas}
        onPointerUp={handlePointerUpCanvas}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }}
        onDrop={handleDropShape}
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.08 : -0.08;
            setZoom((z) =>
              Number(Math.min(2.0, Math.max(0.35, z + delta)).toFixed(2))
            );
          }
        }}
        className={`w-full h-full relative overflow-hidden ${
          isPanning ? 'cursor-grabbing' : 'cursor-default'
        }`}
        style={{
          backgroundImage:
            'radial-gradient(rgba(148, 163, 184, 0.16) 1px, transparent 1px)',
          backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      >
        {/* World Transform Layer centered in viewport */}
        <div
          className="absolute left-1/2 top-1/2 origin-center"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          {/* SVG Layer: Edges + Labels + Live Connection + Alignment Guides */}
          <svg
            className="overflow-visible pointer-events-none"
            width="1"
            height="1"
            style={{ position: 'absolute', left: 0, top: 0, zIndex: 10 }}
          >
            <defs>
              <marker
                id="mk-filled-arrow"
                markerWidth="10"
                markerHeight="10"
                refX="8.5"
                refY="3.5"
                orient="auto"
              >
                <path d="M0,0 L8.5,3.5 L0,7 Z" fill="#94a3b8" />
              </marker>
              <marker
                id="mk-filled-arrow-active"
                markerWidth="10"
                markerHeight="10"
                refX="8.5"
                refY="3.5"
                orient="auto"
              >
                <path d="M0,0 L8.5,3.5 L0,7 Z" fill="#818cf8" />
              </marker>
              <marker
                id="mk-open-arrow"
                markerWidth="10"
                markerHeight="10"
                refX="8.5"
                refY="3.5"
                orient="auto"
              >
                <path
                  d="M0,0 L8,3.5 L0,7"
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="1.6"
                />
              </marker>
              <marker
                id="mk-hollow-triangle"
                markerWidth="12"
                markerHeight="12"
                refX="10"
                refY="5"
                orient="auto"
              >
                <path
                  d="M0,0 L10,5 L0,10 Z"
                  fill="#090d16"
                  stroke="#cbd5e1"
                  strokeWidth="1.6"
                />
              </marker>
              <marker
                id="mk-diamond"
                markerWidth="12"
                markerHeight="12"
                refX="11"
                refY="5"
                orient="auto"
              >
                <path d="M0,5 L5,0 L10,5 L5,10 Z" fill="#94a3b8" />
              </marker>
            </defs>

            {/* Alignment Guides */}
            {alignmentGuides.map((g, idx) =>
              g.orientation === 'vertical' ? (
                <line
                  key={`gv-${idx}`}
                  x1={g.position}
                  y1={g.start}
                  x2={g.position}
                  y2={g.end}
                  stroke="#38bdf8"
                  strokeWidth="1.2"
                  strokeDasharray="4 4"
                />
              ) : (
                <line
                  key={`gh-${idx}`}
                  x1={g.start}
                  y1={g.position}
                  x2={g.end}
                  y2={g.position}
                  stroke="#38bdf8"
                  strokeWidth="1.2"
                  strokeDasharray="4 4"
                />
              )
            )}

            {/* Edges */}
            {activeProject.edges.map((edge) => {
              const s = nodeMap.get(edge.source);
              const t = nodeMap.get(edge.target);
              if (!s || !t) return null;
              const { path, labelPoint } = computeEdgeGeometry(edge, s, t);
              const isSel = selectedEdgeId === edge.id;
              const strokeColor = isSel
                ? '#818cf8'
                : edge.color || '#64748b';

              const markerId =
                edge.markerEnd === 'none'
                  ? undefined
                  : edge.markerEnd === 'hollow_triangle'
                  ? 'url(#mk-hollow-triangle)'
                  : edge.markerEnd === 'diamond'
                  ? 'url(#mk-diamond)'
                  : edge.markerEnd === 'arrow'
                  ? 'url(#mk-open-arrow)'
                  : isSel
                  ? 'url(#mk-filled-arrow-active)'
                  : 'url(#mk-filled-arrow)';

              return (
                <g key={edge.id} className="pointer-events-auto cursor-pointer">
                  {/* Wide transparent hit area */}
                  <path
                    d={path}
                    fill="none"
                    stroke="transparent"
                    strokeWidth="18"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedEdgeId(edge.id);
                      setSelectedNodeId(null);
                    }}
                  />
                  <path
                    d={path}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isSel ? 2.8 : 2}
                    strokeDasharray={
                      edge.lineStyle === 'dashed' ? '7 5' : undefined
                    }
                    markerEnd={markerId}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedEdgeId(edge.id);
                      setSelectedNodeId(null);
                    }}
                  />

                  {/* Double label + Cardinality */}
                  {(edge.label || edge.techLabel || edge.cardinality) && (
                    <g
                      transform={`translate(${labelPoint.x}, ${labelPoint.y})`}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedEdgeId(edge.id);
                        setSelectedNodeId(null);
                      }}
                    >
                      <rect
                        x={-78}
                        y={edge.techLabel ? -19 : -12}
                        width={156}
                        height={edge.techLabel ? 36 : 23}
                        rx={8}
                        fill="#0e1424"
                        fillOpacity={0.94}
                        stroke={isSel ? '#818cf8' : 'rgba(255,255,255,0.14)'}
                        strokeWidth={1}
                      />
                      {(edge.label || edge.cardinality) && (
                        <text
                          x={0}
                          y={edge.techLabel ? -4 : 3}
                          textAnchor="middle"
                          fill="#f8fafc"
                          fontSize="10"
                          fontWeight="600"
                        >
                          {[edge.label, edge.cardinality]
                            .filter(Boolean)
                            .join(' · ')
                            .slice(0, 26)}
                        </text>
                      )}
                      {edge.techLabel && (
                        <text
                          x={0}
                          y={11}
                          textAnchor="middle"
                          fill="#7dd3fc"
                          fontSize="9"
                          fontFamily="monospace"
                        >
                          {edge.techLabel.slice(0, 26)}
                        </text>
                      )}
                    </g>
                  )}
                </g>
              );
            })}

            {/* Live Connection Drag Preview */}
            {connectingFrom &&
              (() => {
                const src = nodeMap.get(connectingFrom.nodeId);
                if (!src) return null;
                const startPt = getPortPoint(src, connectingFrom.port);
                return (
                  <path
                    d={`M ${startPt.x} ${startPt.y} L ${connectingFrom.pointerWorld.x} ${connectingFrom.pointerWorld.y}`}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="2.5"
                    strokeDasharray="6 4"
                  />
                );
              })()}
          </svg>

          {/* Nodes Layer */}
          {orderedNodes.map((node) => {
            const match = isSearching ? nodeMatchesSearch(node) : false;
            return (
              <DiagramNodeCard
                key={node.id}
                node={node}
                isSelected={selectedNodeId === node.id}
                isSearchMatch={match}
                isDimmed={isSearching && !match}
                isConnectingTarget={
                  Boolean(connectingFrom) &&
                  connectingFrom?.nodeId !== node.id
                }
                childCount={childCountMap.get(node.id) || 0}
                onPointerDownNode={handlePointerDownNode}
                onDoubleClickNode={(_e, nd) => {
                  setSelectedNodeId(nd.id);
                  setSelectedEdgeId(null);
                }}
                onStartPortConnect={handleStartPortConnect}
                onCompletePortConnect={handleCompletePortConnect}
                onQuickAddErdField={(nodeId) => {
                  const target = nodeMap.get(nodeId);
                  if (!target) return;
                  const nextFields = [
                    ...(target.fields || []),
                    {
                      id: `f-${Date.now()}`,
                      name: 'column_name',
                      type: 'VARCHAR(100)',
                    },
                  ];
                  updateActiveGraph((prev) => ({
                    ...prev,
                    nodes: prev.nodes.map((n) =>
                      n.id === nodeId
                        ? {
                            ...n,
                            fields: nextFields,
                            height: Math.max(170, 68 + nextFields.length * 32),
                          }
                        : n
                    ),
                  }));
                  setSelectedNodeId(nodeId);
                }}
              />
            );
          })}
        </div>
      </div>

      {/* COMPACT FLOATING EDGE POPOVER MENU (when clicking an edge) */}
      {selectedEdge && selectedEdgePopoverPos && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            left: `${typeof window !== 'undefined' ? Math.max(12, Math.min(selectedEdgePopoverPos.left, window.innerWidth - 332)) : selectedEdgePopoverPos.left}px`,
            top: `${selectedEdgePopoverPos.top}px`,
          }}
          className="absolute z-40 w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[#0e1424]/95 backdrop-blur-2xl border border-indigo-400/40 shadow-2xl p-3 space-y-2.5 animate-fade-in"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-white">
            <span className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[15px] text-indigo-400">
                timeline
              </span>
              Configurar Conector
            </span>
            <button
              type="button"
              onClick={() => handleDeleteEdge(selectedEdge.id)}
              className="text-rose-400 hover:text-rose-300 text-[10px] font-semibold"
            >
              Eliminar
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'bezier', label: 'Bézier' },
                { id: 'orthogonal', label: '90° Ortog.' },
                { id: 'straight', label: 'Recta' },
              ] as { id: EdgeRouting; label: string }[]
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() =>
                  updateActiveGraph((prev) => ({
                    ...prev,
                    edges: prev.edges.map((ed) =>
                      ed.id === selectedEdge.id ? { ...ed, routing: r.id } : ed
                    ),
                  }))
                }
                className={`py-1 rounded-lg text-[10px] font-semibold border ${
                  selectedEdge.routing === r.id
                    ? 'bg-indigo-500/25 border-indigo-400 text-white'
                    : 'bg-white/5 border-white/10 text-slate-400'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={selectedEdge.label || ''}
              onChange={(e) =>
                updateActiveGraph((prev) => ({
                  ...prev,
                  edges: prev.edges.map((ed) =>
                    ed.id === selectedEdge.id
                      ? { ...ed, label: e.target.value }
                      : ed
                  ),
                }))
              }
              placeholder="Etiqueta principal"
              className="bg-[#161f36] text-white px-2.5 py-1.5 rounded-lg border border-white/10 text-[11px] outline-none"
            />
            <input
              type="text"
              value={selectedEdge.techLabel || ''}
              onChange={(e) =>
                updateActiveGraph((prev) => ({
                  ...prev,
                  edges: prev.edges.map((ed) =>
                    ed.id === selectedEdge.id
                      ? { ...ed, techLabel: e.target.value }
                      : ed
                  ),
                }))
              }
              placeholder="[JSON / HTTPS]"
              className="bg-[#161f36] text-sky-200 font-mono px-2.5 py-1.5 rounded-lg border border-white/10 text-[11px] outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                updateActiveGraph((prev) => ({
                  ...prev,
                  edges: prev.edges.map((ed) =>
                    ed.id === selectedEdge.id
                      ? {
                          ...ed,
                          lineStyle:
                            ed.lineStyle === 'dashed' ? 'solid' : 'dashed',
                        }
                      : ed
                  ),
                }))
              }
              className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-semibold text-slate-200"
            >
              {selectedEdge.lineStyle === 'dashed' ? 'Discontinua' : 'Sólida'}
            </button>
            <select
              value={selectedEdge.markerEnd}
              onChange={(e) =>
                updateActiveGraph((prev) => ({
                  ...prev,
                  edges: prev.edges.map((ed) =>
                    ed.id === selectedEdge.id
                      ? { ...ed, markerEnd: e.target.value as EdgeMarker }
                      : ed
                  ),
                }))
              }
              className="flex-1 bg-[#161f36] text-white px-2 py-1 rounded-lg border border-white/10 text-[10px] outline-none"
            >
              <option value="filled_arrow">Flecha Rellena</option>
              <option value="arrow">Flecha Abierta</option>
              <option value="hollow_triangle">Herencia UML (△)</option>
              <option value="diamond">Composición (◆)</option>
              <option value="none">Sin Punta</option>
            </select>
          </div>
        </div>
      )}

      {/* BOTTOM ZOOM BAR (aligned cleanly next to left sidebar) */}
      <div
        className={`absolute bottom-3 sm:bottom-4 z-30 flex items-center gap-1 px-2 py-1.5 rounded-2xl bg-[#0e1424]/92 backdrop-blur-2xl border border-white/10 shadow-2xl transition-all ${
          isLibraryOpen ? 'left-3 md:left-[17.5rem]' : 'left-3 sm:left-4'
        }`}
      >
        <button
          type="button"
          onClick={() =>
            setZoom((z) => Number(Math.max(0.35, z - 0.1).toFixed(2)))
          }
          className="w-7 h-7 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white flex items-center justify-center"
          title="Alejar"
        >
          <span className="material-symbols-outlined text-[16px]">remove</span>
        </button>
        <span className="px-2 text-xs font-mono font-semibold text-white min-w-[46px] text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() =>
            setZoom((z) => Number(Math.min(2.0, z + 0.1).toFixed(2)))
          }
          className="w-7 h-7 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white flex items-center justify-center"
          title="Acercar"
        >
          <span className="material-symbols-outlined text-[16px]">add</span>
        </button>
        <div className="w-px h-4 bg-white/10 mx-1" />
        <button
          type="button"
          onClick={handleFitScreen}
          className="px-2 py-1 rounded-lg hover:bg-white/10 text-[11px] font-semibold text-slate-300 hover:text-white flex items-center gap-1 whitespace-nowrap"
          title="Ajustar diagrama a la pantalla"
        >
          <span className="material-symbols-outlined text-[15px]">
            fit_screen
          </span>
          <span className="hidden sm:inline">Ajustar</span>
        </button>
      </div>

      {/* BOTTOM-RIGHT RADAR MINI-MAP */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="hidden sm:flex absolute bottom-4 right-4 z-30 w-56 h-40 rounded-2xl bg-[#0e1424]/92 backdrop-blur-2xl border border-white/10 shadow-2xl overflow-hidden flex-col"
      >
        <div className="px-3 py-1.5 border-b border-white/10 flex items-center justify-between text-[10px] font-mono text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            RADAR MAPA
          </span>
          <span>{activeProject.nodes.length} nodos</span>
        </div>
        <div className="relative flex-1 bg-[#080c15]">
          <svg
            viewBox={`${minimapBounds.minX} ${minimapBounds.minY} ${minimapBounds.width} ${minimapBounds.height}`}
            className="w-full h-full"
          >
            {activeProject.edges.map((edge) => {
              const s = nodeMap.get(edge.source);
              const t = nodeMap.get(edge.target);
              if (!s || !t) return null;
              return (
                <line
                  key={`mm-${edge.id}`}
                  x1={s.x + s.width / 2}
                  y1={s.y + s.height / 2}
                  x2={t.x + t.width / 2}
                  y2={t.y + t.height / 2}
                  stroke="rgba(148,163,184,0.35)"
                  strokeWidth={6}
                />
              );
            })}
            {orderedNodes.map((n) => (
              <rect
                key={`mmn-${n.id}`}
                x={n.x}
                y={n.y}
                width={n.width}
                height={n.height}
                rx={12}
                fill={
                  isContainerKind(n.kind)
                    ? 'rgba(99,102,241,0.12)'
                    : n.id === selectedNodeId
                    ? '#818cf8'
                    : n.color || '#6366f1'
                }
                stroke={n.color || '#6366f1'}
                strokeWidth={isContainerKind(n.kind) ? 8 : 0}
                opacity={isContainerKind(n.kind) ? 0.7 : 0.9}
              />
            ))}
          </svg>
        </div>
      </div>

      {/* MODALS */}
      <TemplatesModal
        isOpen={showTemplatesModal}
        onClose={() => setShowTemplatesModal(false)}
        onApplyTemplate={handleApplyTemplate}
      />

      <AiDiagramModal
        isOpen={showAiModal}
        diagramType={aiType}
        prompt={aiPrompt}
        isGenerating={isGenerating}
        errorMsg={aiError}
        onChangeType={setAiType}
        onChangePrompt={setAiPrompt}
        onClose={() => setShowAiModal(false)}
        onSubmit={handleAiSubmit}
      />

      <MermaidExportModal
        isOpen={showMermaidModal}
        code={mermaidCode}
        title={activeProject.title}
        onClose={() => setShowMermaidModal(false)}
        onCopy={async () => {
          await navigator.clipboard.writeText(mermaidCode);
          showToast('Código Mermaid copiado al portapapeles');
        }}
        onDownload={() => {
          const blob = new Blob([mermaidCode], {
            type: 'text/plain;charset=utf-8',
          });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `${activeProject.title
            .toLowerCase()
            .replace(/\s+/g, '_')}.mmd`;
          link.click();
          URL.revokeObjectURL(url);
          showToast('Archivo .mmd descargado');
        }}
      />
    </div>
  );
};
