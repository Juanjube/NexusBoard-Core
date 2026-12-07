import React, { useMemo, useRef, useState } from 'react';
import { ScreenId, KanbanTask, TaskAttachment } from '../types';
import {
  Avatar,
  Badge,
  BadgeVariant,
  Button,
  EmptyState,
  Input,
  Modal,
  Select,
} from '../components/ui';
import { useToast } from '../contexts/ToastContext';

interface ArchivosScreenProps {
  onNavigate: (screen: ScreenId) => void;
  tasks: KanbanTask[];
  onAddAttachment?: (taskId: string, attachment: TaskAttachment) => void;
}

interface EnrichedAttachment extends TaskAttachment {
  taskId: string;
  taskCode: string;
  taskTitle: string;
  assigneeName: string;
  assigneeLetter: string;
  assigneeColor: string;
}

const getExtension = (filename: string): string => {
  const parts = filename.split('.');
  return parts.length > 1 ? parts[parts.length - 1].toUpperCase() : 'FILE';
};

const parseSizeToBytes = (sizeStr: string): number => {
  const match = sizeStr.trim().match(/^([\d.]+)\s*(B|KB|MB|GB)$/i);
  if (!match) return 0;
  const val = parseFloat(match[1]);
  const unit = match[2].toUpperCase();
  if (unit === 'GB') return val * 1024 * 1024 * 1024;
  if (unit === 'MB') return val * 1024 * 1024;
  if (unit === 'KB') return val * 1024;
  return val;
};

const parseRelativeTimeWeight = (uploadedAt: string): number => {
  const lower = uploadedAt.toLowerCase();
  if (lower.includes('justo') || lower.includes('ahora')) return 1000;
  if (lower.includes('hoy')) return 850;
  if (lower.includes('hora')) return 800;
  if (lower.includes('ayer')) return 650;
  if (lower.includes('día') || lower.includes('dia')) {
    const num = parseInt(lower.match(/\d+/)?.[0] || '3', 10);
    return Math.max(200, 600 - num * 50);
  }
  if (lower.includes('semana')) {
    const num = parseInt(lower.match(/\d+/)?.[0] || '1', 10);
    return Math.max(50, 180 - num * 40);
  }
  return 100;
};

const inferTypeFromFilename = (filename: string): TaskAttachment['type'] => {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  if (ext === 'pdf') return 'pdf';
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) return 'image';
  if (['fig', 'sketch'].includes(ext)) return 'figma';
  if (
    ['json', 'yaml', 'yml', 'ts', 'tsx', 'js', 'jsx', 'css', 'scss', 'log', 'sql', 'md', 'html'].includes(
      ext
    )
  ) {
    return 'code';
  }
  if (['zip', 'tar', 'gz', 'rar'].includes(ext)) return 'archive';
  return 'doc';
};

