import { DiagramEdge, DiagramNode, PortDirection } from '../types/diagram';

export interface Point {
  x: number;
  y: number;
}

export interface AlignmentGuide {
  orientation: 'vertical' | 'horizontal';
  position: number;
  start: number;
  end: number;
}

export const GRID_SIZE = 16;

export function isContainerKind(kind: DiagramNode['kind']): boolean {
  return kind === 'c4_boundary' || kind === 'section';
}

export function getPortPoint(node: DiagramNode, port: PortDirection): Point {
  const cx = node.x + node.width / 2;
  const cy = node.y + node.height / 2;
  switch (port) {
    case 'top':
      return { x: cx, y: node.y };
    case 'bottom':
      return { x: cx, y: node.y + node.height };
    case 'left':
      return { x: node.x, y: cy };
    case 'right':
      return { x: node.x + node.width, y: cy };
  }
}

export function resolvePorts(
  source: DiagramNode,
  target: DiagramNode,
  preferredSource?: PortDirection,
  preferredTarget?: PortDirection
): { sourcePort: PortDirection; targetPort: PortDirection } {
  if (preferredSource && preferredTarget) {
    return { sourcePort: preferredSource, targetPort: preferredTarget };
  }

  const sx = source.x + source.width / 2;
  const sy = source.y + source.height / 2;
  const tx = target.x + target.width / 2;
  const ty = target.y + target.height / 2;
  const dx = tx - sx;
  const dy = ty - sy;

  let autoSource: PortDirection;
  let autoTarget: PortDirection;

  if (Math.abs(dx) >= Math.abs(dy)) {
    autoSource = dx >= 0 ? 'right' : 'left';
    autoTarget = dx >= 0 ? 'left' : 'right';
  } else {
    autoSource = dy >= 0 ? 'bottom' : 'top';
    autoTarget = dy >= 0 ? 'top' : 'bottom';
  }

  return {
    sourcePort: preferredSource || autoSource,
    targetPort: preferredTarget || autoTarget,
  };
}

function portVector(port: PortDirection): Point {
  switch (port) {
    case 'top':
      return { x: 0, y: -1 };
    case 'bottom':
      return { x: 0, y: 1 };
    case 'left':
      return { x: -1, y: 0 };
    case 'right':
      return { x: 1, y: 0 };
  }
}

