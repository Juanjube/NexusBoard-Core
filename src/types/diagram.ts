export type NodeCategory = 'mindmap' | 'flowchart' | 'engineering' | 'c4';

export type NodeKind =
  // Mapas Mentales y Negocios
  | 'mindmap_card'
  | 'radial'
  | 'sticky'
  | 'section'
  // Diagramas de Flujo
  | 'flow_process'
  | 'flow_decision'
  | 'flow_start_end'
  | 'flow_document'
  | 'flow_db'
  | 'flow_io'
  // Ingeniería de Software (ERD & UML)
  | 'erd_table'
  | 'uml_class'
  // Arquitectura C4 (Simon Brown)
  | 'c4_person'
  | 'c4_system'
  | 'c4_container'
  | 'c4_component'
  | 'c4_boundary';

export type PortDirection = 'top' | 'bottom' | 'left' | 'right';

export type EdgeRouting = 'bezier' | 'orthogonal' | 'straight';

export type EdgeLineStyle = 'solid' | 'dashed';

export type EdgeMarker =
  | 'arrow'
  | 'filled_arrow'
  | 'hollow_triangle'
  | 'diamond'
  | 'none';

export type C4Variant = 'internal' | 'external';

export type C4ContainerSubType = 'webapp' | 'mobile' | 'api' | 'database';

export interface ErdField {
  id: string;
  name: string;
  type: string;
  isPrimary?: boolean;
  isForeign?: boolean;
}

export interface DiagramNode {
  id: string;
  kind: NodeKind;
  title: string;
  description?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  icon?: string;
  /** Parent container ID (for C4 System Boundary or Section Container) */
  parentId?: string;
  /** Typography sizing */
  fontSize?: 'sm' | 'md' | 'lg';
  /** Mindmap Card specific */
  tags?: string[];
  progress?: number; // 0-100
  collaborator?: { name: string; avatar: string; color: string };
  /** ERD specific */
  fields?: ErdField[];
  /** UML Class specific */
  stereotype?: string;
  attributes?: string[];
  methods?: string[];
  /** C4 specific */
  technology?: string;
  c4Variant?: C4Variant;
  c4ContainerSubType?: C4ContainerSubType;
  c4Level?: 'Contexto (L1)' | 'Contenedores (L2)' | 'Componentes (L3)';
}

export interface DiagramEdge {
  id: string;
  source: string;
  target: string;
  sourcePort?: PortDirection;
  targetPort?: PortDirection;
  routing: EdgeRouting;
  lineStyle: EdgeLineStyle;
  markerEnd: EdgeMarker;
  label?: string;
  techLabel?: string;
  cardinality?: string;
  color?: string;
}

export interface DiagramProject {
  id: string;
  title: string;
  description: string;
  category: 'general' | 'engineering';
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

export interface DiagramTemplate extends DiagramProject {
  templateCategory: 'Uso General' | 'Ingeniería y Arquitectura';
  badge: string;
  previewHint: string;
}

export interface ShapeCatalogItem {
  kind: NodeKind;
  category: NodeCategory;
  label: string;
  subtitle: string;
  icon: string;
  defaultColor: string;
  defaultWidth: number;
  defaultHeight: number;
  preset?: Partial<DiagramNode>;
}

export type AiDiagramType =
  | 'auto'
  | 'mindmap'
  | 'c4_context'
  | 'c4_container'
  | 'erd'
  | 'uml'
  | 'flowchart';