const formatFileSize = (bytes: number): string => {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

const SAMPLE_CODE_PREVIEWS: Record<string, string> = {
  'google-calendar-v3-schema.json': `{
  "kind": "calendar#event",
  "etag": "\\"3402918274610000\\"",
  "id": "nex_sprint42_sync_evt",
  "status": "confirmed",
  "summary": "Review Arquitectura CRDT + Push Sync",
  "start": {
    "dateTime": "2026-05-14T11:00:00-05:00",
    "timeZone": "America/Bogota"
  },
  "end": {
    "dateTime": "2026-05-14T12:00:00-05:00",
    "timeZone": "America/Bogota"
  },
  "conferenceData": {
    "createRequest": {
      "requestId": "nexus-meet-492",
      "conferenceSolutionKey": { "type": "hangoutsMeet" }
    }
  }
}`,
  'sync-webhook-contract.yaml': `openapi: 3.1.0
info:
  title: NexusBoard Calendar Push Webhook
  version: 2.4.0
paths:
  /api/webhooks/google-calendar:
    post:
      summary: Recibe notificaciones incrementales de Google Calendar v3
      headers:
        X-Goog-Channel-ID:
          required: true
          schema: { type: string, format: uuid }
        X-Goog-Resource-State:
          required: true
          schema: { enum: [sync, exists, not_exists] }
      responses:
        "200":
          description: Delta CRDT aplicado al estado del Sprint`,
  'nexus-design-tokens-v2.json': `{
  "theme": "NexusBoard Deep Focus Dark",
  "surface": {
    "canvas": "#0b1326",
    "containerLow": "#131b2e",
    "container": "#171f33",
    "containerHigh": "#222a3d"
  },
  "accents": {
    "primary": "#8083ff",
    "primaryTint": "#c0c1ff",
    "emerald": "#4edea3"
  },
  "radius": {
    "card": "12px",
    "modal": "16px"
  }
}`,
  'color-palette-tokens.css': `:root[data-theme="deep-focus"] {
  --nx-surface-base: #0b1326;
  --nx-surface-elevated: #131b2e;
  --nx-border-hairline: rgba(255, 255, 255, 0.10);
  --nx-accent-violet: #8083ff;
  --nx-accent-emerald: #4edea3;
  --nx-text-primary: #dae2fd;
  --nx-text-muted: #908fa0;
}`,
  'crdt-conflict-resolution-tests.ts': `import * as Y from 'yjs';
import { describe, it, expect } from 'vitest';

describe('CRDT Awareness & Concurrent Mutations', () => {
  it('converges 10,000 simultaneous canvas node updates', () => {
    const docA = new Y.Doc();
    const docB = new Y.Doc();
    const nodesA = docA.getMap('nodes');
    const nodesB = docB.getMap('nodes');

    nodesA.set('n-1', { x: 420, y: 180, title: 'Nexus Core' });
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));

    expect(nodesB.get('n-1')).toEqual({
      x: 420,
      y: 180,
      title: 'Nexus Core',
    });
  });
});`,
  'cursor-interpolation-benchmarks.log': `[10:14:02.118] INFO  P2P Mesh initialized (peers=4, protocol=webrtc-crdt)
[10:14:02.405] BENCH 60fps cursor spline interpolation: avg=0.42ms p99=1.18ms
[10:14:03.012] BENCH Viewport batch redraw (120 nodes): 2.8ms GPU composite
[10:14:04.229] PASS  Zero frame drops across 10,000 pointer events`,
};

export const ArchivosScreen: React.FC<ArchivosScreenProps> = ({
  onNavigate,
  tasks,
  onAddAttachment,
}) => {
  const { showToast } = useToast();
  const [selectedType, setSelectedType] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'size'>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewAttachment, setPreviewAttachment] =
    useState<EnrichedAttachment | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Upload modal state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadName, setUploadName] = useState('');
  const [uploadSize, setUploadSize] = useState('420 KB');
  const [uploadType, setUploadType] = useState<TaskAttachment['type']>('doc');
  const [uploadTaskId, setUploadTaskId] = useState<string>(tasks[0]?.id || '');
  const [uploadUrl, setUploadUrl] = useState<string | undefined>(undefined);
  const [uploadPreviewContent, setUploadPreviewContent] = useState<
    string | undefined
  >(undefined);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Collect all attachments from tasks
  const allAttachments = useMemo<EnrichedAttachment[]>(() => {
    const list: EnrichedAttachment[] = [];
    tasks.forEach((task) => {
      if (task.attachments && task.attachments.length > 0) {
        task.attachments.forEach((att) => {
          list.push({
            ...att,
            taskId: task.id,
            taskCode: task.code,
            taskTitle: task.title,
            assigneeName: task.assignee.name,
            assigneeLetter: task.assignee.avatarLetter,
            assigneeColor: task.assignee.avatarColor,
          });
        });
      }
    });
    return list;
  }, [tasks]);

  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: allAttachments.length,
      pdf: 0,
      image: 0,
      figma: 0,
      code: 0,
    };
    allAttachments.forEach((att) => {
      if (counts[att.type] !== undefined) {
        counts[att.type] += 1;
      }
    });
    return counts;
  }, [allAttachments]);

  const filteredAttachments = useMemo(() => {
    return allAttachments.filter((att) => {
      if (selectedType !== 'all' && att.type !== selectedType) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = att.name.toLowerCase().includes(q);
        const matchTask =
          att.taskCode.toLowerCase().includes(q) ||
          att.taskTitle.toLowerCase().includes(q);
        if (!matchName && !matchTask) return false;
      }
      return true;
    });
  }, [allAttachments, selectedType, searchQuery]);

  const sortedAttachments = useMemo(() => {
    return [...filteredAttachments].sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'size') {
        return parseSizeToBytes(b.size) - parseSizeToBytes(a.size);
      }
      return (
        parseRelativeTimeWeight(b.uploadedAt) -
        parseRelativeTimeWeight(a.uploadedAt)
      );
    });
  }, [filteredAttachments, sortBy]);

  const getAttachmentMeta = (type: TaskAttachment['type']): {
    icon: string;
    label: string;
    color: string;
    accentText: string;
    badgeVariant: BadgeVariant;
  } => {
    switch (type) {
      case 'pdf':
        return {
          icon: 'picture_as_pdf',
          label: 'PDF',
          color: 'text-danger bg-danger-container border-danger/30',
          accentText: 'text-danger',
          badgeVariant: 'danger',
        };
      case 'image':
        return {
          icon: 'image',
          label: 'Imagen',
          color: 'text-success bg-success-container border-success/30',
          accentText: 'text-success',
          badgeVariant: 'success',
        };
      case 'figma':
        return {
          icon: 'design_services',
          label: 'Figma',
          color: 'text-primary bg-primary-container/60 border-primary/35',
          accentText: 'text-primary',
          badgeVariant: 'primary',
        };
      case 'code':
        return {
          icon: 'code',
          label: 'Código',
          color: 'text-info bg-info-container border-info/30',
          accentText: 'text-info',
          badgeVariant: 'info',
        };
      case 'archive':
        return {
          icon: 'folder_zip',
          label: 'Archivo',
          color: 'text-warning bg-warning-container border-warning/30',
          accentText: 'text-warning',
          badgeVariant: 'warning',
        };
      case 'doc':
      default:
        return {
          icon: 'description',
          label: 'Documento',
          color: 'text-info bg-info-container border-info/30',
          accentText: 'text-info',
          badgeVariant: 'info',
        };
    }
  };

  const getCodeContentForAttachment = (att: EnrichedAttachment): string => {
    if (att.previewContent) return att.previewContent;
    if (SAMPLE_CODE_PREVIEWS[att.name]) return SAMPLE_CODE_PREVIEWS[att.name];
    const ext = getExtension(att.name).toLowerCase();
    return `// Archivo: ${att.name} (${att.size})\n// Ticket asociado: ${att.taskCode} — ${att.taskTitle}\n// Formato: .${ext}\n\nexport const resourceMetadata = {\n  fileName: "${att.name}",\n  taskCode: "${att.taskCode}",\n  uploadedAt: "${att.uploadedAt}",\n  status: "synced"\n};`;
  };

  const handleDownloadAttachment = (att: EnrichedAttachment) => {
    try {
      if (att.url) {
        const a = document.createElement('a');
        a.href = att.url;
        a.download = att.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } else {
        const content =
          att.type === 'code'
            ? getCodeContentForAttachment(att)
            : `NexusBoard Core — Recurso Adjunto\nArchivo: ${att.name}\nTamaño: ${att.size}\nTicket: ${att.taskCode} (${att.taskTitle})\nSubido: ${att.uploadedAt}\n`;
        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = att.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      }
    } catch {
      // Fallback to toast notification if download blocked
    }
    showToast(`Descargando "${att.name}"...`, 'info');
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploadName(file.name);
    setUploadSize(formatFileSize(file.size));
    const inferred = inferTypeFromFilename(file.name);
    setUploadType(inferred);

    if (inferred === 'image') {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setUploadUrl(reader.result);
          setUploadPreviewContent(undefined);
        }
      };
      reader.readAsDataURL(file);
    } else if (inferred === 'code' || inferred === 'doc') {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setUploadPreviewContent(reader.result.slice(0, 6000));
          setUploadUrl(undefined);
        }
      };
      reader.readAsText(file);
    } else {
      setUploadUrl(undefined);
      setUploadPreviewContent(undefined);
    }
  };

  const resetUploadModal = () => {
    setUploadName('');
    setUploadSize('420 KB');
    setUploadType('doc');
    setUploadTaskId(tasks[0]?.id || '');
    setUploadUrl(undefined);
    setUploadPreviewContent(undefined);
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmitUpload = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = uploadName.trim();
    if (!cleanName) {
      setUploadError('Selecciona un archivo o ingresa un nombre válido.');
      return;
    }
    const targetTaskId = uploadTaskId || tasks[0]?.id;
    if (!targetTaskId) {
      setUploadError('Selecciona una tarea NEX-... asociada.');
      return;
    }

    const newAtt: TaskAttachment = {
      id: `att-${Date.now()}`,
      name: cleanName,
      size: uploadSize.trim() || '250 KB',
      type: uploadType,
      url: uploadUrl,
      previewContent: uploadPreviewContent,
      uploadedAt: 'Justo ahora',
    };

    onAddAttachment?.(targetTaskId, newAtt);
    const linkedTask = tasks.find((t) => t.id === targetTaskId);
    setShowUploadModal(false);
    resetUploadModal();
    showToast(
      `Archivo "${cleanName}" añadido a ${linkedTask?.code || 'la tarea'}`,
      'success'
    );
  };

  const renderVisualPreview = (att: EnrichedAttachment) => {
    if (att.type === 'image') {
      if (att.url) {
        return (
          <div className="rounded-xl overflow-hidden border border-outline-variant/40 bg-surface-container-lowest flex items-center justify-center max-h-[340px]">
            <img
              src={att.url}
              alt={att.name}
              referrerPolicy="no-referrer"
              className="max-h-[340px] w-auto object-contain"
            />
          </div>
        );
      }

      if (att.name.includes('palette')) {
        return (
          <div className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-5 space-y-4">
            <div className="flex items-center justify-between text-xs text-outline">
              <span>Muestra cromática · Deep Focus WCAG AAA</span>
              <span className="font-mono tabular-nums">14.2:1 contraste</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { name: 'Canvas OLED', hex: '#0B1326' },
                { name: 'Surface Low', hex: '#131B2E' },
                { name: 'Violet Core', hex: '#8083FF' },
                { name: 'Emerald Live', hex: '#4EDEA3' },
              ].map((sw) => (
                <div
                  key={sw.name}
                  className="rounded-lg border border-outline-variant/40 overflow-hidden bg-surface-container-low"
                >
                  <div className="h-14" style={{ backgroundColor: sw.hex }} />
                  <div className="p-2">
                    <div className="text-[11px] font-semibold text-on-surface truncate">
                      {sw.name}
                    </div>
                    <div className="text-[11px] font-mono text-outline">
                      {sw.hex}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      }

      return (
        <div className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-5 flex flex-col items-center justify-center gap-3">
          <svg
            viewBox="0 0 460 180"
            className="w-full max-w-md h-auto"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern
                id="preview-grid"
                width="20"
                height="20"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="2" cy="2" r="1" fill="var(--nx-outline)" fillOpacity="0.28" />
              </pattern>
            </defs>
            <rect width="460" height="180" rx="12" fill="url(#preview-grid)" />
            <path
              d="M 120 90 C 175 90, 175 48, 225 48"
              stroke="var(--nx-primary)"
              strokeWidth="2"
              fill="none"
              strokeDasharray="5 4"
            />
            <path
              d="M 120 90 C 175 90, 175 132, 225 132"
              stroke="var(--nx-tertiary)"
              strokeWidth="2"
              fill="none"
            />
            <path
              d="M 335 48 C 365 48, 365 90, 385 90"
              stroke="var(--nx-primary)"
              strokeWidth="2"
              fill="none"
            />
            <path
              d="M 335 132 C 365 132, 365 90, 385 90"
              stroke="var(--nx-tertiary)"
              strokeWidth="2"
              fill="none"
            />
            <rect
              x="24"
              y="66"
              width="96"
              height="48"
              rx="10"
              fill="var(--nx-surface-container-high)"
              stroke="var(--nx-primary)"
              strokeOpacity="0.6"
            />
            <text
              x="72"
              y="94"
              textAnchor="middle"
              fill="var(--nx-on-surface)"
              fontSize="11"
              fontWeight="600"
            >
              Client Node
            </text>
            <rect
              x="225"
              y="26"
              width="110"
              height="44"
              rx="10"
              fill="var(--nx-surface-container-high)"
              stroke="var(--nx-primary)"
              strokeOpacity="0.45"
            />
            <text
              x="280"
              y="52"
              textAnchor="middle"
              fill="var(--nx-primary)"
              fontSize="11"
              fontWeight="600"
            >
              Auth / PKCE
            </text>
            <rect
              x="225"
              y="110"
              width="110"
              height="44"
              rx="10"
              fill="var(--nx-surface-container-high)"
              stroke="var(--nx-tertiary)"
              strokeOpacity="0.5"
            />
            <text
              x="280"
              y="136"
              textAnchor="middle"
              fill="var(--nx-tertiary)"
              fontSize="11"
              fontWeight="600"
            >
              CRDT Mesh
            </text>
            <rect
              x="385"
              y="66"
              width="58"
              height="48"
              rx="10"
              fill="var(--nx-surface-container-low)"
              stroke="var(--nx-outline-variant)"
            />
            <text
              x="414"
              y="94"
              textAnchor="middle"
              fill="var(--nx-on-surface)"
              fontSize="11"
              fontWeight="600"
            >
              Edge
            </text>
          </svg>
          <span className="text-[11px] text-outline font-mono">
            Previsualización vectorial · {att.name}
          </span>
        </div>
      );
    }

    if (att.type === 'code') {
      const code = getCodeContentForAttachment(att);
      const lines = code.split('\n');
      return (
        <div className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest overflow-hidden">
          <div className="px-3.5 py-2 border-b border-outline-variant/30 bg-surface-container flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-primary font-semibold">
              {getExtension(att.name)} · {lines.length} líneas
            </span>
            <Button
              variant="ghost"
              size="sm"
              icon={copiedCode ? 'check' : 'content_copy'}
              onClick={() => {
                navigator.clipboard?.writeText(code).catch(() => {});
                setCopiedCode(true);
                setTimeout(() => setCopiedCode(false), 1800);
              }}
            >
              {copiedCode ? 'Copiado' : 'Copiar código'}
            </Button>
          </div>
          <div className="max-h-[280px] overflow-auto p-3 font-mono text-xs leading-relaxed">
            {lines.map((line, idx) => (
              <div key={idx} className="flex gap-3">
                <span className="w-7 text-right text-outline/60 select-none shrink-0 tabular-nums">
                  {idx + 1}
                </span>
                <span className="text-on-surface whitespace-pre">{line || ' '}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (att.type === 'figma') {
      return (
        <div className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-primary font-semibold flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                design_services
              </span>
              Mesa de trabajo Figma
            </span>
            <span className="font-mono text-outline text-[11px] tabular-nums">
              12 Frames · Auto-Layout v5
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {['Desktop 1440', 'Tablet 768', 'Mobile 390'].map((frame) => (
              <div
                key={frame}
                className="rounded-lg border border-primary/25 bg-primary-container/20 p-3 flex flex-col gap-2"
              >
                <span className="text-[11px] font-mono text-primary truncate">
                  # {frame}
                </span>
                <div className="h-2 w-3/4 rounded bg-outline-variant/40" />
                <div className="h-8 rounded bg-surface-container border border-outline-variant/30" />
              </div>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center border shrink-0 ${
              getAttachmentMeta(att.type).color
            }`}
          >
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              {getAttachmentMeta(att.type).icon}
            </span>
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-on-surface truncate">
              Documento técnico verificado
            </div>
            <div className="text-xs text-outline">
              Formato {getExtension(att.name)} · Listo para lectura o descarga local
            </div>
          </div>
        </div>
        <div className="space-y-2 pt-2 border-t border-outline-variant/25">
          <div className="h-2.5 w-11/12 rounded bg-surface-container-high" />
          <div className="h-2.5 w-4/5 rounded bg-surface-container" />
          <div className="h-2.5 w-9/12 rounded bg-surface-container" />
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col w-full pb-28">
      {/* Header Context Bar */}
      <div className="px-4 sm:px-space-lg py-4 bg-surface-container-low flex flex-col md:flex-row md:items-center justify-between gap-3.5 shadow-sm border-b border-outline-variant/25">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-primary-container/50 border border-primary/25 text-primary flex items-center justify-center shadow-sm shrink-0">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              folder_open
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="nx-h2 text-on-surface font-semibold tracking-tight">
                Repositorio de Archivos Adjuntos
              </h1>
              <Badge variant="primary">
                <span className="font-mono tabular-nums">
                  {allAttachments.length} archivos
                </span>
              </Badge>
            </div>
            <p className="nx-caption text-outline mt-0.5">
              Recursos sincronizados en vivo desde las tarjetas del Tablero Kanban
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            icon="view_kanban"
            onClick={() => onNavigate('kanban')}
          >
            Ir al Tablero Kanban
          </Button>

          <Button
            variant="primary"
            size="sm"
            icon="upload_file"
            onClick={() => {
              resetUploadModal();
              setShowUploadModal(true);
            }}
          >
            Subir archivo
          </Button>
        </div>
      </div>

      {/* Main Workspace Container */}
      <div className="p-4 sm:p-space-lg max-w-7xl mx-auto w-full space-y-5">
        {/* Control, Filter & Search Bar */}
        <div className="bg-surface-container-low rounded-2xl p-3 sm:p-4 shadow-sm border border-outline-variant/30 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Type Filter Row */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 lg:pb-0">
            {[
              { id: 'all', label: 'Todos' },
              { id: 'pdf', label: 'PDFs' },
              { id: 'image', label: 'Imágenes' },
              { id: 'figma', label: 'Figma' },
              { id: 'code', label: 'Código' },
            ].map((tab) => {
              const isActive = selectedType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedType(tab.id)}
                  className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 border cursor-pointer ${
                    isActive
                      ? 'bg-primary text-on-primary border-primary/40 shadow-sm'
                      : 'bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high border-outline-variant/30'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded ${
                      isActive
                        ? 'bg-on-primary/15 text-on-primary'
                        : 'bg-surface-container-high text-outline'
                    }`}
                  >
                    {typeCounts[tab.id] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search + Sort + Grid/List Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
            <div className="flex-1 sm:w-56 lg:w-60">
              <Input
                aria-label="Buscar archivo o tarea"
                placeholder="Buscar archivo o tarea..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                leftIcon="search"
                rightSlot={
                  searchQuery ? (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="text-outline hover:text-on-surface p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center cursor-pointer"
                      aria-label="Limpiar búsqueda"
                    >
                      <span className="material-symbols-outlined text-[15px]">
                        close
                      </span>
                    </button>
                  ) : undefined
                }
              />
            </div>

            <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0">
              <div className="flex-1 sm:w-40">
                <Select
                  aria-label="Ordenar archivos"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'newest' | 'name' | 'size')
                  }
                  options={[
                    { value: 'newest', label: 'Más recientes' },
                    { value: 'name', label: 'Nombre A-Z' },
                    { value: 'size', label: 'Tamaño' },
                  ]}
                />
              </div>

              <div
                className="flex items-center p-1 rounded-xl bg-surface-container-lowest border border-outline-variant/40 shrink-0"
                role="group"
                aria-label="Cambiar vista de archivos"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`min-h-[40px] sm:min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-surface-container-high text-primary shadow-sm'
                      : 'text-outline hover:text-on-surface'
                  }`}
                  title="Vista en cuadrícula"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    grid_view
                  </span>
                  <span className="hidden sm:inline">Cuadrícula</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`min-h-[40px] sm:min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-surface-container-high text-primary shadow-sm'
                      : 'text-outline hover:text-on-surface'
                  }`}
                  title="Vista en lista"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    view_list
                  </span>
                  <span className="hidden sm:inline">Lista</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Empty State vs Grid / List */}
        {sortedAttachments.length === 0 ? (
          <EmptyState
            illustration={
              selectedType !== 'all' || searchQuery.trim() ? 'search' : 'files'
            }
            title={
              selectedType !== 'all' || searchQuery.trim()
                ? 'Sin archivos que coincidan'
                : 'Repositorio de archivos vacío'
            }
            description={
              selectedType !== 'all' || searchQuery.trim()
                ? 'No hay archivos adjuntos que coincidan con tu búsqueda o filtro actual.'
                : 'Sube especificaciones, mockups o archivos de código y vincúlalos a una tarjeta Kanban.'
            }
            actionLabel={
              selectedType !== 'all' || searchQuery.trim()
                ? 'Limpiar filtros'
                : 'Subir primer archivo'
            }
            actionIcon={
              selectedType !== 'all' || searchQuery.trim()
                ? 'filter_alt_off'
                : 'upload_file'
            }
            onAction={() => {
              if (selectedType !== 'all' || searchQuery.trim()) {
                setSelectedType('all');
                setSearchQuery('');
              } else {
                resetUploadModal();
                setShowUploadModal(true);
              }
            }}
          />
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {sortedAttachments.map((att) => {
              const meta = getAttachmentMeta(att.type);
              const ext = getExtension(att.name);

              return (
                <article
                  key={att.id}
                  className="bg-surface-container-low rounded-2xl p-4 shadow-sm border border-outline-variant/30 hover:border-primary/45 transition-all flex flex-col justify-between gap-4 group"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center border shrink-0 ${meta.color}`}
                    >
                      <span className="material-symbols-outlined text-[22px] leading-none" aria-hidden="true">
                        {meta.icon}
                      </span>
                    </div>

                    <div className="flex flex-col min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => setPreviewAttachment(att)}
                        className="text-left text-sm text-on-surface font-semibold truncate group-hover:text-primary transition-colors cursor-pointer min-h-[28px]"
                        title={att.name}
                      >
                        {att.name}
                      </button>

                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-xs text-outline tabular-nums">
                        <span className={`font-mono text-[11px] font-semibold ${meta.accentText}`}>
                          .{ext}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{att.size}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{att.uploadedAt}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-outline-variant/25 flex flex-col gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate('kanban')}
                      className="w-full min-h-[40px] flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 text-left transition-colors min-w-0 cursor-pointer"
                      title={`Abrir ticket ${att.taskCode} en Kanban`}
                    >
                      <span className="font-mono text-[11px] font-bold text-primary shrink-0">
                        {att.taskCode}
                      </span>
                      <span className="text-xs text-on-surface-variant truncate flex-1">
                        {att.taskTitle}
                      </span>
                      <span className="material-symbols-outlined text-[14px] text-outline shrink-0" aria-hidden="true">
                        arrow_outward
                      </span>
                    </button>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon="visibility"
                        onClick={() => setPreviewAttachment(att)}
                        className="flex-1"
                      >
                        Vista previa
                      </Button>

                      <Button
                        variant="primary"
                        size="sm"
                        icon="download"
                        onClick={() => handleDownloadAttachment(att)}
                        className="flex-1"
                      >
                        Descargar
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-low overflow-hidden shadow-sm">
            <div className="hidden md:grid md:grid-cols-12 gap-3 px-4 py-2.5 bg-surface-container border-b border-outline-variant/25 text-[11px] font-semibold text-outline">
              <div className="col-span-5">Archivo</div>
              <div className="col-span-3">Ticket vinculado</div>
              <div className="col-span-2">Tamaño · Fecha</div>
              <div className="col-span-2 text-right">Acciones</div>
            </div>

            <div className="divide-y divide-outline-variant/20">
              {sortedAttachments.map((att) => {
                const meta = getAttachmentMeta(att.type);
                const ext = getExtension(att.name);

                return (
                  <div
                    key={att.id}
                    className="p-3.5 sm:px-4 sm:py-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-center hover:bg-surface-container/60 transition-colors"
                  >
                    <div className="md:col-span-5 flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 ${meta.color}`}
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          {meta.icon}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => setPreviewAttachment(att)}
                          className="text-left text-sm font-semibold text-on-surface hover:text-primary transition-colors truncate block w-full cursor-pointer"
                          title={att.name}
                        >
                          {att.name}
                        </button>
                        <div className="flex items-center gap-1.5 text-[11px] text-outline md:hidden tabular-nums mt-0.5">
                          <span className={`font-mono ${meta.accentText}`}>.{ext}</span>
                          <span>·</span>
                          <span>{att.size}</span>
                          <span>·</span>
                          <span>{att.uploadedAt}</span>
                        </div>
                      </div>
                    </div>

                    <div className="md:col-span-3 flex items-center min-w-0">
                      <button
                        type="button"
                        onClick={() => onNavigate('kanban')}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 max-w-full min-w-0 transition-colors cursor-pointer"
                      >
                        <span className="font-mono text-[11px] font-bold text-primary shrink-0">
                          {att.taskCode}
                        </span>
                        <span className="text-xs text-on-surface-variant truncate">
                          {att.taskTitle}
                        </span>
                      </button>
                    </div>

                    <div className="hidden md:flex md:col-span-2 flex-col text-xs tabular-nums min-w-0">
                      <span className="text-on-surface font-medium">{att.size}</span>
                      <span className="text-[11px] text-outline truncate">
                        {att.uploadedAt}
                      </span>
                    </div>

                    <div className="md:col-span-2 flex items-center justify-end gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon="visibility"
                        onClick={() => setPreviewAttachment(att)}
                        title="Vista previa"
                      >
                        <span className="md:hidden lg:inline">Vista previa</span>
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        icon="download"
                        onClick={() => handleDownloadAttachment(att)}
                        title="Descargar archivo"
                      >
                        <span className="md:hidden">Descargar</span>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Preview Modal */}
      <Modal
        open={Boolean(previewAttachment)}
        onClose={() => setPreviewAttachment(null)}
        title={previewAttachment?.name || 'Vista previa'}
        subtitle={
          previewAttachment
            ? `${getAttachmentMeta(previewAttachment.type).label} · ${previewAttachment.size} · ${previewAttachment.uploadedAt}`
            : undefined
        }
        icon={
          previewAttachment ? getAttachmentMeta(previewAttachment.type).icon : 'description'
        }
        maxWidthClass="sm:max-w-2xl"
        footer={
          previewAttachment ? (
            <div className="w-full flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5">
              <Button
                variant="secondary"
                icon="view_kanban"
                onClick={() => {
                  setPreviewAttachment(null);
                  onNavigate('kanban');
                }}
              >
                Ver en Kanban ({previewAttachment.taskCode})
              </Button>
              <Button
                variant="primary"
                icon="download"
                onClick={() => handleDownloadAttachment(previewAttachment)}
              >
                Descargar archivo
              </Button>
            </div>
          ) : null
        }
      >
        {previewAttachment && (
          <div className="space-y-5">
            {renderVisualPreview(previewAttachment)}

            <div className="rounded-xl border border-outline-variant/30 bg-surface-container divide-y divide-outline-variant/20 text-xs">
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <span className="text-outline">Ticket asociado</span>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewAttachment(null);
                    onNavigate('kanban');
                  }}
                  className="flex items-center gap-1.5 text-primary hover:underline font-medium min-w-0 cursor-pointer"
                >
                  <span className="font-mono font-bold shrink-0">
                    {previewAttachment.taskCode}
                  </span>
                  <span className="text-on-surface truncate max-w-[200px] sm:max-w-xs">
                    {previewAttachment.taskTitle}
                  </span>
                  <span className="material-symbols-outlined text-[14px] shrink-0" aria-hidden="true">
                    arrow_outward
                  </span>
                </button>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <span className="text-outline">Responsable del ticket</span>
                <div className="flex items-center gap-2">
                  <Avatar
                    name={previewAttachment.assigneeName}
                    letter={previewAttachment.assigneeLetter}
                    color={previewAttachment.assigneeColor}
                    size="xs"
                  />
                  <span className="text-on-surface font-medium">
                    {previewAttachment.assigneeName}
                  </span>
                </div>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 tabular-nums">
                <span className="text-outline">Extensión y tamaño</span>
                <span className="text-on-surface font-mono">
                  .{getExtension(previewAttachment.name)} · {previewAttachment.size}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Upload File Modal */}
      <Modal
        open={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        title="Subir archivo al repositorio"
        subtitle="Vincúlalo directamente con un ticket del Sprint"
        icon="upload_file"
        maxWidthClass="sm:max-w-lg"
      >
        <form onSubmit={handleSubmitUpload} className="space-y-4">
          <div>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={handleFilePicked}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full p-5 rounded-xl border border-dashed border-outline-variant/60 hover:border-primary bg-surface-container/60 hover:bg-primary-container/20 flex flex-col items-center justify-center gap-2 text-center transition-colors cursor-pointer min-h-[120px]"
            >
              <span className="material-symbols-outlined text-[28px] text-primary" aria-hidden="true">
                cloud_upload
              </span>
              <span className="text-xs font-semibold text-on-surface">
                {uploadName
                  ? `Seleccionado: ${uploadName}`
                  : 'Seleccionar archivo desde tu equipo'}
              </span>
              <span className="text-[11px] text-outline">
                Soporta PDF, PNG/JPG/SVG, Figma, JSON, YAML, TS o CSS
              </span>
            </button>
          </div>

          <Input
            id="upload-filename"
            label="Nombre del archivo"
            required
            value={uploadName}
            onChange={(e) => {
              const val = e.target.value;
              setUploadName(val);
              if (val.includes('.')) {
                setUploadType(inferTypeFromFilename(val));
              }
              setUploadError(null);
            }}
            placeholder="ej. arquitectura-sync-v3.pdf"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              id="upload-type"
              label="Tipo de recurso"
              value={uploadType}
              onChange={(e) =>
                setUploadType(e.target.value as TaskAttachment['type'])
              }
              options={[
                { value: 'pdf', label: 'PDF' },
                { value: 'image', label: 'Imagen' },
                { value: 'figma', label: 'Figma' },
                { value: 'code', label: 'Código / JSON / YAML' },
                { value: 'doc', label: 'Documento' },
                { value: 'archive', label: 'Comprimido (ZIP)' },
              ]}
            />

            <Input
              id="upload-size"
              label="Tamaño estimado"
              value={uploadSize}
              onChange={(e) => setUploadSize(e.target.value)}
              placeholder="ej. 1.2 MB"
            />
          </div>

          <Select
            id="upload-task"
            label="Tarea NEX asociada"
            value={uploadTaskId}
            onChange={(e) => setUploadTaskId(e.target.value)}
            options={tasks.map((t) => ({
              value: t.id,
              label: `${t.code} — ${t.title}`,
            }))}
          />

          {uploadError && (
            <p className="text-xs text-danger flex items-center gap-1.5 font-medium">
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                error
              </span>
              <span>{uploadError}</span>
            </p>
          )}

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5">
            <Button
              variant="secondary"
              onClick={() => setShowUploadModal(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" icon="add_circle">
              Añadir al repositorio
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
