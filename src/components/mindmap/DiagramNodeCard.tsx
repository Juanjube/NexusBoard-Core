import React from 'react';
import { DiagramNode, PortDirection } from '../../types/diagram';
import { isContainerKind } from '../../utils/diagramLayout';

interface DiagramNodeCardProps {
  node: DiagramNode;
  isSelected: boolean;
  isSearchMatch: boolean;
  isDimmed: boolean;
  isConnectingTarget: boolean;
  childCount?: number;
  onPointerDownNode: (e: React.PointerEvent, node: DiagramNode) => void;
  onDoubleClickNode: (e: React.MouseEvent, node: DiagramNode) => void;
  onStartPortConnect: (e: React.PointerEvent, nodeId: string, port: PortDirection) => void;
  onCompletePortConnect: (e: React.PointerEvent, nodeId: string, port: PortDirection) => void;
  onQuickAddErdField?: (nodeId: string) => void;
}

const PORTS: { dir: PortDirection; posClass: string }[] = [
  { dir: 'top', posClass: '-top-2 left-1/2 -translate-x-1/2' },
  { dir: 'bottom', posClass: '-bottom-2 left-1/2 -translate-x-1/2' },
  { dir: 'left', posClass: 'top-1/2 -left-2 -translate-y-1/2' },
  { dir: 'right', posClass: 'top-1/2 -right-2 -translate-y-1/2' },
];

