import React, { useMemo, useState } from 'react';
import { SHAPE_CATALOG } from '../../data/diagramTemplates';
import { NodeCategory, ShapeCatalogItem } from '../../types/diagram';
import { Input } from '../ui';

interface ShapeLibrarySidebarProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  onInsertShape: (item: ShapeCatalogItem) => void;
}

const CATEGORIES: { id: NodeCategory; title: string; icon: string }[] = [
  { id: 'mindmap', title: 'Mapas Mentales y Negocios', icon: 'hub' },
  { id: 'flowchart', title: 'Diagramas de Flujo', icon: 'account_tree' },
  { id: 'engineering', title: 'Ingeniería (ERD y UML)', icon: 'table_chart' },
  { id: 'c4', title: 'Arquitectura C4 (Simon Brown)', icon: 'layers' },
];

export const ShapeLibrarySidebar: React.FC<ShapeLibrarySidebarProps> = ({
  isOpen,
  onToggleOpen,
  onInsertShape,
}) => {
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Record<NodeCategory, boolean>>({
    mindmap: true,
    flowchart: true,
    engineering: true,
    c4: true,
  });

  const filteredByCategory = useMemo(() => {
    const q = search.trim().toLowerCase();
    const result: Record<NodeCategory, ShapeCatalogItem[]> = {
      mindmap: [],
      flowchart: [],
      engineering: [],
      c4: [],
    };
    for (const item of SHAPE_CATALOG) {
      if (
        !q ||
        item.label.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.kind.toLowerCase().includes(q)
      ) {
        result[item.category].push(item);
      }
    }
    return result;
  }, [search]);

  if (!isOpen) {
    return (
      <div className="hidden md:block absolute top-20 left-4 z-30">
        <button
          type="button"
          onClick={onToggleOpen}
          className="px-3 py-2 rounded-xl bg-surface-container-high/95 backdrop-blur-xl border border-outline-variant/40 text-on-surface hover:border-primary shadow-xl flex items-center gap-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer"
          title="Abrir librería de formas"
        >
          <span className="material-symbols-outlined text-[18px] text-primary">widgets</span>
          <span>Formas</span>
        </button>
      </div>
    );
  }

  return (
    <aside className="absolute top-20 left-3 sm:left-4 bottom-20 md:bottom-4 w-64 max-w-[calc(100vw-1.5rem)] z-30 rounded-2xl bg-surface-container-high/95 backdrop-blur-2xl border border-outline-variant/40 shadow-2xl flex flex-col overflow-hidden select-none">
      {/* Header */}
      <div className="px-3.5 py-3 border-b border-outline-variant/30 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="material-symbols-outlined text-[18px] text-primary">widgets</span>
          <span className="text-xs font-bold text-on-surface truncate">Librería de Formas</span>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          className="w-8 h-8 rounded-lg bg-surface-container hover:bg-surface-container-highest text-outline hover:text-on-surface flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          title="Contraer panel"
          aria-label="Contraer librería de formas"
        >
          <span className="material-symbols-outlined text-[16px]">chevron_left</span>
        </button>
      </div>

      {/* Search */}
      <div className="p-2.5 border-b border-outline-variant/30">
        <div className="relative">
          <Input
            leftIcon="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar forma (C4, ERD...)"
            aria-label="Buscar forma en librería"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface text-xs cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
        <p className="text-[11px] text-outline mt-1.5 px-0.5">
          Arrastra al lienzo o haz clic para insertar
        </p>
      </div>

      {/* Categories Accordion */}
      <div className="flex-1 overflow-y-auto p-2 space-y-2 custom-scrollbar">
        {CATEGORIES.map((cat) => {
          const items = filteredByCategory[cat.id];
          if (search.trim() && items.length === 0) return null;
          const isCatExpanded = search.trim() ? true : expanded[cat.id];

          return (
            <div
              key={cat.id}
              className="rounded-xl bg-surface-container-low/70 border border-outline-variant/30 overflow-hidden"
            >
              <button
                type="button"
                onClick={() =>
                  setExpanded((prev) => ({ ...prev, [cat.id]: !prev[cat.id] }))
                }
                className="w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-surface-container-highest/50 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="material-symbols-outlined text-[15px] text-primary shrink-0">
                    {cat.icon}
                  </span>
                  <span className="text-[11px] font-semibold text-on-surface truncate">
                    {cat.title}
                  </span>
                </div>
                <span className="material-symbols-outlined text-[15px] text-outline shrink-0">
                  {isCatExpanded ? 'expand_less' : 'expand_more'}
                </span>
              </button>

              {isCatExpanded && (
                <div className="p-1.5 pt-0.5 grid grid-cols-1 gap-1">
                  {items.map((item, idx) => (
                    <button
                      type="button"
                      key={`${item.kind}-${idx}`}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          'application/nexus-shape',
                          JSON.stringify(item)
                        );
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onClick={() => onInsertShape(item)}
                      className="group w-full text-left flex items-center gap-2.5 px-2 py-2 rounded-lg bg-surface-container hover:bg-surface-container-highest border border-outline-variant/25 hover:border-primary/50 cursor-grab active:cursor-grabbing transition-all"
                    >
                      <span
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${item.defaultColor}22`,
                          color: item.defaultColor,
                        }}
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          {item.icon}
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[11px] font-semibold text-on-surface truncate">
                          {item.label}
                        </span>
                        <span className="block text-[11px] text-outline truncate">
                          {item.subtitle}
                        </span>
                      </span>
                      <span className="material-symbols-outlined text-[14px] text-outline opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        add
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
};