function buildRoundedPolylinePath(pts: Point[], radius = 10): string {
  if (pts.length < 2) return '';
  if (pts.length === 2) {
    return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`;
  }

  // Deduplicate sequential identical points
  const clean: Point[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = clean[clean.length - 1];
    if (Math.hypot(pts[i].x - prev.x, pts[i].y - prev.y) > 0.5) {
      clean.push(pts[i]);
    }
  }
  if (clean.length < 2) return '';
  if (clean.length === 2) {
    return `M ${clean[0].x} ${clean[0].y} L ${clean[1].x} ${clean[1].y}`;
  }

  let d = `M ${clean[0].x} ${clean[0].y}`;
  for (let i = 1; i < clean.length - 1; i++) {
    const p0 = clean[i - 1];
    const p1 = clean[i];
    const p2 = clean[i + 1];

    const v1x = p1.x - p0.x;
    const v1y = p1.y - p0.y;
    const v2x = p2.x - p1.x;
    const v2y = p2.y - p1.y;

    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 1 || len2 < 1) {
      d += ` L ${p1.x} ${p1.y}`;
      continue;
    }

    const r = Math.min(radius, len1 / 2, len2 / 2);
    const startX = p1.x - (v1x / len1) * r;
    const startY = p1.y - (v1y / len1) * r;
    const endX = p1.x + (v2x / len2) * r;
    const endY = p1.y + (v2y / len2) * r;

    d += ` L ${startX} ${startY} Q ${p1.x} ${p1.y} ${endX} ${endY}`;
  }

  const last = clean[clean.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

export function computeEdgeGeometry(
  edge: DiagramEdge,
  source: DiagramNode,
  target: DiagramNode
): { path: string; labelPoint: Point; startPoint: Point; endPoint: Point } {
  const { sourcePort, targetPort } = resolvePorts(
    source,
    target,
    edge.sourcePort,
    edge.targetPort
  );
  const start = getPortPoint(source, sourcePort);
  const end = getPortPoint(target, targetPort);

  if (edge.routing === 'straight') {
    return {
      path: `M ${start.x} ${start.y} L ${end.x} ${end.y}`,
      labelPoint: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
      startPoint: start,
      endPoint: end,
    };
  }

  if (edge.routing === 'bezier') {
    const sv = portVector(sourcePort);
    const tv = portVector(targetPort);
    const dist = Math.hypot(end.x - start.x, end.y - start.y);
    const offset = Math.max(48, Math.min(180, dist * 0.45));
    const c1 = { x: start.x + sv.x * offset, y: start.y + sv.y * offset };
    const c2 = { x: end.x + tv.x * offset, y: end.y + tv.y * offset };
    // Cubic Bezier at t=0.5
    const midX = 0.125 * start.x + 0.375 * c1.x + 0.375 * c2.x + 0.125 * end.x;
    const midY = 0.125 * start.y + 0.375 * c1.y + 0.375 * c2.y + 0.125 * end.y;
    return {
      path: `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`,
      labelPoint: { x: midX, y: midY },
      startPoint: start,
      endPoint: end,
    };
  }

  // Orthogonal 90-degree routing with rounded corners
  const sv = portVector(sourcePort);
  const tv = portVector(targetPort);
  const stub = 24;
  const p1 = { x: start.x + sv.x * stub, y: start.y + sv.y * stub };
  const p2 = { x: end.x + tv.x * stub, y: end.y + tv.y * stub };

  const points: Point[] = [start, p1];
  const srcHorizontal = sourcePort === 'left' || sourcePort === 'right';
  const tgtHorizontal = targetPort === 'left' || targetPort === 'right';

  if (srcHorizontal && tgtHorizontal) {
    const midX = (p1.x + p2.x) / 2;
    const movingToward = (p2.x - p1.x) * sv.x >= 0;
    if (movingToward) {
      points.push({ x: midX, y: p1.y }, { x: midX, y: p2.y });
    } else {
      const midY = (p1.y + p2.y) / 2;
      points.push({ x: p1.x, y: midY }, { x: p2.x, y: midY });
    }
  } else if (!srcHorizontal && !tgtHorizontal) {
    const midY = (p1.y + p2.y) / 2;
    const movingToward = (p2.y - p1.y) * sv.y >= 0;
    if (movingToward) {
      points.push({ x: p1.x, y: midY }, { x: p2.x, y: midY });
    } else {
      const midX = (p1.x + p2.x) / 2;
      points.push({ x: midX, y: p1.y }, { x: midX, y: p2.y });
    }
  } else if (srcHorizontal && !tgtHorizontal) {
    points.push({ x: p2.x, y: p1.y });
  } else {
    points.push({ x: p1.x, y: p2.y });
  }

  points.push(p2, end);

  const path = buildRoundedPolylinePath(points, 10);
  const midIdx = Math.floor(points.length / 2);
  const a = points[midIdx - 1] || start;
  const b = points[midIdx] || end;
  return {
    path,
    labelPoint: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    startPoint: start,
    endPoint: end,
  };
}

/**
 * Automatically resizes Section & C4 System Boundary nodes to cleanly enclose their children.
 */
export function recomputeContainerBounds(nodes: DiagramNode[]): DiagramNode[] {
  const childrenByParent = new Map<string, DiagramNode[]>();
  for (const n of nodes) {
    if (n.parentId) {
      const list = childrenByParent.get(n.parentId) || [];
      list.push(n);
      childrenByParent.set(n.parentId, list);
    }
  }

  return nodes.map((node) => {
    if (!isContainerKind(node.kind)) return node;
    const children = childrenByParent.get(node.id);
    if (!children || children.length === 0) return node;

    const padX = 36;
    const padTop = 44;
    const padBottom = 64;

    const minX = Math.min(...children.map((c) => c.x)) - padX;
    const minY = Math.min(...children.map((c) => c.y)) - padTop;
    const maxX = Math.max(...children.map((c) => c.x + c.width)) + padX;
    const maxY = Math.max(...children.map((c) => c.y + c.height)) + padBottom;

    return {
      ...node,
      x: Math.min(node.x, minX),
      y: Math.min(node.y, minY),
      width: Math.max(node.width, maxX - Math.min(node.x, minX)),
      height: Math.max(node.height, maxY - Math.min(node.y, minY)),
    };
  });
}

/**
 * Finds the smallest container (Boundary / Section) whose bounds enclose the node's center.
 */
export function findEnclosingContainer(
  node: DiagramNode,
  allNodes: DiagramNode[]
): DiagramNode | undefined {
  if (isContainerKind(node.kind)) return undefined;
  const cx = node.x + node.width / 2;
  const cy = node.y + node.height / 2;

  const candidates = allNodes
    .filter(
      (n) =>
        n.id !== node.id &&
        isContainerKind(n.kind) &&
        cx >= n.x &&
        cx <= n.x + n.width &&
        cy >= n.y &&
        cy <= n.y + n.height
    )
    .sort((a, b) => a.width * a.height - b.width * b.height);

  return candidates[0];
}

/**
 * Computes soft grid snapping and magnetic alignment guide lines against other nodes.
 */
export function computeSnapAndGuides(
  movingNode: DiagramNode,
  rawX: number,
  rawY: number,
  otherNodes: DiagramNode[],
  snapToGrid: boolean
): { x: number; y: number; guides: AlignmentGuide[] } {
  let x = snapToGrid ? Math.round(rawX / GRID_SIZE) * GRID_SIZE : rawX;
  let y = snapToGrid ? Math.round(rawY / GRID_SIZE) * GRID_SIZE : rawY;
  const guides: AlignmentGuide[] = [];
  const threshold = 7;

  const movingCx = x + movingNode.width / 2;
  const movingCy = y + movingNode.height / 2;
  const movingRight = x + movingNode.width;
  const movingBottom = y + movingNode.height;

  let snappedX = false;
  let snappedY = false;

  for (const other of otherNodes) {
    if (other.id === movingNode.id || isContainerKind(other.kind)) continue;

    const otherCx = other.x + other.width / 2;
    const otherCy = other.y + other.height / 2;
    const otherRight = other.x + other.width;
    const otherBottom = other.y + other.height;

    if (!snappedX) {
      if (Math.abs(movingCx - otherCx) < threshold) {
        x = otherCx - movingNode.width / 2;
        snappedX = true;
        guides.push({
          orientation: 'vertical',
          position: otherCx,
          start: Math.min(y, other.y) - 24,
          end: Math.max(y + movingNode.height, otherBottom) + 24,
        });
      } else if (Math.abs(x - other.x) < threshold) {
        x = other.x;
        snappedX = true;
        guides.push({
          orientation: 'vertical',
          position: other.x,
          start: Math.min(y, other.y) - 24,
          end: Math.max(y + movingNode.height, otherBottom) + 24,
        });
      } else if (Math.abs(movingRight - otherRight) < threshold) {
        x = otherRight - movingNode.width;
        snappedX = true;
        guides.push({
          orientation: 'vertical',
          position: otherRight,
          start: Math.min(y, other.y) - 24,
          end: Math.max(y + movingNode.height, otherBottom) + 24,
        });
      }
    }

    if (!snappedY) {
      if (Math.abs(movingCy - otherCy) < threshold) {
        y = otherCy - movingNode.height / 2;
        snappedY = true;
        guides.push({
          orientation: 'horizontal',
          position: otherCy,
          start: Math.min(x, other.x) - 24,
          end: Math.max(x + movingNode.width, otherRight) + 24,
        });
      } else if (Math.abs(y - other.y) < threshold) {
        y = other.y;
        snappedY = true;
        guides.push({
          orientation: 'horizontal',
          position: other.y,
          start: Math.min(x, other.x) - 24,
          end: Math.max(x + movingNode.width, otherRight) + 24,
        });
      } else if (Math.abs(movingBottom - otherBottom) < threshold) {
        y = otherBottom - movingNode.height;
        snappedY = true;
        guides.push({
          orientation: 'horizontal',
          position: otherBottom,
          start: Math.min(x, other.x) - 24,
          end: Math.max(x + movingNode.width, otherRight) + 24,
        });
      }
    }
  }

  return { x, y, guides };
}

/**
 * Hierarchical Sugiyama-style Auto-Layout that respects parent-child containers
 * and minimizes edge crossings across layers.
 */
export function applyHierarchicalAutoLayout(
  nodes: DiagramNode[],
  edges: DiagramEdge[]
): { nodes: DiagramNode[]; edges: DiagramEdge[] } {
  if (nodes.length === 0) return { nodes, edges };

  const nodeMap = new Map(nodes.map((n) => [n.id, { ...n }]));

  // 1. Layout children inside each container first
  const containers = nodes.filter((n) => isContainerKind(n.kind));
  for (const container of containers) {
    const children = nodes
      .filter((n) => n.parentId === container.id)
      .map((n) => nodeMap.get(n.id)!);
    if (children.length === 0) continue;

    const childIds = new Set(children.map((c) => c.id));
    const internalEdges = edges.filter(
      (e) => childIds.has(e.source) && childIds.has(e.target)
    );
    const arranged = layoutFlatGraph(children, internalEdges, 56, 54);

    const minX = Math.min(...arranged.map((c) => c.x));
    const minY = Math.min(...arranged.map((c) => c.y));
    const maxX = Math.max(...arranged.map((c) => c.x + c.width));
    const maxY = Math.max(...arranged.map((c) => c.y + c.height));

    const padX = 40;
    const padTop = 48;
    const padBottom = 64;
    const cWidth = Math.max(360, maxX - minX + padX * 2);
    const cHeight = Math.max(260, maxY - minY + padTop + padBottom);

    const cRef = nodeMap.get(container.id)!;
    cRef.width = cWidth;
    cRef.height = cHeight;

    for (const ch of arranged) {
      const target = nodeMap.get(ch.id)!;
      target.x = ch.x - minX + padX; // temporarily relative to container origin
      target.y = ch.y - minY + padTop;
    }
  }

  // 2. Build top-level items (containers + non-parented nodes)
  const topNodes = Array.from(nodeMap.values()).filter((n) => !n.parentId);
  const topEdges: DiagramEdge[] = edges
    .map((e) => {
      const src = nodeMap.get(e.source);
      const tgt = nodeMap.get(e.target);
      if (!src || !tgt) return null;
      const topSrc = src.parentId ? src.parentId : src.id;
      const topTgt = tgt.parentId ? tgt.parentId : tgt.id;
      if (topSrc === topTgt) return null;
      return { ...e, source: topSrc, target: topTgt };
    })
    .filter((e): e is DiagramEdge => e !== null);

  const arrangedTop = layoutFlatGraph(topNodes, topEdges, 84, 72);

  // Center the whole composition around (0, 0)
  const minAllX = Math.min(...arrangedTop.map((n) => n.x));
  const maxAllX = Math.max(...arrangedTop.map((n) => n.x + n.width));
  const minAllY = Math.min(...arrangedTop.map((n) => n.y));
  const maxAllY = Math.max(...arrangedTop.map((n) => n.y + n.height));
  const offsetX = -(minAllX + maxAllX) / 2;
  const offsetY = -(minAllY + maxAllY) / 2;

  for (const top of arrangedTop) {
    const ref = nodeMap.get(top.id)!;
    ref.x = Math.round(top.x + offsetX);
    ref.y = Math.round(top.y + offsetY);

    if (isContainerKind(ref.kind)) {
      for (const candidate of nodeMap.values()) {
        if (candidate.parentId === ref.id) {
          candidate.x = Math.round(ref.x + candidate.x);
          candidate.y = Math.round(ref.y + candidate.y);
        }
      }
    }
  }

  // 3. Recompute clean edge ports based on final positions
  const updatedEdges = edges.map((e) => {
    const s = nodeMap.get(e.source);
    const t = nodeMap.get(e.target);
    if (!s || !t) return e;
    const { sourcePort, targetPort } = resolvePorts(s, t);
    return { ...e, sourcePort, targetPort };
  });

  return {
    nodes: Array.from(nodeMap.values()),
    edges: updatedEdges,
  };
}

function layoutFlatGraph(
  items: DiagramNode[],
  edges: DiagramEdge[],
  colGap: number,
  rowGap: number
): DiagramNode[] {
  if (items.length === 0) return [];
  const clones = items.map((n) => ({ ...n }));
  const map = new Map(clones.map((n) => [n.id, n]));
  const inDegree = new Map<string, number>();
  const outAdj = new Map<string, string[]>();
  const inAdj = new Map<string, string[]>();

  for (const n of clones) {
    inDegree.set(n.id, 0);
    outAdj.set(n.id, []);
    inAdj.set(n.id, []);
  }

  for (const e of edges) {
    if (!map.has(e.source) || !map.has(e.target) || e.source === e.target) continue;
    outAdj.get(e.source)!.push(e.target);
    inAdj.get(e.target)!.push(e.source);
    inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1);
  }

  // Assign layers (longest-path BFS with cycle guard)
  const layer = new Map<string, number>();
  const queue: string[] = [];
  for (const n of clones) {
    if ((inDegree.get(n.id) || 0) === 0) {
      queue.push(n.id);
      layer.set(n.id, 0);
    }
  }
  if (queue.length === 0) {
    queue.push(clones[0].id);
    layer.set(clones[0].id, 0);
  }

  const visitedCount = new Map<string, number>();
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curLayer = layer.get(cur) || 0;
    for (const nxt of outAdj.get(cur) || []) {
      const seen = (visitedCount.get(nxt) || 0) + 1;
      visitedCount.set(nxt, seen);
      if (seen > clones.length) continue;
      if ((layer.get(nxt) ?? -1) < curLayer + 1) {
        layer.set(nxt, curLayer + 1);
        queue.push(nxt);
      }
    }
  }

  // Ensure disconnected nodes get placed cleanly
  let maxLayer = Math.max(0, ...Array.from(layer.values()));
  for (const n of clones) {
    if (!layer.has(n.id)) {
      layer.set(n.id, maxLayer === 0 ? 0 : 1);
    }
  }
  maxLayer = Math.max(0, ...Array.from(layer.values()));

  // Group by layer and apply barycenter ordering to minimize edge crossings
  const layers: DiagramNode[][] = Array.from({ length: maxLayer + 1 }, () => []);
  for (const n of clones) {
    layers[layer.get(n.id) || 0].push(n);
  }

  for (let l = 1; l < layers.length; l++) {
    const prevOrder = new Map(layers[l - 1].map((n, idx) => [n.id, idx]));
    layers[l].sort((a, b) => {
      const pa = inAdj.get(a.id) || [];
      const pb = inAdj.get(b.id) || [];
      const ba =
        pa.length > 0
          ? pa.reduce((acc, id) => acc + (prevOrder.get(id) ?? 0), 0) / pa.length
          : 0;
      const bb =
        pb.length > 0
          ? pb.reduce((acc, id) => acc + (prevOrder.get(id) ?? 0), 0) / pb.length
          : 0;
      return ba - bb;
    });
  }

  // Place layers left-to-right (clean architectural/engineering flow)
  let currentX = 0;
  for (const col of layers) {
    if (col.length === 0) continue;
    const colWidth = Math.max(...col.map((n) => n.width));
    const totalHeight =
      col.reduce((sum, n) => sum + n.height, 0) + (col.length - 1) * rowGap;
    let currentY = -totalHeight / 2;

    for (const node of col) {
      node.x = currentX + (colWidth - node.width) / 2;
      node.y = currentY;
      currentY += node.height + rowGap;
    }

    currentX += colWidth + colGap;
  }

  return clones;
}

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildDiagramSvgString(
  nodes: DiagramNode[],
  edges: DiagramEdge[],
  title: string
): string {
  if (nodes.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" style="background:#090d16"></svg>`;
  }

  const padding = 90;
  const minX = Math.min(...nodes.map((n) => n.x)) - padding;
  const minY = Math.min(...nodes.map((n) => n.y)) - padding;
  const maxX = Math.max(...nodes.map((n) => n.x + n.width)) + padding;
  const maxY = Math.max(...nodes.map((n) => n.y + n.height)) + padding;
  const width = Math.max(800, Math.round(maxX - minX));
  const height = Math.max(500, Math.round(maxY - minY));

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const orderedNodes = [
    ...nodes.filter((n) => isContainerKind(n.kind)),
    ...nodes.filter((n) => !isContainerKind(n.kind)),
  ];

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${width} ${height}" width="${width}" height="${height}" style="background-color:#090d16;font-family:Inter,system-ui,sans-serif;">`;
  svg += `<defs>
    <marker id="svg-arrow" markerWidth="10" markerHeight="10" refX="9" refY="3.5" orient="auto"><path d="M0,0 L9,3.5 L0,7 Z" fill="#94a3b8"/></marker>
    <marker id="svg-triangle" markerWidth="12" markerHeight="12" refX="10" refY="5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" fill="#090d16" stroke="#94a3b8" stroke-width="1.5"/></marker>
    <marker id="svg-diamond" markerWidth="12" markerHeight="12" refX="11" refY="5" orient="auto"><path d="M0,5 L5,0 L10,5 L5,10 Z" fill="#94a3b8"/></marker>
  </defs>`;
  svg += `<rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="#090d16"/>`;
  svg += `<text x="${minX + 28}" y="${minY + 36}" fill="#94a3b8" font-size="13" font-weight="600">${escapeXml(title)}</text>`;

  // Containers first
  for (const node of orderedNodes.filter((n) => isContainerKind(n.kind))) {
    svg += `<rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="18" fill="#0f172a" fill-opacity="0.45" stroke="${escapeXml(node.color)}" stroke-width="1.5" stroke-dasharray="8 5"/>`;
    svg += `<text x="${node.x + 18}" y="${node.y + node.height - 20}" fill="#e2e8f0" font-size="13" font-weight="700">${escapeXml(node.title)}</text>`;
    if (node.technology) {
      svg += `<text x="${node.x + 18}" y="${node.y + node.height - 6}" fill="#94a3b8" font-size="10">[${escapeXml(node.technology)}]</text>`;
    }
  }

  // Edges
  for (const edge of edges) {
    const s = nodeMap.get(edge.source);
    const t = nodeMap.get(edge.target);
    if (!s || !t) continue;
    const { path, labelPoint } = computeEdgeGeometry(edge, s, t);
    const dash = edge.lineStyle === 'dashed' ? 'stroke-dasharray="6 5"' : '';
    const markerAttr =
      edge.markerEnd === 'hollow_triangle'
        ? 'marker-end="url(#svg-triangle)"'
        : edge.markerEnd === 'diamond'
        ? 'marker-end="url(#svg-diamond)"'
        : edge.markerEnd === 'none'
        ? ''
        : 'marker-end="url(#svg-arrow)"';
    svg += `<path d="${path}" fill="none" stroke="${escapeXml(edge.color || '#94a3b8')}" stroke-width="2" ${dash} ${markerAttr}/>`;

    if (edge.label || edge.techLabel || edge.cardinality) {
      const line1 = [edge.label, edge.cardinality].filter(Boolean).join(' • ');
      svg += `<rect x="${labelPoint.x - 68}" y="${labelPoint.y - 18}" width="136" height="${edge.techLabel ? 32 : 20}" rx="8" fill="#0f172a" stroke="#334155" stroke-width="1"/>`;
      if (line1) {
        svg += `<text x="${labelPoint.x}" y="${labelPoint.y - (edge.techLabel ? 4 : 4)}" fill="#f8fafc" font-size="10" font-weight="600" text-anchor="middle">${escapeXml(line1.slice(0, 26))}</text>`;
      }
      if (edge.techLabel) {
        svg += `<text x="${labelPoint.x}" y="${labelPoint.y + 9}" fill="#7dd3fc" font-size="9" font-family="monospace" text-anchor="middle">${escapeXml(edge.techLabel.slice(0, 26))}</text>`;
      }
    }
  }

  // Non-container nodes
  for (const node of orderedNodes.filter((n) => !isContainerKind(n.kind))) {
    const isExt = node.c4Variant === 'external';
    const dash = isExt ? 'stroke-dasharray="6 4"' : '';
    const rx = node.kind === 'flow_start_end' ? node.height / 2 : 14;
    svg += `<g transform="translate(${node.x}, ${node.y})">`;
    svg += `<rect width="${node.width}" height="${node.height}" rx="${rx}" fill="#131a2b" stroke="${escapeXml(node.color)}" stroke-width="2" ${dash}/>`;
    svg += `<text x="${node.width / 2}" y="28" fill="#ffffff" font-size="13" font-weight="700" text-anchor="middle">${escapeXml(node.title.slice(0, 32))}</text>`;
    if (node.technology) {
      svg += `<text x="${node.width / 2}" y="46" fill="#93c5fd" font-size="10" font-family="monospace" text-anchor="middle">[${escapeXml(node.technology.slice(0, 34))}]</text>`;
    }
    if (node.description) {
      svg += `<text x="${node.width / 2}" y="${node.technology ? 68 : 52}" fill="#94a3b8" font-size="10" text-anchor="middle">${escapeXml(node.description.slice(0, 40))}</text>`;
    }
    if (node.kind === 'erd_table' && node.fields) {
      node.fields.slice(0, 5).forEach((f, idx) => {
        const prefix = f.isPrimary ? 'PK ' : f.isForeign ? 'FK ' : '   ';
        svg += `<text x="14" y="${54 + idx * 20}" fill="#cbd5e1" font-size="10" font-family="monospace">${escapeXml(prefix + f.name + ': ' + f.type)}</text>`;
      });
    }
    if (node.kind === 'uml_class') {
      (node.attributes || []).slice(0, 3).forEach((a, idx) => {
        svg += `<text x="14" y="${54 + idx * 18}" fill="#cbd5e1" font-size="10" font-family="monospace">${escapeXml(a)}</text>`;
      });
    }
    svg += `</g>`;
  }

  svg += `</svg>`;
  return svg;
}

