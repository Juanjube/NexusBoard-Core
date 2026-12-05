import React, { useState } from 'react';
import { DIAGRAM_TEMPLATES } from '../../data/diagramTemplates';
import { AiDiagramType, DiagramTemplate } from '../../types/diagram';

interface TemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyTemplate: (template: DiagramTemplate) => void;
}

export const TemplatesModal: React.FC<TemplatesModalProps> = ({
  isOpen,
  onClose,
  onApplyTemplate,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<
    'Todas' | 'Uso General' | 'Ingeniería y Arquitectura'
  >('Todas');

  if (!isOpen) return null;

  const visibleTemplates =
    categoryFilter === 'Todas'
      ? DIAGRAM_TEMPLATES
      : DIAGRAM_TEMPLATES.filter((t) => t.templateCategory === categoryFilter);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-5xl max-h-[86vh] bg-[#0f1526] border border-white/15 rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-fade-in">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center">
              <span className="material-symbols-outlined text-[22px]">
                dashboard_customize
              </span>
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Galería de Plantillas de Diagramación
              </h3>
              <p className="text-xs text-slate-400">
                Mapas mentales, procesos, C4 Simon Brown, ERD relacional y UML
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Body with Left Category Filter */}
        <div className="flex flex-1 min-h-0 flex-col md:flex-row">
          <nav className="w-full md:w-60 border-b md:border-b-0 md:border-r border-white/10 p-4 space-y-1.5 bg-[#0b101d] shrink-0">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 px-2 pb-1">
              Categorías
            </div>
            {(
              [
                { id: 'Todas', icon: 'apps', count: DIAGRAM_TEMPLATES.length },
                {
                  id: 'Uso General',
                  icon: 'hub',
                  count: DIAGRAM_TEMPLATES.filter(
                    (t) => t.templateCategory === 'Uso General'
                  ).length,
                },
                {
                  id: 'Ingeniería y Arquitectura',
                  icon: 'architecture',
                  count: DIAGRAM_TEMPLATES.filter(
                    (t) => t.templateCategory === 'Ingeniería y Arquitectura'
                  ).length,
                },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between text-xs font-semibold transition-all ${
                  categoryFilter === cat.id
                    ? 'bg-indigo-500/20 text-white border border-indigo-400/40'
                    : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <span className="material-symbols-outlined text-[17px] text-indigo-400">
                    {cat.icon}
                  </span>
                  <span className="truncate">{cat.id}</span>
                </div>
                <span className="text-[10px] font-mono text-slate-400">
                  {cat.count}
                </span>
              </button>
            ))}
          </nav>

          {/* Grid of Template Preview Cards */}
          <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 custom-scrollbar">
            {visibleTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onApplyTemplate(tpl)}
                className="text-left bg-[#151d33]/90 hover:bg-[#1b2644] border border-white/10 hover:border-indigo-400/70 rounded-2xl p-4 flex flex-col justify-between transition-all group shadow-lg"
              >
                <div className="space-y-2.5">
                  {/* Mini structural preview banner */}
                  <div className="h-20 rounded-xl bg-[#0b101d] border border-white/5 p-2.5 flex items-center justify-between overflow-hidden relative">
                    <div className="flex items-center gap-1.5">
                      {tpl.nodes.slice(0, 4).map((n) => (
                        <div
                          key={n.id}
                          className="h-7 w-9 rounded-md border flex items-center justify-center text-[8px] font-mono text-white/80"
                          style={{
                            borderColor: `${n.color}88`,
                            backgroundColor: `${n.color}20`,
                          }}
                        >
                          {n.kind.startsWith('c4')
                            ? 'C4'
                            : n.kind === 'erd_table'
                            ? 'SQL'
                            : n.kind === 'uml_class'
                            ? 'UML'
                            : '●'}
                        </div>
                      ))}
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-white/5 text-[10px] font-mono text-indigo-300 shrink-0">
                      {tpl.badge}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-white group-hover:text-indigo-300 transition-colors">
                      {tpl.title}
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                      {tpl.description}
                    </p>
                  </div>
                </div>

                <div className="pt-3 mt-3 border-t border-white/10 flex items-center justify-between text-[10px]">
                  <span className="text-slate-400 font-mono">
                    {tpl.nodes.length} nodos · {tpl.edges.length} conexiones
                  </span>
                  <span className="text-indigo-400 font-bold group-hover:translate-x-0.5 transition-transform">
                    Usar →
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

interface AiDiagramModalProps {
  isOpen: boolean;
  diagramType: AiDiagramType;
  prompt: string;
  isGenerating: boolean;
  errorMsg: string | null;
  onChangeType: (type: AiDiagramType) => void;
  onChangePrompt: (prompt: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

const AI_TYPES: { id: AiDiagramType; label: string; hint: string }[] = [
  { id: 'auto', label: 'Automático', hint: 'La IA elige los mejores nodos' },
  { id: 'c4_container', label: 'C4 Contenedores', hint: 'Boundary + Web/API/DB' },
  { id: 'c4_context', label: 'C4 Contexto', hint: 'Actores y sistemas externos' },
  { id: 'erd', label: 'ERD SQL', hint: 'Tablas, PK, FK y cardinalidad' },
  { id: 'uml', label: 'UML Clases', hint: 'Atributos, métodos y herencia' },
  { id: 'flowchart', label: 'Flujo de Procesos', hint: 'Decisiones, BD y salidas' },
  { id: 'mindmap', label: 'Mapa Mental', hint: 'Tarjetas enriquecidas y ramas' },
];

export const AiDiagramModal: React.FC<AiDiagramModalProps> = ({
  isOpen,
  diagramType,
  prompt,
  isGenerating,
  errorMsg,
  onChangeType,
  onChangePrompt,
  onClose,
  onSubmit,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#0f1526] border border-white/15 rounded-3xl p-6 shadow-2xl flex flex-col gap-5 animate-fade-in">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-r from-indigo-500 to-emerald-400 flex items-center justify-center text-slate-950 shadow-lg">
              <span className="material-symbols-outlined text-[22px]">
                auto_awesome
              </span>
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Generar Diagrama con IA
              </h3>
              <p className="text-xs text-slate-400">
                Crea arquitecturas C4, modelos ERD/UML, flujos o mapas mentales con auto-layout
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="text-[11px] font-mono uppercase text-slate-400 font-semibold">
              Tipo de Diagrama
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {AI_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChangeType(t.id)}
                  className={`px-2.5 py-2 rounded-xl text-left border transition-all ${
                    diagramType === t.id
                      ? 'bg-indigo-500/20 border-indigo-400 text-white'
                      : 'bg-[#161f36] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="text-[11px] font-bold truncate">{t.label}</div>
                  <div className="text-[9.5px] text-slate-400 truncate">
                    {t.hint}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-mono uppercase text-slate-400 font-semibold">
              Describe el sistema, dominio o flujo
            </label>
            <textarea
              required
              rows={3}
              placeholder="ej. Plataforma de telemedicina con app móvil para pacientes, API Gateway en Node.js, motor de videollamadas WebRTC, PostgreSQL y pasarela Stripe..."
              value={prompt}
              onChange={(e) => onChangePrompt(e.target.value)}
              className="w-full bg-[#161f36] text-white p-3.5 rounded-2xl border border-white/15 focus:border-indigo-400 outline-none text-sm resize-none"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white font-semibold text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isGenerating || !prompt.trim()}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-emerald-400 text-slate-950 font-bold text-xs shadow-lg hover:opacity-95 transition-all disabled:opacity-50 flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">
                {isGenerating ? 'progress_activity' : 'magic_button'}
              </span>
              <span>
                {isGenerating ? 'Generando arquitectura...' : 'Generar Diagrama'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface MermaidExportModalProps {
  isOpen: boolean;
  code: string;
  title: string;
  onClose: () => void;
  onCopy: () => void;
  onDownload: () => void;
}

export const MermaidExportModal: React.FC<MermaidExportModalProps> = ({
  isOpen,
  code,
  title,
  onClose,
  onCopy,
  onDownload,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#0f1526] border border-white/15 rounded-3xl p-6 shadow-2xl flex flex-col gap-4 animate-fade-in">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div>
            <h3 className="text-base font-bold text-white">
              Exportar Código Mermaid (.mmd)
            </h3>
            <p className="text-xs text-slate-400">{title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <pre className="w-full max-h-80 overflow-auto rounded-2xl bg-[#090d16] border border-white/10 p-4 text-xs font-mono text-sky-200 leading-relaxed">
          {code}
        </pre>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCopy}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">
              content_copy
            </span>
            <span>Copiar Código</span>
          </button>
          <button
            type="button"
            onClick={onDownload}
            className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">
              download
            </span>
            <span>Descargar .mmd</span>
          </button>
        </div>
      </div>
    </div>
  );
};