export const DiagramNodeCard: React.FC<DiagramNodeCardProps> = ({
  node,
  isSelected,
  isSearchMatch,
  isDimmed,
  isConnectingTarget,
  childCount = 0,
  onPointerDownNode,
  onDoubleClickNode,
  onStartPortConnect,
  onCompletePortConnect,
  onQuickAddErdField,
}) => {
  const isContainer = isContainerKind(node.kind);

  const titleSizeClass =
    node.fontSize === 'lg'
      ? 'text-[15px]'
      : node.fontSize === 'sm'
      ? 'text-xs'
      : 'text-[13px]';

  const descSizeClass =
    node.fontSize === 'lg'
      ? 'text-xs'
      : node.fontSize === 'sm'
      ? 'text-[10px]'
      : 'text-[11px]';

  const selectionRing = isSelected
    ? 'ring-2 ring-indigo-400 shadow-[0_0_28px_rgba(99,102,241,0.38)]'
    : isSearchMatch
    ? 'ring-2 ring-amber-400 shadow-[0_0_24px_rgba(245,158,11,0.35)]'
    : isConnectingTarget
    ? 'ring-2 ring-emerald-400/80'
    : '';

  const renderPorts = () => (
    <>
      {PORTS.map((p) => (
        <button
          key={p.dir}
          type="button"
          title={`Conectar desde puerto ${p.dir}`}
          onPointerDown={(e) => {
            e.stopPropagation();
            onStartPortConnect(e, node.id, p.dir);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            onCompletePortConnect(e, node.id, p.dir);
          }}
          className={`diagram-port absolute ${p.posClass} w-3.5 h-3.5 rounded-full border-2 border-slate-950 bg-sky-400 hover:bg-emerald-400 hover:scale-125 transition-all z-30 cursor-crosshair ${
            isSelected || isConnectingTarget
              ? 'opacity-100'
              : 'opacity-0 group-hover/node:opacity-100'
          }`}
          style={{ boxShadow: '0 0 8px rgba(56, 189, 248, 0.7)' }}
        />
      ))}
    </>
  );

  // =========================================================================
  // 1. CONTAINERS (C4 System Boundary & Section Container)
  // =========================================================================
  if (isContainer) {
    const isBoundary = node.kind === 'c4_boundary';
    return (
      <div
        onPointerDown={(e) => onPointerDownNode(e, node)}
        onDoubleClick={(e) => onDoubleClickNode(e, node)}
        className={`group/node absolute select-none rounded-2xl transition-shadow ${selectionRing} ${
          isDimmed ? 'opacity-30' : 'opacity-100'
        }`}
        style={{
          left: node.x,
          top: node.y,
          width: node.width,
          height: node.height,
          zIndex: isSelected ? 6 : 2,
          border: `1.5px dashed ${isSelected ? '#818cf8' : node.color || '#64748b'}`,
          backgroundColor: isBoundary
            ? 'rgba(15, 23, 42, 0.42)'
            : 'rgba(18, 25, 42, 0.36)',
          backdropFilter: 'blur(6px)',
        }}
      >
        {/* Top subtle drag bar */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-white/5 cursor-grab active:cursor-grabbing rounded-t-2xl bg-white/[0.02]">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: node.color }}
            />
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 truncate">
              {isBoundary ? 'System Boundary (C4)' : 'Contenedor de Sección'}
            </span>
          </div>
          {childCount > 0 && (
            <span className="text-[10px] font-mono text-slate-400 shrink-0">
              {childCount} {childCount === 1 ? 'nodo' : 'nodos'}
            </span>
          )}
        </div>

        {/* Bottom-left Simon Brown Boundary label */}
        <div className="absolute bottom-3 left-4 right-4 pointer-events-none">
          <div className={`font-bold text-slate-100 truncate ${titleSizeClass}`}>
            {node.title}
          </div>
          <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400 truncate">
            {node.technology && <span className="text-indigo-300">[{node.technology}]</span>}
            {node.description && <span className="truncate">{node.description}</span>}
          </div>
        </div>

        {renderPorts()}
      </div>
    );
  }

  // =========================================================================
  // 2. C4 ARCHITECTURE NODES (Simon Brown)
  // =========================================================================
  if (node.kind.startsWith('c4_')) {
    const isExternal = node.c4Variant === 'external';
    const isPerson = node.kind === 'c4_person';
    const isDbContainer =
      node.kind === 'c4_container' && node.c4ContainerSubType === 'database';

    const c4Icon =
      node.kind === 'c4_container'
        ? node.c4ContainerSubType === 'webapp'
          ? 'web'
          : node.c4ContainerSubType === 'mobile'
          ? 'smartphone'
          : node.c4ContainerSubType === 'database'
          ? 'storage'
          : 'api'
        : node.kind === 'c4_component'
        ? 'extension'
        : node.kind === 'c4_person'
        ? 'person'
        : 'dns';

    if (isPerson) {
      return (
        <div
          onPointerDown={(e) => onPointerDownNode(e, node)}
          onDoubleClick={(e) => onDoubleClickNode(e, node)}
          className={`group/node absolute select-none cursor-grab active:cursor-grabbing flex flex-col items-center ${
            isDimmed ? 'opacity-25' : 'opacity-100'
          }`}
          style={{
            left: node.x,
            top: node.y,
            width: node.width,
            height: node.height,
            zIndex: isSelected ? 25 : 14,
          }}
        >
          {/* Person silhouette head */}
          <div
            className="w-11 h-11 rounded-full border-2 flex items-center justify-center shadow-lg z-10 -mb-2 bg-[#111936]"
            style={{
              borderColor: node.color || '#3b82f6',
              boxShadow: `0 0 18px ${node.color || '#3b82f6'}40`,
            }}
          >
            <span className="material-symbols-outlined text-[22px] text-sky-300">
              person
            </span>
          </div>

          {/* Rounded body */}
          <div
            className={`w-full flex-1 rounded-2xl px-4 pt-4 pb-3 flex flex-col items-center justify-center text-center backdrop-blur-xl transition-all ${selectionRing}`}
            style={{
              backgroundColor: 'rgba(17, 25, 54, 0.92)',
              border: `1.5px solid ${node.color || '#3b82f6'}`,
            }}
          >
            <h4 className={`font-bold text-white leading-snug ${titleSizeClass}`}>
              {node.title}
            </h4>
            <span className="text-[10px] font-mono text-sky-300 mt-0.5">
              [{node.technology || 'Persona'}]
            </span>
            {node.description && (
              <p className={`text-slate-300/90 mt-1.5 leading-snug line-clamp-2 ${descSizeClass}`}>
                {node.description}
              </p>
            )}
          </div>
          {renderPorts()}
        </div>
      );
    }

    if (isDbContainer) {
      return (
        <div
          onPointerDown={(e) => onPointerDownNode(e, node)}
          onDoubleClick={(e) => onDoubleClickNode(e, node)}
          className={`group/node absolute select-none cursor-grab active:cursor-grabbing ${
            isDimmed ? 'opacity-25' : 'opacity-100'
          }`}
          style={{
            left: node.x,
            top: node.y,
            width: node.width,
            height: node.height,
            zIndex: isSelected ? 25 : 14,
          }}
        >
          <div
            className={`w-full h-full relative rounded-2xl overflow-hidden flex flex-col justify-center items-center text-center px-4 pt-6 pb-3 backdrop-blur-xl transition-all ${selectionRing}`}
            style={{
              backgroundColor: 'rgba(20, 22, 48, 0.92)',
              border: `1.5px solid ${node.color || '#7c3aed'}`,
            }}
          >
            {/* Top cylinder cap accent */}
            <div
              className="absolute top-0 left-0 right-0 h-5 rounded-b-[100%] border-b"
              style={{
                backgroundColor: `${node.color || '#7c3aed'}28`,
                borderColor: `${node.color || '#7c3aed'}88`,
              }}
            />
            <div className="flex items-center gap-1.5 text-[10px] font-mono text-purple-300 mb-0.5">
              <span className="material-symbols-outlined text-[14px]">storage</span>
              <span>Container: DB</span>
            </div>
            <h4 className={`font-bold text-white leading-snug ${titleSizeClass}`}>
              {node.title}
            </h4>
            <span className="text-[10px] font-mono text-sky-300 mt-0.5">
              [{node.technology || 'Database'}]
            </span>
            {node.description && (
              <p className={`text-slate-300/90 mt-1.5 leading-snug line-clamp-2 ${descSizeClass}`}>
                {node.description}
              </p>
            )}
          </div>
          {renderPorts()}
        </div>
      );
    }

    // Standard C4 System / Container / Component
    return (
      <div
        onPointerDown={(e) => onPointerDownNode(e, node)}
        onDoubleClick={(e) => onDoubleClickNode(e, node)}
        className={`group/node absolute select-none cursor-grab active:cursor-grabbing rounded-2xl p-3.5 backdrop-blur-xl flex flex-col justify-between transition-all ${selectionRing} ${
          isDimmed ? 'opacity-25' : 'opacity-100'
        }`}
        style={{
          left: node.x,
          top: node.y,
          width: node.width,
          height: node.height,
          zIndex: isSelected ? 25 : 14,
          backgroundColor: isExternal
            ? 'rgba(22, 27, 38, 0.88)'
            : 'rgba(17, 25, 52, 0.92)',
          border: `1.5px ${isExternal ? 'dashed' : 'solid'} ${
            isExternal ? '#64748b' : node.color || '#4f46e5'
          }`,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-400">
            <span
              className="material-symbols-outlined text-[15px]"
              style={{ color: isExternal ? '#94a3b8' : node.color }}
            >
              {c4Icon}
            </span>
            <span>
              {node.kind === 'c4_system'
                ? isExternal
                  ? 'External System'
                  : 'Software System'
                : node.kind === 'c4_container'
                ? 'Container'
                : 'Component'}
            </span>
          </div>
          {node.c4Level && (
            <span className="text-[9px] font-mono text-slate-400/90">
              {node.c4Level.split(' ')[0]}
            </span>
          )}
        </div>

        <div className="my-1">
          <h4 className={`font-bold text-white leading-snug truncate ${titleSizeClass}`}>
            {node.title}
          </h4>
          <div className="text-[11px] font-mono text-sky-300 truncate mt-0.5">
            [{node.technology || 'Technology'}]
          </div>
        </div>

        {node.description && (
          <p className={`text-slate-300/85 leading-snug line-clamp-2 ${descSizeClass}`}>
            {node.description}
          </p>
        )}

        {renderPorts()}
      </div>
    );
  }

  // =========================================================================
  // 3. SOFTWARE ENGINEERING (ERD TABLE & UML CLASS)
  // =========================================================================
  if (node.kind === 'erd_table') {
    const fields = node.fields || [];
    return (
      <div
        onPointerDown={(e) => onPointerDownNode(e, node)}
        onDoubleClick={(e) => onDoubleClickNode(e, node)}
        className={`group/node absolute select-none cursor-grab active:cursor-grabbing rounded-xl overflow-hidden bg-[#101626]/95 backdrop-blur-xl transition-all flex flex-col ${selectionRing} ${
          isDimmed ? 'opacity-25' : 'opacity-100'
        }`}
        style={{
          left: node.x,
          top: node.y,
          width: node.width,
          minHeight: node.height,
          zIndex: isSelected ? 25 : 14,
          border: `1.5px solid ${node.color || '#38bdf8'}`,
        }}
      >
        <div
          className="px-3.5 py-2 flex items-center justify-between gap-2 border-b border-white/10"
          style={{ backgroundColor: `${node.color || '#38bdf8'}24` }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="material-symbols-outlined text-[16px] shrink-0"
              style={{ color: node.color }}
            >
              table_chart
            </span>
            <span className={`font-bold font-mono text-white truncate ${titleSizeClass}`}>
              {node.title}
            </span>
          </div>
          {onQuickAddErdField && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onQuickAddErdField(node.id);
              }}
              className="w-5 h-5 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xs shrink-0"
              title="Añadir campo"
            >
              +
            </button>
          )}
        </div>

        <div className="divide-y divide-white/5 flex-1">
          {fields.map((f) => (
            <div
              key={f.id}
              className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] font-mono hover:bg-white/[0.03]"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                {f.isPrimary ? (
                  <span className="px-1 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold shrink-0">
                    PK
                  </span>
                ) : f.isForeign ? (
                  <span className="px-1 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[9px] font-bold shrink-0">
                    FK
                  </span>
                ) : (
                  <span className="w-5 shrink-0 text-center text-slate-600">•</span>
                )}
                <span className="text-slate-100 truncate">{f.name}</span>
              </div>
              <span className="text-slate-400 text-[10px] shrink-0">{f.type}</span>
            </div>
          ))}
          {fields.length === 0 && (
            <div className="px-3 py-3 text-[11px] text-slate-500 text-center">
              Sin columnas definidas
            </div>
          )}
        </div>
        {renderPorts()}
      </div>
    );
  }

  if (node.kind === 'uml_class') {
    const attrs = node.attributes || [];
    const methods = node.methods || [];
    return (
      <div
        onPointerDown={(e) => onPointerDownNode(e, node)}
        onDoubleClick={(e) => onDoubleClickNode(e, node)}
        className={`group/node absolute select-none cursor-grab active:cursor-grabbing rounded-xl overflow-hidden bg-[#101626]/95 backdrop-blur-xl transition-all flex flex-col ${selectionRing} ${
          isDimmed ? 'opacity-25' : 'opacity-100'
        }`}
        style={{
          left: node.x,
          top: node.y,
          width: node.width,
          minHeight: node.height,
          zIndex: isSelected ? 25 : 14,
          border: `1.5px solid ${node.color || '#8b5cf6'}`,
        }}
      >
        <div
          className="px-3.5 py-2 text-center border-b border-white/10"
          style={{ backgroundColor: `${node.color || '#8b5cf6'}24` }}
        >
          {node.stereotype && (
            <div className="text-[10px] font-mono text-purple-300 leading-tight">
              {node.stereotype}
            </div>
          )}
          <div className={`font-bold text-white truncate ${titleSizeClass}`}>
            {node.title}
          </div>
        </div>

        <div className="px-3 py-2 border-b border-white/10 space-y-1">
          {attrs.map((a, idx) => (
            <div key={idx} className="text-[11px] font-mono text-slate-200 truncate">
              {a}
            </div>
          ))}
          {attrs.length === 0 && (
            <div className="text-[10px] font-mono text-slate-500 italic">sin atributos</div>
          )}
        </div>

        <div className="px-3 py-2 space-y-1 flex-1">
          {methods.map((m, idx) => (
            <div key={idx} className="text-[11px] font-mono text-sky-200 truncate">
              {m}
            </div>
          ))}
          {methods.length === 0 && (
            <div className="text-[10px] font-mono text-slate-500 italic">sin métodos</div>
          )}
        </div>
        {renderPorts()}
      </div>
    );
  }

  // =========================================================================
  // 4. FLOWCHART SHAPES
  // =========================================================================
  if (node.kind === 'flow_decision') {
    return (
      <div
        onPointerDown={(e) => onPointerDownNode(e, node)}
        onDoubleClick={(e) => onDoubleClickNode(e, node)}
        className={`group/node absolute select-none cursor-grab active:cursor-grabbing flex items-center justify-center ${
          isDimmed ? 'opacity-25' : 'opacity-100'
        }`}
        style={{
          left: node.x,
          top: node.y,
          width: node.width,
          height: node.height,
          zIndex: isSelected ? 25 : 14,
        }}
      >
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full drop-shadow-xl"
        >
          <polygon
            points="50,3 97,50 50,97 3,50"
            fill="rgba(19, 25, 42, 0.94)"
            stroke={isSelected ? '#818cf8' : node.color || '#f59e0b'}
            strokeWidth="2.5"
          />
        </svg>
        <div className="relative z-10 px-6 text-center pointer-events-none">
          <div className={`font-bold text-white leading-tight ${titleSizeClass}`}>
            {node.title}
          </div>
          {node.description && (
            <div className="text-[10px] text-amber-200/80 mt-0.5 truncate max-w-[110px]">
              {node.description}
            </div>
          )}
        </div>
        {renderPorts()}
      </div>
    );
  }

  if (node.kind === 'flow_db') {
    return (
      <div
        onPointerDown={(e) => onPointerDownNode(e, node)}
        onDoubleClick={(e) => onDoubleClickNode(e, node)}
        className={`group/node absolute select-none cursor-grab active:cursor-grabbing rounded-2xl overflow-hidden bg-[#12192d]/95 backdrop-blur-xl flex flex-col items-center justify-center text-center px-3.5 pt-6 pb-3 transition-all ${selectionRing} ${
          isDimmed ? 'opacity-25' : 'opacity-100'
        }`}
        style={{
          left: node.x,
          top: node.y,
          width: node.width,
          height: node.height,
          zIndex: isSelected ? 25 : 14,
          border: `1.5px solid ${node.color || '#8b5cf6'}`,
        }}
      >
        <div
          className="absolute top-0 left-0 right-0 h-4 rounded-b-[100%] border-b"
          style={{
            backgroundColor: `${node.color || '#8b5cf6'}30`,
            borderColor: node.color || '#8b5cf6',
          }}
        />
        <div className={`font-bold text-white leading-tight ${titleSizeClass}`}>
          {node.title}
        </div>
        {node.description && (
          <div className={`text-slate-400 mt-1 line-clamp-2 ${descSizeClass}`}>
            {node.description}
          </div>
        )}
        {renderPorts()}
      </div>
    );
  }

  if (node.kind === 'flow_document') {
    return (
      <div
        onPointerDown={(e) => onPointerDownNode(e, node)}
        onDoubleClick={(e) => onDoubleClickNode(e, node)}
        className={`group/node absolute select-none cursor-grab active:cursor-grabbing flex flex-col justify-center px-4 pb-3 pt-2 ${
          isDimmed ? 'opacity-25' : 'opacity-100'
        }`}
        style={{
          left: node.x,
          top: node.y,
          width: node.width,
          height: node.height,
          zIndex: isSelected ? 25 : 14,
        }}
      >
        <svg
          viewBox="0 0 200 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full drop-shadow-xl"
        >
          <path
            d="M 4,4 L 196,4 L 196,82 Q 150,68 100,84 T 4,84 Z"
            fill="rgba(18, 25, 43, 0.94)"
            stroke={isSelected ? '#818cf8' : node.color || '#38bdf8'}
            strokeWidth="2.5"
          />
        </svg>
        <div className="relative z-10 flex items-center gap-2">
          <span className="material-symbols-outlined text-[16px]" style={{ color: node.color }}>
            description
          </span>
          <span className={`font-bold text-white truncate ${titleSizeClass}`}>{node.title}</span>
        </div>
        {node.description && (
          <p className={`relative z-10 text-slate-300/85 truncate mt-0.5 ${descSizeClass}`}>
            {node.description}
          </p>
        )}
        {renderPorts()}
      </div>
    );
  }

  if (node.kind === 'flow_io') {
    return (
      <div
        onPointerDown={(e) => onPointerDownNode(e, node)}
        onDoubleClick={(e) => onDoubleClickNode(e, node)}
        className={`group/node absolute select-none cursor-grab active:cursor-grabbing flex flex-col justify-center px-7 ${
          isDimmed ? 'opacity-25' : 'opacity-100'
        }`}
        style={{
          left: node.x,
          top: node.y,
          width: node.width,
          height: node.height,
          zIndex: isSelected ? 25 : 14,
        }}
      >
        <svg
          viewBox="0 0 200 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full drop-shadow-xl"
        >
          <polygon
            points="22,4 196,4 178,96 4,96"
            fill="rgba(18, 25, 43, 0.94)"
            stroke={isSelected ? '#818cf8' : node.color || '#ec4899'}
            strokeWidth="2.5"
          />
        </svg>
        <div className={`relative z-10 font-bold text-white truncate text-center ${titleSizeClass}`}>
          {node.title}
        </div>
        {node.description && (
          <div className={`relative z-10 text-slate-300/85 truncate text-center mt-0.5 ${descSizeClass}`}>
            {node.description}
          </div>
        )}
        {renderPorts()}
      </div>
    );
  }

  if (node.kind === 'flow_start_end' || node.kind === 'flow_process') {
    const isTerminal = node.kind === 'flow_start_end';
    return (
      <div
        onPointerDown={(e) => onPointerDownNode(e, node)}
        onDoubleClick={(e) => onDoubleClickNode(e, node)}
        className={`group/node absolute select-none cursor-grab active:cursor-grabbing px-4 py-2.5 backdrop-blur-xl flex flex-col justify-center ${
          isTerminal ? 'rounded-full text-center items-center' : 'rounded-xl'
        } transition-all ${selectionRing} ${isDimmed ? 'opacity-25' : 'opacity-100'}`}
        style={{
          left: node.x,
          top: node.y,
          width: node.width,
          height: node.height,
          zIndex: isSelected ? 25 : 14,
          backgroundColor: 'rgba(18, 25, 43, 0.94)',
          border: `1.5px solid ${node.color || '#6366f1'}`,
        }}
      >
        {!isTerminal && (
          <div
            className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full"
            style={{ backgroundColor: node.color }}
          />
        )}
        <div className={`font-bold text-white truncate ${titleSizeClass}`}>
          {node.title}
        </div>
        {node.description && (
          <div className={`text-slate-400 truncate mt-0.5 ${descSizeClass}`}>
            {node.description}
          </div>
        )}
        {renderPorts()}
      </div>
    );
  }

  // =========================================================================
  // 5. MINDMAP & BUSINESS (mindmap_card, radial, sticky)
  // =========================================================================
  if (node.kind === 'sticky') {
    return (
      <div
        onPointerDown={(e) => onPointerDownNode(e, node)}
        onDoubleClick={(e) => onDoubleClickNode(e, node)}
        className={`group/node absolute select-none cursor-grab active:cursor-grabbing rounded-xl p-3.5 backdrop-blur-xl flex flex-col justify-between transition-all ${selectionRing} ${
          isDimmed ? 'opacity-25' : 'opacity-100'
        }`}
        style={{
          left: node.x,
          top: node.y,
          width: node.width,
          height: node.height,
          zIndex: isSelected ? 25 : 14,
          backgroundColor: `${node.color || '#f59e0b'}18`,
          border: `1.5px solid ${node.color || '#f59e0b'}88`,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="material-symbols-outlined text-[15px]" style={{ color: node.color }}>
              {node.icon || 'sticky_note_2'}
            </span>
            <h4 className={`font-bold text-white truncate ${titleSizeClass}`}>{node.title}</h4>
          </div>
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: node.color }}
          />
        </div>
        <p className={`text-slate-200/90 leading-relaxed line-clamp-4 mt-1.5 ${descSizeClass}`}>
          {node.description || 'Doble clic para editar nota...'}
        </p>
        {renderPorts()}
      </div>
    );
  }

  if (node.kind === 'radial') {
    return (
      <div
        onPointerDown={(e) => onPointerDownNode(e, node)}
        onDoubleClick={(e) => onDoubleClickNode(e, node)}
        className={`group/node absolute select-none cursor-grab active:cursor-grabbing rounded-full px-4 py-2.5 backdrop-blur-xl flex items-center gap-3 transition-all ${selectionRing} ${
          isDimmed ? 'opacity-25' : 'opacity-100'
        }`}
        style={{
          left: node.x,
          top: node.y,
          width: node.width,
          height: node.height,
          zIndex: isSelected ? 25 : 14,
          backgroundColor: 'rgba(18, 25, 48, 0.94)',
          border: `2px solid ${node.color || '#38bdf8'}`,
          boxShadow: `0 8px 26px ${node.color || '#38bdf8'}26`,
        }}
      >
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${node.color || '#38bdf8'}25`, color: node.color }}
        >
          <span className="material-symbols-outlined text-[18px]">
            {node.icon || 'hub'}
          </span>
        </div>
        <div className="min-w-0">
          <h4 className={`font-bold text-white truncate ${titleSizeClass}`}>{node.title}</h4>
          {node.description && (
            <p className="text-[10px] text-slate-400 truncate">{node.description}</p>
          )}
        </div>
        {renderPorts()}
      </div>
    );
  }

  // Default: Rich Mindmap Card (`mindmap_card`)
  return (
    <div
      onPointerDown={(e) => onPointerDownNode(e, node)}
      onDoubleClick={(e) => onDoubleClickNode(e, node)}
      className={`group/node absolute select-none cursor-grab active:cursor-grabbing rounded-2xl p-3.5 bg-[#131a2e]/95 backdrop-blur-xl flex flex-col justify-between transition-all ${selectionRing} ${
        isDimmed ? 'opacity-25' : 'opacity-100'
      }`}
      style={{
        left: node.x,
        top: node.y,
        width: node.width,
        minHeight: node.height,
        zIndex: isSelected ? 25 : 14,
        border: `1.5px solid ${isSelected ? '#818cf8' : `${node.color || '#6366f1'}66`}`,
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${node.color || '#6366f1'}24`, color: node.color }}
          >
            <span className="material-symbols-outlined text-[18px]">
              {node.icon || 'psychology'}
            </span>
          </div>
          <div className="min-w-0">
            <h4 className={`font-bold text-white leading-snug truncate ${titleSizeClass}`}>
              {node.title}
            </h4>
          </div>
        </div>
        {node.collaborator && (
          <div
            className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 border border-white/20"
            style={{ backgroundColor: node.collaborator.color }}
            title={node.collaborator.name}
          >
            {node.collaborator.avatar}
          </div>
        )}
      </div>

      {node.description && (
        <p className={`text-slate-300/90 leading-snug line-clamp-2 mt-2 ${descSizeClass}`}>
          {node.description}
        </p>
      )}

      <div className="mt-2.5 space-y-2">
        {node.tags && node.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {node.tags.slice(0, 3).map((tag, i) => (
              <span
                key={i}
                className="px-1.5 py-0.5 rounded text-[9px] font-semibold"
                style={{
                  backgroundColor: `${node.color || '#6366f1'}22`,
                  color: '#e2e8f0',
                }}
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {typeof node.progress === 'number' && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[9px] font-mono text-slate-400">
              <span>Progreso</span>
              <span>{node.progress}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max(0, Math.min(100, node.progress))}%`,
                  backgroundColor: node.color || '#6366f1',
                }}
              />
            </div>
          </div>
        )}
      </div>

      {renderPorts()}
    </div>
  );
};