function sanitizeMermaidId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_]/g, '_');
}

export function buildMermaidCode(
  nodes: DiagramNode[],
  edges: DiagramEdge[],
  title: string
): string {
  const hasErd = nodes.some((n) => n.kind === 'erd_table');
  const hasUml = nodes.some((n) => n.kind === 'uml_class');
  const hasC4 = nodes.some((n) => n.kind.startsWith('c4_'));

  if (hasErd && !hasUml && !hasC4) {
    const lines = [`%% ${title}`, 'erDiagram'];
    for (const n of nodes) {
      if (n.kind !== 'erd_table') continue;
      const tbl = sanitizeMermaidId(n.title.toUpperCase());
      lines.push(`  ${tbl} {`);
      for (const f of n.fields || []) {
        const keyFlag = f.isPrimary ? ' PK' : f.isForeign ? ' FK' : '';
        lines.push(`    ${f.type.replace(/\s+/g, '_')} ${sanitizeMermaidId(f.name)}${keyFlag}`);
      }
      lines.push('  }');
    }
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    for (const e of edges) {
      const s = nodeMap.get(e.source);
      const t = nodeMap.get(e.target);
      if (!s || !t) continue;
      const sName = sanitizeMermaidId(s.title.toUpperCase());
      const tName = sanitizeMermaidId(t.title.toUpperCase());
      lines.push(`  ${sName} ||--o{ ${tName} : "${e.label || 'relates'}"`);
    }
    return lines.join('\n');
  }

  if (hasUml && !hasErd && !hasC4) {
    const lines = [`%% ${title}`, 'classDiagram'];
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    for (const n of nodes) {
      if (n.kind !== 'uml_class') continue;
      const cls = sanitizeMermaidId(n.title);
      lines.push(`  class ${cls} {`);
      if (n.stereotype) lines.push(`    ${n.stereotype}`);
      for (const a of n.attributes || []) lines.push(`    ${a}`);
      for (const m of n.methods || []) lines.push(`    ${m}`);
      lines.push('  }');
    }
    for (const e of edges) {
      const s = nodeMap.get(e.source);
      const t = nodeMap.get(e.target);
      if (!s || !t) continue;
      const sName = sanitizeMermaidId(s.title);
      const tName = sanitizeMermaidId(t.title);
      const arrow =
        e.markerEnd === 'hollow_triangle'
          ? '--|>'
          : e.markerEnd === 'diamond'
          ? '--*'
          : e.lineStyle === 'dashed'
          ? '..>'
          : '-->';
      lines.push(`  ${sName} ${arrow} ${tName}${e.label ? ` : ${e.label}` : ''}`);
    }
    return lines.join('\n');
  }

  if (hasC4) {
    const isContainerLevel = nodes.some(
      (n) => n.kind === 'c4_container' || n.kind === 'c4_boundary'
    );
    const lines = [`%% ${title}`, isContainerLevel ? 'C4Container' : 'C4Context'];
    lines.push(`  title ${title}`);

    const byParent = new Map<string, DiagramNode[]>();
    for (const n of nodes) {
      const key = n.parentId || '__root__';
      const arr = byParent.get(key) || [];
      arr.push(n);
      byParent.set(key, arr);
    }

    const emitNode = (n: DiagramNode, indent = '  ') => {
      const id = sanitizeMermaidId(n.id);
      const label = n.title.replace(/"/g, "'");
      const tech = (n.technology || 'Tech').replace(/"/g, "'");
      const desc = (n.description || '').replace(/"/g, "'");

      if (n.kind === 'c4_boundary' || n.kind === 'section') {
        lines.push(`${indent}System_Boundary(${id}, "${label}") {`);
        for (const ch of byParent.get(n.id) || []) {
          emitNode(ch, indent + '  ');
        }
        lines.push(`${indent}}`);
      } else if (n.kind === 'c4_person') {
        lines.push(`${indent}Person(${id}, "${label}", "${desc}")`);
      } else if (n.kind === 'c4_system') {
        const fn = n.c4Variant === 'external' ? 'System_Ext' : 'System';
        lines.push(`${indent}${fn}(${id}, "${label}", "${desc}")`);
      } else if (n.kind === 'c4_container') {
        const fn = n.c4ContainerSubType === 'database' ? 'ContainerDb' : 'Container';
        lines.push(`${indent}${fn}(${id}, "${label}", "${tech}", "${desc}")`);
      } else {
        lines.push(`${indent}Component(${id}, "${label}", "${tech}", "${desc}")`);
      }
    };

    for (const rootNode of byParent.get('__root__') || []) {
      emitNode(rootNode);
    }
    for (const e of edges) {
      const lbl = (e.label || 'uses').replace(/"/g, "'");
      const tech = (e.techLabel || '').replace(/[\[\]"]/g, '');
      lines.push(
        `  Rel(${sanitizeMermaidId(e.source)}, ${sanitizeMermaidId(e.target)}, "${lbl}"${tech ? `, "${tech}"` : ''})`
      );
    }
    return lines.join('\n');
  }

  // Default Flowchart / Mindmap Mermaid representation
  const lines = [`%% ${title}`, 'flowchart LR'];
  for (const n of nodes) {
    if (isContainerKind(n.kind)) continue;
    const id = sanitizeMermaidId(n.id);
    const lbl = n.title.replace(/"/g, "'");
    if (n.kind === 'flow_decision') {
      lines.push(`  ${id}{"${lbl}"}`);
    } else if (n.kind === 'flow_start_end' || n.kind === 'radial') {
      lines.push(`  ${id}(["${lbl}"])`);
    } else if (n.kind === 'flow_db') {
      lines.push(`  ${id}[("${lbl}")]`);
    } else {
      lines.push(`  ${id}["${lbl}"]`);
    }
  }
  for (const e of edges) {
    const conn = e.lineStyle === 'dashed' ? '-.->' : '-->';
    const labelPart = e.label ? `|"${e.label.replace(/"/g, "'")}"|` : '';
    lines.push(`  ${sanitizeMermaidId(e.source)} ${conn}${labelPart} ${sanitizeMermaidId(e.target)}`);
  }
  return lines.join('\n');
}
