import React, { useState } from 'react';
import {
  C4ContainerSubType,
  C4Variant,
  DiagramEdge,
  DiagramNode,
  EdgeLineStyle,
  EdgeMarker,
  EdgeRouting,
  ErdField,
} from '../../types/diagram';

interface DiagramInspectorProps {
  selectedNode: DiagramNode | null;
  selectedEdge: DiagramEdge | null;
  parentContainer: DiagramNode | null;
  onUpdateNode: (nodeId: string, patch: Partial<DiagramNode>) => void;
  onDuplicateNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onDetachFromParent: (nodeId: string) => void;
  onUpdateEdge: (edgeId: string, patch: Partial<DiagramEdge>) => void;
  onReverseEdge: (edgeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onClose: () => void;
}

const COLOR_SWATCHES = [
  '#6366f1',
  '#38bdf8',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#ef4444',
  '#64748b',
];

export const DiagramInspector: React.FC<DiagramInspectorProps> = ({
  selectedNode,
  selectedEdge,
  parentContainer,
  onUpdateNode,
  onDuplicateNode,
  onDeleteNode,
  onDetachFromParent,
  onUpdateEdge,
  onReverseEdge,
  onDeleteEdge,
  onClose,
}) => {
  const [newTag, setNewTag] = useState('');
  const [newAttr, setNewAttr] = useState('');
  const [newMethod, setNewMethod] = useState('');

  if (!selectedNode && !selectedEdge) return null;

  return (
    <aside
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute left-3 right-3 bottom-16 top-auto max-h-[52vh] sm:left-auto sm:top-20 sm:right-4 sm:bottom-52 sm:max-h-none sm:w-80 z-30 rounded-2xl bg-[#0e1424]/94 backdrop-blur-2xl border border-white/10 shadow-2xl flex flex-col overflow-hidden select-none animate-fade-in"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="material-symbols-outlined text-[18px] text-indigo-400">
            {selectedNode ? 'tune' : 'timeline'}
          </span>
          <span className="text-xs font-bold text-white truncate">
            {selectedNode ? 'Inspector de Nodo' : 'Inspector de Conector'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center transition-colors shrink-0"
          title="Deseleccionar"
        >
          <span className="material-symbols-outlined text-[16px]">close</span>
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar text-xs">
        {selectedNode && (
          <>
            {/* Parent grouping indicator */}
            {parentContainer && (
              <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-400/25 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase text-indigo-300">
                    Agrupado en contenedor
                  </div>
                  <div className="text-xs font-semibold text-white truncate">
                    {parentContainer.title}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDetachFromParent(selectedNode.id)}
                  className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[10px] font-semibold text-slate-200 whitespace-nowrap shrink-0"
                >
                  Desacoplar
                </button>
              </div>
            )}

            {/* Title & Description */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono uppercase text-slate-400 font-semibold">
                Título
              </label>
              <input
                type="text"
                value={selectedNode.title}
                onChange={(e) =>
                  onUpdateNode(selectedNode.id, { title: e.target.value })
                }
                className="w-full bg-[#161f36] text-white px-3 py-2 rounded-xl border border-white/10 focus:border-indigo-400 outline-none text-xs font-semibold"
              />
            </div>

            {selectedNode.kind !== 'erd_table' &&
              selectedNode.kind !== 'uml_class' && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono uppercase text-slate-400 font-semibold">
                    Descripción
                  </label>
                  <textarea
                    rows={2}
                    value={selectedNode.description || ''}
                    onChange={(e) =>
                      onUpdateNode(selectedNode.id, {
                        description: e.target.value,
                      })
                    }
                    className="w-full bg-[#161f36] text-white px-3 py-2 rounded-xl border border-white/10 focus:border-indigo-400 outline-none text-xs resize-none"
                  />
                </div>
              )}

            {/* C4 Specific Controls */}
            {selectedNode.kind.startsWith('c4_') && (
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="text-[10px] font-mono uppercase text-sky-300 font-bold">
                  Propiedades C4 (Simon Brown)
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400">
                    Tecnología [en corchetes]
                  </label>
                  <input
                    type="text"
                    value={selectedNode.technology || ''}
                    onChange={(e) =>
                      onUpdateNode(selectedNode.id, {
                        technology: e.target.value,
                      })
                    }
                    placeholder="ej. React 19, PostgreSQL, REST"
                    className="w-full bg-[#161f36] text-sky-200 font-mono px-3 py-1.5 rounded-xl border border-white/10 focus:border-sky-400 outline-none text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400">Nivel C4</label>
                  <select
                    value={selectedNode.c4Level || 'Contexto (L1)'}
                    onChange={(e) =>
                      onUpdateNode(selectedNode.id, {
                        c4Level: e.target.value as DiagramNode['c4Level'],
                      })
                    }
                    className="w-full bg-[#161f36] text-white px-3 py-1.5 rounded-xl border border-white/10 focus:border-indigo-400 outline-none text-xs"
                  >
                    <option value="Contexto (L1)">Contexto (L1)</option>
                    <option value="Contenedores (L2)">Contenedores (L2)</option>
                    <option value="Componentes (L3)">Componentes (L3)</option>
                  </select>
                </div>

                {selectedNode.kind === 'c4_system' && (
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400">
                      Alcance del Sistema
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['internal', 'external'] as C4Variant[]).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() =>
                            onUpdateNode(selectedNode.id, {
                              c4Variant: v,
                              color: v === 'external' ? '#64748b' : '#4f46e5',
                            })
                          }
                          className={`py-1.5 rounded-lg text-[11px] font-semibold border transition-all ${
                            (selectedNode.c4Variant || 'internal') === v
                              ? 'bg-indigo-500/25 border-indigo-400 text-white'
                              : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          {v === 'internal' ? 'Interno' : 'Externo (Dashed)'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {selectedNode.kind === 'c4_container' && (
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400">
                      Tipo de Contenedor
                    </label>
                    <select
                      value={selectedNode.c4ContainerSubType || 'api'}
                      onChange={(e) =>
                        onUpdateNode(selectedNode.id, {
                          c4ContainerSubType: e.target
                            .value as C4ContainerSubType,
                        })
                      }
                      className="w-full bg-[#161f36] text-white px-3 py-1.5 rounded-xl border border-white/10 outline-none text-xs"
                    >
                      <option value="webapp">Web App</option>
                      <option value="mobile">Mobile App</option>
                      <option value="api">API / Microservicio</option>
                      <option value="database">Base de Datos (Cilindro)</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Mindmap Card Controls */}
            {selectedNode.kind === 'mindmap_card' && (
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>Progreso de Tareas</span>
                    <span className="font-mono text-white">
                      {selectedNode.progress ?? 0}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={selectedNode.progress ?? 0}
                    onChange={(e) =>
                      onUpdateNode(selectedNode.id, {
                        progress: Number(e.target.value),
                      })
                    }
                    className="w-full accent-indigo-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] text-slate-400">Etiquetas</label>
                  <div className="flex flex-wrap gap-1.5">
                    {(selectedNode.tags || []).map((t, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-md bg-white/10 text-[10px] text-white flex items-center gap-1"
                      >
                        {t}
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateNode(selectedNode.id, {
                              tags: (selectedNode.tags || []).filter(
                                (_, i) => i !== idx
                              ),
                            })
                          }
                          className="text-slate-400 hover:text-rose-400"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      placeholder="Nueva etiqueta..."
                      className="flex-1 bg-[#161f36] text-white px-2.5 py-1 rounded-lg border border-white/10 text-[11px] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newTag.trim()) return;
                        onUpdateNode(selectedNode.id, {
                          tags: [...(selectedNode.tags || []), newTag.trim()],
                        });
                        setNewTag('');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-indigo-500/25 text-indigo-200 font-semibold text-[11px] hover:bg-indigo-500/40"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ERD Table Fields Editor */}
            {selectedNode.kind === 'erd_table' && (
              <div className="space-y-2.5 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase text-sky-300 font-bold">
                    Columnas de Tabla
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next: ErdField = {
                        id: `f-${Date.now()}`,
                        name: 'new_column',
                        type: 'VARCHAR(120)',
                      };
                      const nextFields = [...(selectedNode.fields || []), next];
                      onUpdateNode(selectedNode.id, {
                        fields: nextFields,
                        height: Math.max(170, 68 + nextFields.length * 32),
                      });
                    }}
                    className="px-2 py-1 rounded-lg bg-sky-500/20 text-sky-200 hover:bg-sky-500/30 text-[10px] font-semibold"
                  >
                    + Campo
                  </button>
                </div>

                <div className="space-y-1.5">
                  {(selectedNode.fields || []).map((field, idx) => (
                    <div
                      key={field.id}
                      className="p-2 rounded-xl bg-[#161f36] border border-white/10 space-y-1.5"
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={field.name}
                          onChange={(e) => {
                            const updated = (selectedNode.fields || []).map(
                              (f, i) =>
                                i === idx ? { ...f, name: e.target.value } : f
                            );
                            onUpdateNode(selectedNode.id, { fields: updated });
                          }}
                          className="flex-1 min-w-0 bg-black/25 text-white font-mono px-2 py-1 rounded text-[11px] outline-none border border-white/5 focus:border-sky-400"
                        />
                        <input
                          type="text"
                          value={field.type}
                          onChange={(e) => {
                            const updated = (selectedNode.fields || []).map(
                              (f, i) =>
                                i === idx ? { ...f, type: e.target.value } : f
                            );
                            onUpdateNode(selectedNode.id, { fields: updated });
                          }}
                          className="w-24 bg-black/25 text-slate-300 font-mono px-2 py-1 rounded text-[10px] outline-none border border-white/5 focus:border-sky-400"
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px]">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const updated = (selectedNode.fields || []).map(
                                (f, i) =>
                                  i === idx
                                    ? { ...f, isPrimary: !f.isPrimary }
                                    : f
                              );
                              onUpdateNode(selectedNode.id, {
                                fields: updated,
                              });
                            }}
                            className={`px-1.5 py-0.5 rounded font-mono font-bold ${
                              field.isPrimary
                                ? 'bg-amber-500/30 text-amber-200 border border-amber-400/50'
                                : 'bg-white/5 text-slate-400'
                            }`}
                          >
                            PK
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const updated = (selectedNode.fields || []).map(
                                (f, i) =>
                                  i === idx
                                    ? { ...f, isForeign: !f.isForeign }
                                    : f
                              );
                              onUpdateNode(selectedNode.id, {
                                fields: updated,
                              });
                            }}
                            className={`px-1.5 py-0.5 rounded font-mono font-bold ${
                              field.isForeign
                                ? 'bg-sky-500/30 text-sky-200 border border-sky-400/50'
                                : 'bg-white/5 text-slate-400'
                            }`}
                          >
                            FK
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = (selectedNode.fields || []).filter(
                              (_, i) => i !== idx
                            );
                            onUpdateNode(selectedNode.id, {
                              fields: updated,
                              height: Math.max(150, 68 + updated.length * 32),
                            });
                          }}
                          className="text-slate-400 hover:text-rose-400 px-1"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* UML Class Editor */}
            {selectedNode.kind === 'uml_class' && (
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400">
                    Estereotipo UML
                  </label>
                  <input
                    type="text"
                    value={selectedNode.stereotype || ''}
                    onChange={(e) =>
                      onUpdateNode(selectedNode.id, {
                        stereotype: e.target.value,
                      })
                    }
                    placeholder="ej. <<interface>> o <<service>>"
                    className="w-full bg-[#161f36] text-purple-200 font-mono px-2.5 py-1.5 rounded-lg border border-white/10 text-[11px] outline-none"
                  />
                </div>

                {/* Attributes */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono uppercase text-slate-400">
                    Atributos (+ / - / #)
                  </label>
                  <div className="space-y-1">
                    {(selectedNode.attributes || []).map((attr, idx) => (
                      <div key={idx} className="flex items-center gap-1">
                        <input
                          type="text"
                          value={attr}
                          onChange={(e) => {
                            const next = [...(selectedNode.attributes || [])];
                            next[idx] = e.target.value;
                            onUpdateNode(selectedNode.id, { attributes: next });
                          }}
                          className="flex-1 bg-[#161f36] text-slate-100 font-mono px-2 py-1 rounded text-[11px] border border-white/10 outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateNode(selectedNode.id, {
                              attributes: (selectedNode.attributes || []).filter(
                                (_, i) => i !== idx
                              ),
                            })
                          }
                          className="text-slate-400 hover:text-rose-400 px-1"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={newAttr}
                      onChange={(e) => setNewAttr(e.target.value)}
                      placeholder="- campo: string"
                      className="flex-1 bg-[#161f36] text-white font-mono px-2 py-1 rounded text-[11px] border border-white/10 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newAttr.trim()) return;
                        onUpdateNode(selectedNode.id, {
                          attributes: [
                            ...(selectedNode.attributes || []),
                            newAttr.trim(),
                          ],
                        });
                        setNewAttr('');
                      }}
                      className="px-2 py-1 rounded bg-purple-500/25 text-purple-200 font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Methods */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono uppercase text-slate-400">
                    Métodos
                  </label>
                  <div className="space-y-1">
                    {(selectedNode.methods || []).map((m, idx) => (
                      <div key={idx} className="flex items-center gap-1">
                        <input
                          type="text"
                          value={m}
                          onChange={(e) => {
                            const next = [...(selectedNode.methods || [])];
                            next[idx] = e.target.value;
                            onUpdateNode(selectedNode.id, { methods: next });
                          }}
                          className="flex-1 bg-[#161f36] text-sky-200 font-mono px-2 py-1 rounded text-[11px] border border-white/10 outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateNode(selectedNode.id, {
                              methods: (selectedNode.methods || []).filter(
                                (_, i) => i !== idx
                              ),
                            })
                          }
                          className="text-slate-400 hover:text-rose-400 px-1"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={newMethod}
                      onChange={(e) => setNewMethod(e.target.value)}
                      placeholder="+ execute(): void"
                      className="flex-1 bg-[#161f36] text-white font-mono px-2 py-1 rounded text-[11px] border border-white/10 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newMethod.trim()) return;
                        onUpdateNode(selectedNode.id, {
                          methods: [
                            ...(selectedNode.methods || []),
                            newMethod.trim(),
                          ],
                        });
                        setNewMethod('');
                      }}
                      className="px-2 py-1 rounded bg-purple-500/25 text-purple-200 font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Color & Typography */}
            <div className="space-y-2.5 pt-2 border-t border-white/10">
              <label className="text-[10px] font-mono uppercase text-slate-400 font-semibold">
                Color y Tipografía
              </label>
              <div className="flex items-center gap-1.5 flex-wrap">
                {COLOR_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onUpdateNode(selectedNode.id, { color: c })}
                    className={`w-6 h-6 rounded-full border-2 transition-transform ${
                      selectedNode.color === c
                        ? 'border-white scale-110'
                        : 'border-transparent opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['sm', 'md', 'lg'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() =>
                      onUpdateNode(selectedNode.id, { fontSize: sz })
                    }
                    className={`py-1 rounded-lg text-[11px] font-semibold border ${
                      (selectedNode.fontSize || 'md') === sz
                        ? 'bg-indigo-500/25 border-indigo-400 text-white'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    {sz === 'sm' ? 'Compacto' : sz === 'md' ? 'Normal' : 'Grande'}
                  </button>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="pt-3 border-t border-white/10 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onDuplicateNode(selectedNode.id)}
                className="py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[15px]">
                  content_copy
                </span>
                <span>Duplicar</span>
              </button>
              <button
                type="button"
                onClick={() => onDeleteNode(selectedNode.id)}
                className="py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[15px]">
                  delete
                </span>
                <span>Eliminar</span>
              </button>
            </div>
          </>
        )}

        {/* EDGE INSPECTOR */}
        {!selectedNode && selectedEdge && (
          <>
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono uppercase text-slate-400 font-semibold">
                Etiqueta Principal (sobre línea)
              </label>
              <input
                type="text"
                value={selectedEdge.label || ''}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, { label: e.target.value })
                }
                placeholder="ej. Realiza peticiones a"
                className="w-full bg-[#161f36] text-white px-3 py-2 rounded-xl border border-white/10 focus:border-indigo-400 outline-none text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-mono uppercase text-slate-400 font-semibold">
                Sub-etiqueta Tecnología [debajo]
              </label>
              <input
                type="text"
                value={selectedEdge.techLabel || ''}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, { techLabel: e.target.value })
                }
                placeholder="ej. [JSON / HTTPS]"
                className="w-full bg-[#161f36] text-sky-200 font-mono px-3 py-2 rounded-xl border border-white/10 focus:border-sky-400 outline-none text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-mono uppercase text-slate-400 font-semibold">
                Cardinalidad (ERD / UML)
              </label>
              <div className="flex gap-1.5 flex-wrap">
                {['', '1', '1..*', '0..*', '1 : 1..*'].map((card) => (
                  <button
                    key={card || 'none'}
                    type="button"
                    onClick={() =>
                      onUpdateEdge(selectedEdge.id, { cardinality: card })
                    }
                    className={`px-2 py-1 rounded-lg font-mono text-[10px] border ${
                      (selectedEdge.cardinality || '') === card
                        ? 'bg-indigo-500/25 border-indigo-400 text-white'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    {card || 'Ninguna'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-mono uppercase text-slate-400 font-semibold">
                Enrutamiento
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'bezier', label: 'Bézier' },
                    { id: 'orthogonal', label: '90° Ortogonal' },
                    { id: 'straight', label: 'Recta' },
                  ] as { id: EdgeRouting; label: string }[]
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() =>
                      onUpdateEdge(selectedEdge.id, { routing: r.id })
                    }
                    className={`py-1.5 rounded-lg text-[10px] font-semibold border ${
                      selectedEdge.routing === r.id
                        ? 'bg-indigo-500/25 border-indigo-400 text-white'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-mono uppercase text-slate-400 font-semibold">
                Trazo y Terminación
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'solid', label: 'Línea Sólida' },
                    { id: 'dashed', label: 'Discontinua' },
                  ] as { id: EdgeLineStyle; label: string }[]
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() =>
                      onUpdateEdge(selectedEdge.id, { lineStyle: st.id })
                    }
                    className={`py-1.5 rounded-lg text-[11px] font-semibold border ${
                      selectedEdge.lineStyle === st.id
                        ? 'bg-indigo-500/25 border-indigo-400 text-white'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              <select
                value={selectedEdge.markerEnd}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    markerEnd: e.target.value as EdgeMarker,
                  })
                }
                className="w-full bg-[#161f36] text-white px-3 py-2 rounded-xl border border-white/10 outline-none text-xs"
              >
                <option value="filled_arrow">Flecha Rellena</option>
                <option value="arrow">Flecha Abierta</option>
                <option value="hollow_triangle">
                  Triángulo Hueco (Herencia UML)
                </option>
                <option value="diamond">Rombo (Composición)</option>
                <option value="none">Sin Punta</option>
              </select>
            </div>

            <div className="pt-3 border-t border-white/10 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onReverseEdge(selectedEdge.id)}
                className="py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold flex items-center justify-center gap-1"
              >
                <span className="material-symbols-outlined text-[15px]">
                  swap_horiz
                </span>
                <span>Invertir</span>
              </button>
              <button
                type="button"
                onClick={() => onDeleteEdge(selectedEdge.id)}
                className="py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold flex items-center justify-center gap-1"
              >
                <span className="material-symbols-outlined text-[15px]">
                  delete
                </span>
                <span>Eliminar</span>
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
