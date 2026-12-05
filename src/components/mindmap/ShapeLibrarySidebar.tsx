import React, { useMemo, useState } from 'react';
import { SHAPE_CATALOG } from '../../data/diagramTemplates';
import { NodeCategory, ShapeCatalogItem } from '../../types/diagram';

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
      <div className="absolute top-24 sm:top-20 left-3 sm:left-4 z-30">
        <button
          type="button"
          onClick={onToggleOpen}
          className="px-3 py-2 rounded-xl bg-[#111829]/90 backdrop-blur-xl border border-white/10 text-slate-200 hover:text-white hover:border-indigo-400/60 shadow-2xl flex items-center gap-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-all"
          title="Abrir librería de formas"
        >
          <span className="material-symbols-outlined text-[18px] text-indigo-400">
            widgets
          </span>
          <span>Formas</span>
        </button>
      </div>
    );
  }

  return (
    <aside className="absolute top-24 sm:top-20 left-3 sm:left-4 bottom-16 md:bottom-4 w-64 max-w-[calc(100vw-1.5rem)] z-30 rounded-2xl bg-[#0e1424]/92 backdrop-blur-2xl border border-white/10 shadow-2xl flex flex-col overflow-hidden select-none">
      {/* Header */}
      <div className="px-3.5 py-3 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="material-symbols-outlined text-[18px] text-indigo-400">
            widgets
          </span>
          <span className="text-xs font-bold text-white truncate">
            Librería de Formas
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center transition-colors shrink-0"
          title="Contraer panel"
        >
          <span className="material-symbols-outlined text-[16px]">chevron_left</span>
        </button>
      </div>

      {/* Search */}
      <div className="p-2.5 border-b border-white/10">
        <div className="relative flex items-center">
          <span className="material-symbols-outlined absolute left-2.5 text-slate-400 text-[15px]">
            search
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar forma (C4, ERD, UML...)"
            className="w-full bg-[#161f36] text-white placeholder:text-slate-500 pl-8 pr-7 py-1.5 rounded-lg text-xs border border-white/10 focus:border-indigo-400 outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 text-slate-400 hover:text-white text-xs"
            >
              ✕
            </button>
          )}
        </div>
        <p className="text-[10px] text-slate-500 mt-1.5 px-0.5">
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
            <div key={cat.id} className="rounded-xl bg-white/[0.02] border border-white/5 overflow-hidden">
              <button
                type="button"
                onClick={() =>
                  setExpanded((prev) => ({ ...prev, [cat.id]: !prev[cat.id] }))
                }
                className="w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-white/[0.04] transition-colors"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="material-symbols-outlined text-[15px] text-indigo-300 shrink-0">
                    {cat.icon}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-200 truncate">
                    {cat.title}
                  </span>
                </div>
                <span className="material-symbols-outlined text-[15px] text-slate-400 shrink-0">
                  {isCatExpanded ? 'expand_less' : 'expand_more'}
                </span>
              </button>

              {isCatExpanded && (
                <div className="p-1.5 pt-0.5 grid grid-cols-1 gap-1">
                  {items.map((item, idx) => (
                    <div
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
                      className="group flex items-center gap-2.5 px-2 py-1.5 rounded-lg bg-[#141c31]/80 hover:bg-[#1b2644] border border-white/5 hover:border-indigo-400/50 cursor-grab active:cursor-grabbing transition-all"
                    >
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${item.defaultColor}22`,
                          color: item.defaultColor,
                        }}
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          {item.icon}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-slate-100 group-hover:text-white truncate">
                          {item.label}
                        </div>
                        <div className="text-[9.5px] text-slate-400 truncate">
                          {item.subtitle}
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-[14px] text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        add
                      </span>
                    </div>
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
