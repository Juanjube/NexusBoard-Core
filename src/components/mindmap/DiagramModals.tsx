import React, { useState } from 'react';
import { DIAGRAM_TEMPLATES } from '../../data/diagramTemplates';
import { AiDiagramType, DiagramTemplate } from '../../types/diagram';
import { Modal, Button, Textarea, Skeleton } from '../ui';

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

  const visibleTemplates =
    categoryFilter === 'Todas'
      ? DIAGRAM_TEMPLATES
      : DIAGRAM_TEMPLATES.filter((t) => t.templateCategory === categoryFilter);

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Galería de Plantillas de Diagramación"
      subtitle="Mapas mentales, procesos, C4 Simon Brown, ERD relacional y UML"
      icon="dashboard_customize"
      maxWidthClass="sm:max-w-5xl"
    >
      <div className="flex flex-col md:flex-row gap-4 min-h-[420px]">
        <nav className="w-full md:w-60 space-y-1.5 bg-surface-container-low rounded-2xl p-3 border border-outline-variant/30 shrink-0">
          <div className="nx-caption uppercase tracking-wider text-outline px-2 pb-1">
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
              className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between text-xs font-semibold transition-all cursor-pointer ${
                categoryFilter === cat.id
                  ? 'bg-primary-container text-primary border border-primary/40'
                  : 'text-outline hover:text-on-surface hover:bg-surface-container border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                <span className="material-symbols-outlined text-[17px] text-primary">
                  {cat.icon}
                </span>
                <span className="truncate">{cat.id}</span>
              </div>
              <span className="text-[11px] font-mono">{cat.count}</span>
            </button>
          ))}
        </nav>

        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto max-h-[60vh] pr-1">
          {visibleTemplates.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onApplyTemplate(tpl)}
              className="text-left bg-surface-container hover:bg-surface-container-high border border-outline-variant/40 hover:border-primary rounded-2xl p-4 flex flex-col justify-between transition-all group shadow-sm cursor-pointer"
            >
              <div className="space-y-2.5">
                <div className="h-20 rounded-xl bg-surface-container-low border border-outline-variant/30 p-2.5 flex items-center justify-between overflow-hidden relative">
                  <div className="flex items-center gap-1.5">
                    {tpl.nodes.slice(0, 4).map((n) => (
                      <div
                        key={n.id}
                        className="h-7 w-9 rounded-md border flex items-center justify-center text-[11px] font-mono text-on-surface"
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
                  <span className="px-2 py-0.5 rounded-md bg-surface-container-highest text-[11px] font-mono text-primary shrink-0">
                    {tpl.badge}
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-on-surface group-hover:text-primary transition-colors">
                    {tpl.title}
                  </h4>
                  <p className="text-[11px] text-outline mt-1 leading-relaxed">
                    {tpl.description}
                  </p>
                </div>
              </div>

              <div className="pt-3 mt-3 border-t border-outline-variant/30 flex items-center justify-between text-[11px]">
                <span className="text-outline font-mono">
                  {tpl.nodes.length} nodos · {tpl.edges.length} conexiones
                </span>
                <span className="text-primary font-bold group-hover:translate-x-0.5 transition-transform">
                  Usar →
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </Modal>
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
  { id: 'auto', label: 'Automático', hint: 'Mejores nodos' },
  { id: 'c4_container', label: 'C4 Contenedores', hint: 'Web / API / DB' },
  { id: 'c4_context', label: 'C4 Contexto', hint: 'Actores y sistemas' },
  { id: 'erd', label: 'ERD SQL', hint: 'Tablas, PK y FK' },
  { id: 'uml', label: 'UML Clases', hint: 'Atributos y métodos' },
  { id: 'flowchart', label: 'Flujo', hint: 'Decisiones y BD' },
  { id: 'mindmap', label: 'Mapa Mental', hint: 'Tarjetas y ramas' },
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
  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Generar Diagrama con IA"
      subtitle="Crea arquitecturas C4, modelos ERD/UML, flujos o mapas mentales con auto-layout"
      icon="auto_awesome"
      maxWidthClass="sm:max-w-xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form="ai-diagram-form"
            variant="primary"
            loading={isGenerating}
            disabled={!prompt.trim()}
            icon="magic_button"
          >
            {isGenerating ? 'Generando arquitectura...' : 'Generar Diagrama'}
          </Button>
        </>
      }
    >
      <form id="ai-diagram-form" onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <span className="nx-caption font-mono uppercase text-outline block">
            Tipo de Diagrama
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {AI_TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeType(t.id)}
                className={`px-2.5 py-2 rounded-xl text-left border transition-all cursor-pointer ${
                  diagramType === t.id
                    ? 'bg-primary-container border-primary text-primary'
                    : 'bg-surface-container border-outline-variant/40 text-on-surface hover:border-outline'
                }`}
              >
                <div className="text-[11px] font-bold truncate">{t.label}</div>
                <div className="text-[11px] text-outline truncate">{t.hint}</div>
              </button>
            ))}
          </div>
        </div>

        <Textarea
          label="Describe el sistema, dominio o flujo"
          required
          rows={3}
          placeholder="ej. Plataforma de telemedicina con app móvil para pacientes, API Gateway en Node.js, WebRTC, PostgreSQL y pasarela Stripe..."
          value={prompt}
          onChange={(e) => onChangePrompt(e.target.value)}
        />

        {isGenerating && (
          <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/30 space-y-2">
            <div className="text-[11px] font-semibold text-primary">
              Sintetizando nodos y jerarquía de conexiones...
            </div>
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-danger-container border border-danger/30 text-xs text-danger flex items-center justify-between gap-3">
            <span>{errorMsg}</span>
            <Button type="submit" size="sm" variant="danger">
              Reintentar
            </Button>
          </div>
        )}
      </form>
    </Modal>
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
  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Exportar Código Mermaid (.mmd)"
      subtitle={title}
      icon="code"
      maxWidthClass="sm:max-w-2xl"
      footer={
        <>
          <Button variant="secondary" icon="content_copy" onClick={onCopy}>
            Copiar Código
          </Button>
          <Button variant="primary" icon="download" onClick={onDownload}>
            Descargar .mmd
          </Button>
        </>
      }
    >
      <pre className="w-full max-h-80 overflow-auto rounded-xl bg-surface-container border border-outline-variant/40 p-4 text-xs font-mono text-on-surface leading-relaxed">
        {code}
      </pre>
    </Modal>
  );
};
