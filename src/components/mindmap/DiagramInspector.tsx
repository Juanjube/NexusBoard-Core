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
import { Button, Input, Select, Textarea } from '../ui';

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
      className="absolute left-3 right-3 bottom-20 top-auto max-h-[52vh] sm:left-auto sm:top-20 sm:right-4 sm:bottom-52 sm:max-h-none sm:w-80 z-30 rounded-2xl bg-surface-container-high/95 backdrop-blur-2xl border border-outline-variant/40 shadow-2xl flex flex-col overflow-hidden select-none"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-outline-variant/30 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="material-symbols-outlined text-[18px] text-primary">
            {selectedNode ? 'tune' : 'timeline'}
          </span>
          <span className="text-xs font-bold text-on-surface truncate">
            {selectedNode ? 'Inspector de Nodo' : 'Inspector de Conector'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-lg bg-surface-container hover:bg-surface-container-highest text-outline hover:text-on-surface flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          title="Deseleccionar"
          aria-label="Cerrar inspector"
        >
          <span className="material-symbols-outlined text-[16px]">close</span>
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar text-xs">
        {selectedNode && (
          <>
            {parentContainer && (
              <div className="p-2.5 rounded-xl bg-primary-container/50 border border-primary/30 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-mono uppercase text-primary">
                    Agrupado en contenedor
                  </div>
                  <div className="text-xs font-semibold text-on-surface truncate">
                    {parentContainer.title}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onDetachFromParent(selectedNode.id)}
                >
                  Desacoplar
                </Button>
              </div>
            )}

            <Input
              label="Título"
              value={selectedNode.title}
              onChange={(e) =>
                onUpdateNode(selectedNode.id, { title: e.target.value })
              }
            />

            {selectedNode.kind !== 'erd_table' &&
              selectedNode.kind !== 'uml_class' && (
                <Textarea
                  label="Descripción"
                  rows={2}
                  value={selectedNode.description || ''}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      description: e.target.value,
                    })
                  }
                />
              )}

            {/* C4 Specific Controls */}
            {selectedNode.kind.startsWith('c4_') && (
              <div className="space-y-3 pt-2 border-t border-outline-variant/30">
                <div className="text-[11px] font-mono uppercase text-info font-bold">
                  Propiedades C4 (Simon Brown)
                </div>

                <Input
                  label="Tecnología [en corchetes]"
                  value={selectedNode.technology || ''}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      technology: e.target.value,
                    })
                  }
                  placeholder="ej. React 19, PostgreSQL, REST"
                />

                <Select
                  label="Nivel C4"
                  value={selectedNode.c4Level || 'Contexto (L1)'}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      c4Level: e.target.value as DiagramNode['c4Level'],
                    })
                  }
                  options={[
                    { value: 'Contexto (L1)', label: 'Contexto (L1)' },
                    { value: 'Contenedores (L2)', label: 'Contenedores (L2)' },
                    { value: 'Componentes (L3)', label: 'Componentes (L3)' },
                  ]}
                />

                {selectedNode.kind === 'c4_system' && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-outline block">
                      Alcance del Sistema
                    </span>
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
                          className={`py-1.5 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                            (selectedNode.c4Variant || 'internal') === v
                              ? 'bg-primary-container border-primary text-primary'
                              : 'bg-surface-container border-outline-variant/40 text-outline hover:text-on-surface'
                          }`}
                        >
                          {v === 'internal' ? 'Interno' : 'Externo (Dashed)'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {selectedNode.kind === 'c4_container' && (
                  <Select
                    label="Tipo de Contenedor"
                    value={selectedNode.c4ContainerSubType || 'api'}
                    onChange={(e) =>
                      onUpdateNode(selectedNode.id, {
                        c4ContainerSubType: e.target.value as C4ContainerSubType,
                      })
                    }
                    options={[
                      { value: 'webapp', label: 'Web App' },
                      { value: 'mobile', label: 'Mobile App' },
                      { value: 'api', label: 'API / Microservicio' },
                      { value: 'database', label: 'Base de Datos (Cilindro)' },
                    ]}
                  />
                )}
              </div>
            )}

            {/* Mindmap Card Controls */}
            {selectedNode.kind === 'mindmap_card' && (
              <div className="space-y-3 pt-2 border-t border-outline-variant/30">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-outline">
                    <label htmlFor="mindmap-node-progress">Progreso de Tareas</label>
                    <span className="font-mono text-on-surface">
                      {selectedNode.progress ?? 0}%
                    </span>
                  </div>
                  <input
                    id="mindmap-node-progress"
                    type="range"
                    min={0}
                    max={100}
                    value={selectedNode.progress ?? 0}
                    onChange={(e) =>
                      onUpdateNode(selectedNode.id, {
                        progress: Number(e.target.value),
                      })
                    }
                    className="w-full accent-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] text-outline block">Etiquetas</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(selectedNode.tags || []).map((t, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-md bg-surface-container border border-outline-variant/30 text-[11px] text-on-surface flex items-center gap-1"
                      >
                        {t}
                        <button
                          type="button"
                          aria-label={`Quitar etiqueta ${t}`}
                          onClick={() =>
                            onUpdateNode(selectedNode.id, {
                              tags: (selectedNode.tags || []).filter((_, i) => i !== idx),
                            })
                          }
                          className="text-outline hover:text-danger cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1.5 items-end">
                    <div className="flex-1">
                      <Input
                        value={newTag}
                        onChange={(e) => setNewTag(e.target.value)}
                        placeholder="Nueva etiqueta..."
                        aria-label="Nueva etiqueta"
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        if (!newTag.trim()) return;
                        onUpdateNode(selectedNode.id, {
                          tags: [...(selectedNode.tags || []), newTag.trim()],
                        });
                        setNewTag('');
                      }}
                    >
                      +
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* ERD Table Fields Editor */}
            {selectedNode.kind === 'erd_table' && (
              <div className="space-y-2.5 pt-2 border-t border-outline-variant/30">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase text-info font-bold">
                    Columnas de Tabla
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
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
                  >
                    + Campo
                  </Button>
                </div>

                <div className="space-y-1.5">
                  {(selectedNode.fields || []).map((field, idx) => (
                    <div
                      key={field.id}
                      className="p-2 rounded-xl bg-surface-container border border-outline-variant/30 space-y-1.5"
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          aria-label="Nombre de columna"
                          value={field.name}
                          onChange={(e) => {
                            const updated = (selectedNode.fields || []).map((f, i) =>
                              i === idx ? { ...f, name: e.target.value } : f
                            );
                            onUpdateNode(selectedNode.id, { fields: updated });
                          }}
                          className="flex-1 min-w-0 bg-surface-container-low text-on-surface font-mono px-2 py-1 rounded text-[11px] outline-none border border-outline-variant/30 focus:border-primary"
                        />
                        <input
                          type="text"
                          aria-label="Tipo de dato"
                          value={field.type}
                          onChange={(e) => {
                            const updated = (selectedNode.fields || []).map((f, i) =>
                              i === idx ? { ...f, type: e.target.value } : f
                            );
                            onUpdateNode(selectedNode.id, { fields: updated });
                          }}
                          className="w-24 bg-surface-container-low text-outline font-mono px-2 py-1 rounded text-[11px] outline-none border border-outline-variant/30 focus:border-primary"
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const updated = (selectedNode.fields || []).map((f, i) =>
                                i === idx ? { ...f, isPrimary: !f.isPrimary } : f
                              );
                              onUpdateNode(selectedNode.id, { fields: updated });
                            }}
                            className={`px-1.5 py-0.5 rounded font-mono font-bold cursor-pointer ${
                              field.isPrimary
                                ? 'bg-warning-container text-warning border border-warning/40'
                                : 'bg-surface-container-low text-outline'
                            }`}
                          >
                            PK
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const updated = (selectedNode.fields || []).map((f, i) =>
                                i === idx ? { ...f, isForeign: !f.isForeign } : f
                              );
                              onUpdateNode(selectedNode.id, { fields: updated });
                            }}
                            className={`px-1.5 py-0.5 rounded font-mono font-bold cursor-pointer ${
                              field.isForeign
                                ? 'bg-info-container text-info border border-info/40'
                                : 'bg-surface-container-low text-outline'
                            }`}
                          >
                            FK
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = (selectedNode.fields || []).filter((_, i) => i !== idx);
                            onUpdateNode(selectedNode.id, {
                              fields: updated,
                              height: Math.max(150, 68 + updated.length * 32),
                            });
                          }}
                          className="text-outline hover:text-danger px-1 cursor-pointer"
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
              <div className="space-y-3 pt-2 border-t border-outline-variant/30">
                <Input
                  label="Estereotipo UML"
                  value={selectedNode.stereotype || ''}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      stereotype: e.target.value,
                    })
                  }
                  placeholder="ej. <<interface>> o <<service>>"
                />

                <div className="space-y-1.5">
                  <span className="text-[11px] font-mono uppercase text-outline block">
                    Atributos (+ / - / #)
                  </span>
                  <div className="space-y-1">
                    {(selectedNode.attributes || []).map((attr, idx) => (
                      <div key={idx} className="flex items-center gap-1">
                        <input
                          type="text"
                          aria-label={`Atributo ${idx + 1}`}
                          value={attr}
                          onChange={(e) => {
                            const next = [...(selectedNode.attributes || [])];
                            next[idx] = e.target.value;
                            onUpdateNode(selectedNode.id, { attributes: next });
                          }}
                          className="flex-1 bg-surface-container text-on-surface font-mono px-2 py-1 rounded text-[11px] border border-outline-variant/30 outline-none"
                        />
                        <button
                          type="button"
                          aria-label="Eliminar atributo"
                          onClick={() =>
                            onUpdateNode(selectedNode.id, {
                              attributes: (selectedNode.attributes || []).filter((_, i) => i !== idx),
                            })
                          }
                          className="text-outline hover:text-danger px-1 cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-1 items-end">
                    <div className="flex-1">
                      <Input
                        value={newAttr}
                        onChange={(e) => setNewAttr(e.target.value)}
                        placeholder="- campo: string"
                        aria-label="Nuevo atributo"
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        if (!newAttr.trim()) return;
                        onUpdateNode(selectedNode.id, {
                          attributes: [...(selectedNode.attributes || []), newAttr.trim()],
                        });
                        setNewAttr('');
                      }}
                    >
                      +
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-mono uppercase text-outline block">
                    Métodos
                  </span>
                  <div className="space-y-1">
                    {(selectedNode.methods || []).map((m, idx) => (
                      <div key={idx} className="flex items-center gap-1">
                        <input
                          type="text"
                          aria-label={`Método ${idx + 1}`}
                          value={m}
                          onChange={(e) => {
                            const next = [...(selectedNode.methods || [])];
                            next[idx] = e.target.value;
                            onUpdateNode(selectedNode.id, { methods: next });
                          }}
                          className="flex-1 bg-surface-container text-primary font-mono px-2 py-1 rounded text-[11px] border border-outline-variant/30 outline-none"
                        />
                        <button
                          type="button"
                          aria-label="Eliminar método"
                          onClick={() =>
                            onUpdateNode(selectedNode.id, {
                              methods: (selectedNode.methods || []).filter((_, i) => i !== idx),
                            })
                          }
                          className="text-outline hover:text-danger px-1 cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-1 items-end">
                    <div className="flex-1">
                      <Input
                        value={newMethod}
                        onChange={(e) => setNewMethod(e.target.value)}
                        placeholder="+ execute(): void"
                        aria-label="Nuevo método"
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        if (!newMethod.trim()) return;
                        onUpdateNode(selectedNode.id, {
                          methods: [...(selectedNode.methods || []), newMethod.trim()],
                        });
                        setNewMethod('');
                      }}
                    >
                      +
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Color & Typography */}
            <div className="space-y-2.5 pt-2 border-t border-outline-variant/30">
              <span className="text-[11px] font-mono uppercase text-outline font-semibold block">
                Color y Tipografía
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {COLOR_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Color ${c}`}
                    onClick={() => onUpdateNode(selectedNode.id, { color: c })}
                    className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                      selectedNode.color === c
                        ? 'border-on-surface scale-110'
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
                    onClick={() => onUpdateNode(selectedNode.id, { fontSize: sz })}
                    className={`py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                      (selectedNode.fontSize || 'md') === sz
                        ? 'bg-primary-container border-primary text-primary'
                        : 'bg-surface-container border-outline-variant/40 text-outline'
                    }`}
                  >
                    {sz === 'sm' ? 'Compacto' : sz === 'md' ? 'Normal' : 'Grande'}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-outline-variant/30 grid grid-cols-2 gap-2">
              <Button
                size="sm"
                variant="secondary"
                icon="content_copy"
                onClick={() => onDuplicateNode(selectedNode.id)}
              >
                Duplicar
              </Button>
              <Button
                size="sm"
                variant="danger"
                icon="delete"
                onClick={() => onDeleteNode(selectedNode.id)}
              >
                Eliminar
              </Button>
            </div>
          </>
        )}

        {/* EDGE INSPECTOR */}
        {!selectedNode && selectedEdge && (
          <>
            <Input
              label="Etiqueta Principal (sobre línea)"
              value={selectedEdge.label || ''}
              onChange={(e) =>
                onUpdateEdge(selectedEdge.id, { label: e.target.value })
              }
              placeholder="ej. Realiza peticiones a"
            />

            <Input
              label="Sub-etiqueta Tecnología [debajo]"
              value={selectedEdge.techLabel || ''}
              onChange={(e) =>
                onUpdateEdge(selectedEdge.id, { techLabel: e.target.value })
              }
              placeholder="ej. [JSON / HTTPS]"
            />

            <div className="space-y-1.5">
              <span className="text-[11px] font-mono uppercase text-outline font-semibold block">
                Cardinalidad (ERD / UML)
              </span>
              <div className="flex gap-1.5 flex-wrap">
                {['', '1', '1..*', '0..*', '1 : 1..*'].map((card) => (
                  <button
                    key={card || 'none'}
                    type="button"
                    onClick={() =>
                      onUpdateEdge(selectedEdge.id, { cardinality: card })
                    }
                    className={`px-2 py-1 rounded-lg font-mono text-[11px] border cursor-pointer ${
                      (selectedEdge.cardinality || '') === card
                        ? 'bg-primary-container border-primary text-primary'
                        : 'bg-surface-container border-outline-variant/40 text-outline'
                    }`}
                  >
                    {card || 'Ninguna'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-mono uppercase text-outline font-semibold block">
                Enrutamiento
              </span>
              <div className="grid grid-cols-3 gap-1.5">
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
                      onUpdateEdge(selectedEdge.id, { routing: r.id })
                    }
                    className={`py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                      selectedEdge.routing === r.id
                        ? 'bg-primary-container border-primary text-primary'
                        : 'bg-surface-container border-outline-variant/40 text-outline'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-[11px] font-mono uppercase text-outline font-semibold block">
                Trazo y Terminación
              </span>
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
                    className={`py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                      selectedEdge.lineStyle === st.id
                        ? 'bg-primary-container border-primary text-primary'
                        : 'bg-surface-container border-outline-variant/40 text-outline'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              <Select
                label="Punta de flecha"
                value={selectedEdge.markerEnd}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    markerEnd: e.target.value as EdgeMarker,
                  })
                }
                options={[
                  { value: 'filled_arrow', label: 'Flecha Rellena' },
                  { value: 'arrow', label: 'Flecha Abierta' },
                  { value: 'hollow_triangle', label: 'Triángulo Hueco (Herencia UML)' },
                  { value: 'diamond', label: 'Rombo (Composición)' },
                  { value: 'none', label: 'Sin Punta' },
                ]}
              />
            </div>

            <div className="pt-3 border-t border-outline-variant/30 grid grid-cols-2 gap-2">
              <Button
                size="sm"
                variant="secondary"
                icon="swap_horiz"
                onClick={() => onReverseEdge(selectedEdge.id)}
              >
                Invertir
              </Button>
              <Button
                size="sm"
                variant="danger"
                icon="delete"
                onClick={() => onDeleteEdge(selectedEdge.id)}
              >
                Eliminar
              </Button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
