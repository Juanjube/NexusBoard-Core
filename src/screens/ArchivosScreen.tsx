import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScreenId, KanbanTask, TaskAttachment } from '../types';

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
    "dateTime": "2024-10-24T11:00:00-05:00",
    "timeZone": "America/Bogota"
  },
  "end": {
    "dateTime": "2024-10-24T12:00:00-05:00",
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
  const [selectedType, setSelectedType] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'size'>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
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

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewAttachment(null);
        setShowUploadModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!uploadTaskId && tasks.length > 0) {
      setUploadTaskId(tasks[0].id);
    }
  }, [tasks, uploadTaskId]);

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

  // Filter attachments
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

  // Sort attachments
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

  const getAttachmentMeta = (type: TaskAttachment['type']) => {
    switch (type) {
      case 'pdf':
        return {
          icon: 'picture_as_pdf',
          label: 'PDF',
          color: 'text-rose-400 bg-rose-500/15 border-rose-500/30',
          accentText: 'text-rose-300',
        };
      case 'image':
        return {
          icon: 'image',
          label: 'Imagen',
          color: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
          accentText: 'text-emerald-300',
        };
      case 'figma':
        return {
          icon: 'design_services',
          label: 'Figma',
          color: 'text-purple-400 bg-purple-500/15 border-purple-500/30',
          accentText: 'text-purple-300',
        };
      case 'code':
        return {
          icon: 'code',
          label: 'Código',
          color: 'text-indigo-400 bg-indigo-500/15 border-indigo-500/30',
          accentText: 'text-indigo-300',
        };
      case 'archive':
        return {
          icon: 'folder_zip',
          label: 'Archivo',
          color: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
          accentText: 'text-amber-300',
        };
      case 'doc':
      default:
        return {
          icon: 'description',
          label: 'Documento',
          color: 'text-sky-400 bg-sky-500/15 border-sky-500/30',
          accentText: 'text-sky-300',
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
    showToast(`Descargando "${att.name}"...`);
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
    if (!uploadTaskId) {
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

    onAddAttachment?.(uploadTaskId, newAtt);
    const linkedTask = tasks.find((t) => t.id === uploadTaskId);
    setShowUploadModal(false);
    resetUploadModal();
    showToast(
      `Archivo "${cleanName}" añadido a ${linkedTask?.code || 'la tarea'}`
    );
  };

  const renderVisualPreview = (att: EnrichedAttachment) => {
    if (att.type === 'image') {
      if (att.url) {
        return (
          <div className="rounded-xl overflow-hidden border border-white/10 bg-[#070b15] flex items-center justify-center max-h-[340px]">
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
          <div className="rounded-xl border border-white/10 bg-[#070b15] p-5 space-y-4">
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
                  className="rounded-lg border border-white/10 overflow-hidden bg-surface-container-low"
                >
                  <div className="h-14" style={{ backgroundColor: sw.hex }} />
                  <div className="p-2">
                    <div className="text-[11px] font-semibold text-on-surface truncate">
                      {sw.name}
                    </div>
                    <div className="text-[10px] font-mono text-outline">
                      {sw.hex}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      }

      // Clean vector architecture / topology preview for workspace diagrams
      return (
        <div className="rounded-xl border border-white/10 bg-[#070b15] p-5 flex flex-col items-center justify-center gap-3">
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
                <circle cx="2" cy="2" r="1" fill="rgba(148,163,184,0.22)" />
              </pattern>
            </defs>
            <rect width="460" height="180" rx="12" fill="url(#preview-grid)" />
            <path
              d="M 120 90 C 175 90, 175 48, 225 48"
              stroke="#8083ff"
              strokeWidth="2"
              fill="none"
              strokeDasharray="5 4"
            />
            <path
              d="M 120 90 C 175 90, 175 132, 225 132"
              stroke="#4edea3"
              strokeWidth="2"
              fill="none"
            />
            <path
              d="M 335 48 C 365 48, 365 90, 385 90"
              stroke="#8083ff"
              strokeWidth="2"
              fill="none"
            />
            <path
              d="M 335 132 C 365 132, 365 90, 385 90"
              stroke="#4edea3"
              strokeWidth="2"
              fill="none"
            />
            <rect
              x="24"
              y="66"
              width="96"
              height="48"
              rx="10"
              fill="#171f33"
              stroke="rgba(128,131,255,0.55)"
            />
            <text
              x="72"
              y="94"
              textAnchor="middle"
              fill="#dae2fd"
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
              fill="#171f33"
              stroke="rgba(128,131,255,0.4)"
            />
            <text
              x="280"
              y="52"
              textAnchor="middle"
              fill="#c0c1ff"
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
              fill="#171f33"
              stroke="rgba(78,222,163,0.45)"
            />
            <text
              x="280"
              y="136"
              textAnchor="middle"
              fill="#4edea3"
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
              fill="#131b2e"
              stroke="rgba(255,255,255,0.2)"
            />
            <text
              x="414"
              y="94"
              textAnchor="middle"
              fill="#dae2fd"
              fontSize="10"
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
        <div className="rounded-xl border border-white/10 bg-[#060b16] overflow-hidden">
          <div className="px-3.5 py-2 border-b border-white/10 bg-white/[0.03] flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-indigo-300 font-semibold">
              {getExtension(att.name)} · {lines.length} líneas
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(code).catch(() => {});
                setCopiedCode(true);
                setTimeout(() => setCopiedCode(false), 1800);
              }}
              className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-on-surface flex items-center gap-1 transition-colors"
            >
              <span className="material-symbols-outlined text-[14px] text-tertiary">
                {copiedCode ? 'check' : 'content_copy'}
              </span>
              <span>{copiedCode ? 'Copiado' : 'Copiar código'}</span>
            </button>
          </div>
          <div className="max-h-[280px] overflow-auto p-3 font-mono text-xs leading-relaxed">
            {lines.map((line, idx) => (
              <div key={idx} className="flex gap-3">
                <span className="w-7 text-right text-outline/50 select-none shrink-0 tabular-nums">
                  {idx + 1}
                </span>
                <span className="text-slate-200 whitespace-pre">{line || ' '}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (att.type === 'figma') {
      return (
        <div className="rounded-xl border border-white/10 bg-[#080d1a] p-5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-purple-300 font-semibold flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">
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
                className="rounded-lg border border-purple-400/20 bg-purple-500/[0.06] p-3 flex flex-col gap-2"
              >
                <span className="text-[10px] font-mono text-purple-300 truncate">
                  # {frame}
                </span>
                <div className="h-2 w-3/4 rounded bg-white/15" />
                <div className="h-8 rounded bg-white/[0.07] border border-white/10" />
              </div>
            ))}
          </div>
        </div>
      );
    }

    // PDF / Doc / Archive technical sheet
    return (
      <div className="rounded-xl border border-white/10 bg-[#080d1a] p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center border shrink-0 ${
              getAttachmentMeta(att.type).color
            }`}
          >
            <span className="material-symbols-outlined text-[24px]">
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
        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="h-2.5 w-11/12 rounded bg-white/10" />
          <div className="h-2.5 w-4/5 rounded bg-white/[0.07]" />
          <div className="h-2.5 w-9/12 rounded bg-white/[0.07]" />
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col w-full pb-28">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-20 right-4 sm:right-8 z-50 px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface shadow-2xl flex items-center gap-2 border border-primary/40 animate-fade-in font-label-md text-label-md max-w-[calc(100vw-2rem)]">
          <span className="material-symbols-outlined text-[18px] text-tertiary shrink-0">
            check_circle
          </span>
          <span className="truncate">{toastMsg}</span>
        </div>
      )}

      {/* Header Context Bar */}
      <div className="px-4 sm:px-space-lg py-4 bg-surface-container-low flex flex-col md:flex-row md:items-center justify-between gap-3.5 shadow-sm border-b border-white/10">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-primary-container/25 border border-primary/25 text-primary flex items-center justify-center shadow-sm shrink-0">
            <span className="material-symbols-outlined text-[22px]">
              folder_open
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-headline-md text-title-lg sm:text-headline-md text-on-surface font-semibold tracking-tight">
                Repositorio de Archivos Adjuntos
              </h1>
              <span className="text-xs font-mono tabular-nums text-primary bg-primary/10 border border-primary/25 px-2 py-0.5 rounded-md whitespace-nowrap shrink-0">
                {allAttachments.length} archivos
              </span>
            </div>
            <p className="text-xs text-outline mt-0.5">
              Recursos sincronizados en vivo desde las tarjetas del Tablero Kanban
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('kanban')}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface text-xs font-semibold flex items-center gap-1.5 border border-white/10 transition-colors whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[16px]">
              view_kanban
            </span>
            <span>Ir al Tablero Kanban</span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetUploadModal();
              setShowUploadModal(true);
            }}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-primary-container hover:bg-primary text-on-primary-container hover:text-on-primary text-xs font-semibold flex items-center gap-1.5 shadow-[0_0_16px_rgba(128,131,255,0.3)] transition-all whitespace-nowrap shrink-0 active:scale-[0.98]"
          >
            <span className="material-symbols-outlined text-[17px]">
              upload_file
            </span>
            <span>Subir archivo</span>
          </button>
        </div>
      </div>

      {/* Main Workspace Container */}
      <div className="p-4 sm:p-space-lg max-w-7xl mx-auto w-full space-y-5">
        {/* Control, Filter & Search Bar */}
        <div className="bg-surface-container-low/95 rounded-2xl p-3 sm:p-4 shadow-md border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Type Filter Row (horizontally scrollable on narrow screens) */}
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
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 border ${
                    isActive
                      ? 'bg-primary-container text-on-primary-container border-primary/40 shadow-sm'
                      : 'bg-white/[0.03] text-outline hover:text-on-surface hover:bg-white/[0.07] border-white/10'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[10px] tabular-nums px-1.5 py-0.2 rounded ${
                      isActive
                        ? 'bg-black/20 text-on-primary-container'
                        : 'bg-white/[0.06] text-outline'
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
            <div className="relative flex items-center flex-1 sm:w-56 lg:w-60">
              <span className="material-symbols-outlined absolute left-3 text-outline text-[17px] pointer-events-none">
                search
              </span>
              <input
                type="text"
                placeholder="Buscar archivo o tarea..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-h-[40px] bg-[#070c19] text-on-surface placeholder:text-outline text-xs pl-9 pr-8 py-2 rounded-xl outline-none border border-white/10 focus:border-primary/60 focus:ring-2 focus:ring-primary/20 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 text-outline hover:text-on-surface p-1"
                  aria-label="Limpiar búsqueda"
                >
                  <span className="material-symbols-outlined text-[15px]">
                    close
                  </span>
                </button>
              )}
            </div>

            <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0">
              {/* Sort Selector */}
              <div className="relative flex-1 sm:flex-none">
                <select
                  aria-label="Ordenar archivos"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'newest' | 'name' | 'size')
                  }
                  className="w-full sm:w-auto min-h-[40px] appearance-none bg-[#070c19] hover:bg-[#0d152a] text-on-surface text-xs font-medium pl-3 pr-8 py-2 rounded-xl border border-white/10 outline-none focus:border-primary/60 cursor-pointer"
                >
                  <option value="newest">Más recientes</option>
                  <option value="name">Nombre A-Z</option>
                  <option value="size">Tamaño</option>
                </select>
                <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-outline text-[16px] pointer-events-none">
                  expand_more
                </span>
              </div>

              {/* View Mode Switcher: Cuadrícula / Lista */}
              <div
                className="flex items-center p-1 rounded-xl bg-[#070c19] border border-white/10 shrink-0"
                role="group"
                aria-label="Cambiar vista de archivos"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    viewMode === 'grid'
                      ? 'bg-surface-container-high text-primary shadow-sm'
                      : 'text-outline hover:text-on-surface'
                  }`}
                  title="Vista en cuadrícula"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    grid_view
                  </span>
                  <span className="hidden sm:inline">Cuadrícula</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    viewMode === 'list'
                      ? 'bg-surface-container-high text-primary shadow-sm'
                      : 'text-outline hover:text-on-surface'
                  }`}
                  title="Vista en lista"
                >
                  <span className="material-symbols-outlined text-[16px]">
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
          <div className="p-10 sm:p-16 text-center rounded-2xl border border-dashed border-white/15 bg-surface-container-low space-y-3">
            <span className="material-symbols-outlined text-outline text-[44px]">
              folder_off
            </span>
            <h3 className="font-headline-md text-title-md text-on-surface font-semibold">
              No se encontraron archivos
            </h3>
            <p className="text-xs text-outline max-w-md mx-auto">
              No hay archivos adjuntos que coincidan con los filtros actuales. Puedes subir un archivo nuevo o limpiar la búsqueda.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
              {(selectedType !== 'all' || searchQuery.trim()) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedType('all');
                    setSearchQuery('');
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-on-surface text-xs font-semibold border border-white/10"
                >
                  Limpiar filtros
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  resetUploadModal();
                  setShowUploadModal(true);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-primary-container hover:bg-primary text-on-primary-container hover:text-on-primary text-xs font-semibold"
              >
                + Subir archivo
              </button>
            </div>
          </div>
        ) : viewMode === 'grid' ? (
          /* ================= GRID VIEW ================= */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {sortedAttachments.map((att) => {
              const meta = getAttachmentMeta(att.type);
              const ext = getExtension(att.name);

              return (
                <article
                  key={att.id}
                  className="bg-surface-container-low rounded-2xl p-4 shadow-md border border-white/10 hover:border-primary/45 transition-all flex flex-col justify-between gap-4 group"
                >
                  {/* Top Info: Icon + Name + Metadata */}
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center border shrink-0 ${meta.color}`}
                    >
                      <span className="material-symbols-outlined text-[22px] leading-none">
                        {meta.icon}
                      </span>
                    </div>

                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => setPreviewAttachment(att)}
                          className="text-left font-title-md text-sm text-on-surface font-semibold truncate group-hover:text-primary transition-colors cursor-pointer"
                          title={att.name}
                        >
                          {att.name}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-outline tabular-nums">
                        <span className={`font-mono text-[10px] font-semibold ${meta.accentText}`}>
                          .{ext}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{att.size}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{att.uploadedAt}</span>
                      </div>
                    </div>
                  </div>

                  {/* Linked Task Badge + Actions */}
                  <div className="pt-3 border-t border-white/[0.08] flex flex-col gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate('kanban')}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.07] text-left transition-colors min-w-0"
                      title={`Abrir ticket ${att.taskCode} en Kanban`}
                    >
                      <span className="font-mono text-[11px] font-bold text-primary shrink-0">
                        {att.taskCode}
                      </span>
                      <span className="text-xs text-on-surface-variant truncate flex-1">
                        {att.taskTitle}
                      </span>
                      <span className="material-symbols-outlined text-[14px] text-outline shrink-0">
                        arrow_outward
                      </span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewAttachment(att)}
                        className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] text-on-surface text-xs font-semibold flex items-center justify-center gap-1.5 border border-white/10 transition-colors whitespace-nowrap shrink-0"
                      >
                        <span className="material-symbols-outlined text-[15px] text-primary">
                          visibility
                        </span>
                        <span>Vista previa</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadAttachment(att)}
                        className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-primary-container/15 hover:bg-primary-container text-primary hover:text-on-primary-container text-xs font-semibold flex items-center justify-center gap-1.5 border border-primary/25 transition-colors whitespace-nowrap shrink-0"
                      >
                        <span className="material-symbols-outlined text-[15px]">
                          download
                        </span>
                        <span>Descargar</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          /* ================= LIST VIEW ================= */
          <div className="rounded-2xl border border-white/10 bg-surface-container-low overflow-hidden shadow-md">
            <div className="hidden md:grid md:grid-cols-12 gap-3 px-4 py-2.5 bg-white/[0.025] border-b border-white/10 text-[11px] font-semibold text-outline">
              <div className="col-span-5">Archivo</div>
              <div className="col-span-3">Ticket vinculado</div>
              <div className="col-span-2">Tamaño · Fecha</div>
              <div className="col-span-2 text-right">Acciones</div>
            </div>

            <div className="divide-y divide-white/[0.07]">
              {sortedAttachments.map((att) => {
                const meta = getAttachmentMeta(att.type);
                const ext = getExtension(att.name);

                return (
                  <div
                    key={att.id}
                    className="p-3.5 sm:px-4 sm:py-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-center hover:bg-white/[0.025] transition-colors"
                  >
                    {/* File */}
                    <div className="md:col-span-5 flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 ${meta.color}`}
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {meta.icon}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => setPreviewAttachment(att)}
                          className="text-left text-sm font-semibold text-on-surface hover:text-primary transition-colors truncate block w-full"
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

                    {/* Linked Ticket */}
                    <div className="md:col-span-3 flex items-center min-w-0">
                      <button
                        type="button"
                        onClick={() => onNavigate('kanban')}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.07] max-w-full min-w-0 transition-colors"
                      >
                        <span className="font-mono text-[11px] font-bold text-primary shrink-0">
                          {att.taskCode}
                        </span>
                        <span className="text-xs text-on-surface-variant truncate">
                          {att.taskTitle}
                        </span>
                      </button>
                    </div>

                    {/* Metadata (desktop) */}
                    <div className="hidden md:flex md:col-span-2 flex-col text-xs tabular-nums min-w-0">
                      <span className="text-on-surface font-medium">{att.size}</span>
                      <span className="text-[11px] text-outline truncate">
                        {att.uploadedAt}
                      </span>
                    </div>

                    {/* Actions */}
                    <div className="md:col-span-2 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewAttachment(att)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-on-surface text-xs font-medium flex items-center gap-1 border border-white/10 transition-colors whitespace-nowrap shrink-0"
                        title="Vista previa"
                      >
                        <span className="material-symbols-outlined text-[15px] text-primary">
                          visibility
                        </span>
                        <span className="md:hidden lg:inline">Vista previa</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadAttachment(att)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-primary-container/15 hover:bg-primary-container text-primary hover:text-on-primary-container text-xs font-medium flex items-center gap-1 border border-primary/25 transition-colors whitespace-nowrap shrink-0"
                        title="Descargar archivo"
                      >
                        <span className="material-symbols-outlined text-[15px]">
                          download
                        </span>
                        <span className="md:hidden">Descargar</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ================= PREVIEW MODAL ================= */}
      {previewAttachment && (
        <div
          className="fixed inset-0 z-50 bg-[#050914]/80 backdrop-blur-md flex items-center justify-center py-4 animate-fade-in"
          onClick={() => setPreviewAttachment(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="preview-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl mx-4 max-h-[90vh] flex flex-col bg-[#0f1628]/95 backdrop-blur-2xl rounded-2xl border border-white/10 shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 sm:px-6 py-4 border-b border-white/10 bg-white/[0.02] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${
                    getAttachmentMeta(previewAttachment.type).color
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {getAttachmentMeta(previewAttachment.type).icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <h2
                    id="preview-modal-title"
                    className="text-sm sm:text-base font-semibold text-on-surface truncate"
                  >
                    {previewAttachment.name}
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-outline tabular-nums mt-0.5">
                    <span>{getAttachmentMeta(previewAttachment.type).label}</span>
                    <span>·</span>
                    <span>{previewAttachment.size}</span>
                    <span>·</span>
                    <span>{previewAttachment.uploadedAt}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPreviewAttachment(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl text-outline hover:text-on-surface hover:bg-white/[0.06] flex items-center justify-center transition-colors shrink-0"
                aria-label="Cerrar vista previa"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
              {/* Visual Preview Area */}
              {renderVisualPreview(previewAttachment)}

              {/* Full Metadata Grid */}
              <div className="rounded-xl border border-white/10 bg-white/[0.02] divide-y divide-white/[0.07] text-xs">
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-outline">Ticket asociado</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewAttachment(null);
                      onNavigate('kanban');
                    }}
                    className="flex items-center gap-1.5 text-primary hover:underline font-medium min-w-0"
                  >
                    <span className="font-mono font-bold shrink-0">
                      {previewAttachment.taskCode}
                    </span>
                    <span className="text-on-surface truncate max-w-[200px] sm:max-w-xs">
                      {previewAttachment.taskTitle}
                    </span>
                    <span className="material-symbols-outlined text-[14px] shrink-0">
                      arrow_outward
                    </span>
                  </button>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-outline">Responsable del ticket</span>
                  <div className="flex items-center gap-2">
                    <span
                      className="w-5 h-5 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: previewAttachment.assigneeColor,
                      }}
                    >
                      {previewAttachment.assigneeLetter}
                    </span>
                    <span className="text-on-surface font-medium">
                      {previewAttachment.assigneeName}
                    </span>
                  </div>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3 tabular-nums">
                  <span className="text-outline">Extensión y tamaño</span>
                  <span className="text-on-surface font-mono">
                    .{getExtension(previewAttachment.name)} ·{' '}
                    {previewAttachment.size}
                  </span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-4 sm:px-6 py-3.5 border-t border-white/10 bg-white/[0.025] flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setPreviewAttachment(null);
                  onNavigate('kanban');
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-on-surface text-xs font-medium border border-white/10 flex items-center justify-center gap-1.5 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">
                  view_kanban
                </span>
                <span>Ver en Kanban ({previewAttachment.taskCode})</span>
              </button>

              <button
                type="button"
                onClick={() => handleDownloadAttachment(previewAttachment)}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-primary-container hover:bg-primary text-on-primary-container hover:text-on-primary text-xs font-semibold flex items-center justify-center gap-1.5 shadow-lg transition-all"
              >
                <span className="material-symbols-outlined text-[17px]">
                  download
                </span>
                <span>Descargar archivo</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= UPLOAD FILE MODAL ================= */}
      {showUploadModal && (
        <div
          className="fixed inset-0 z-50 bg-[#050914]/80 backdrop-blur-md flex items-center justify-center py-4 animate-fade-in"
          onClick={() => setShowUploadModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="upload-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg mx-4 max-h-[90vh] flex flex-col bg-[#0f1628]/95 backdrop-blur-2xl rounded-2xl border border-white/10 shadow-2xl overflow-hidden"
          >
            <div className="px-4 sm:px-6 py-4 border-b border-white/10 bg-white/[0.02] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary-container/25 border border-primary/30 text-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">
                    upload_file
                  </span>
                </div>
                <div>
                  <h2
                    id="upload-modal-title"
                    className="text-base font-semibold text-on-surface"
                  >
                    Subir archivo al repositorio
                  </h2>
                  <p className="text-xs text-outline">
                    Vincúlalo directamente con un ticket del Sprint
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl text-outline hover:text-on-surface hover:bg-white/[0.06] flex items-center justify-center"
                aria-label="Cerrar modal de subida"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            <form
              onSubmit={handleSubmitUpload}
              className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4"
            >
              {/* Native File Picker */}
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
                  className="w-full p-5 rounded-xl border border-dashed border-white/20 hover:border-primary/60 bg-white/[0.02] hover:bg-primary/5 flex flex-col items-center justify-center gap-2 text-center transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[28px] text-primary">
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

              {/* File Name */}
              <div className="space-y-1.5">
                <label
                  htmlFor="upload-filename"
                  className="text-xs font-semibold text-on-surface-variant block"
                >
                  Nombre del archivo
                </label>
                <input
                  id="upload-filename"
                  type="text"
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
                  className="w-full min-h-[40px] bg-[#070c19] text-on-surface placeholder:text-outline/60 px-3 py-2 rounded-xl border border-white/10 focus:border-primary/60 outline-none text-sm"
                />
              </div>

              {/* Type & Size */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="upload-type"
                    className="text-xs font-semibold text-on-surface-variant block"
                  >
                    Tipo de recurso
                  </label>
                  <select
                    id="upload-type"
                    value={uploadType}
                    onChange={(e) =>
                      setUploadType(e.target.value as TaskAttachment['type'])
                    }
                    className="w-full min-h-[40px] bg-[#070c19] text-on-surface px-3 py-2 rounded-xl border border-white/10 focus:border-primary/60 outline-none text-xs font-medium"
                  >
                    <option value="pdf">PDF</option>
                    <option value="image">Imagen</option>
                    <option value="figma">Figma</option>
                    <option value="code">Código / JSON / YAML</option>
                    <option value="doc">Documento</option>
                    <option value="archive">Comprimido (ZIP)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="upload-size"
                    className="text-xs font-semibold text-on-surface-variant block"
                  >
                    Tamaño estimado
                  </label>
                  <input
                    id="upload-size"
                    type="text"
                    value={uploadSize}
                    onChange={(e) => setUploadSize(e.target.value)}
                    placeholder="ej. 1.2 MB"
                    className="w-full min-h-[40px] bg-[#070c19] text-on-surface px-3 py-2 rounded-xl border border-white/10 focus:border-primary/60 outline-none text-xs font-mono"
                  />
                </div>
              </div>

              {/* Associated Kanban Task */}
              <div className="space-y-1.5">
                <label
                  htmlFor="upload-task"
                  className="text-xs font-semibold text-on-surface-variant block"
                >
                  Tarea NEX asociada
                </label>
                <select
                  id="upload-task"
                  value={uploadTaskId}
                  onChange={(e) => setUploadTaskId(e.target.value)}
                  className="w-full min-h-[40px] bg-[#070c19] text-on-surface px-3 py-2 rounded-xl border border-white/10 focus:border-primary/60 outline-none text-xs font-medium"
                >
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code} — {t.title}
                    </option>
                  ))}
                </select>
              </div>

              {uploadError && (
                <p className="text-xs text-error flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px]">
                    error
                  </span>
                  <span>{uploadError}</span>
                </p>
              )}

              <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-on-surface text-xs font-medium border border-white/10"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-primary-container hover:bg-primary text-on-primary-container hover:text-on-primary text-xs font-semibold flex items-center justify-center gap-1.5 shadow-lg"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    add_circle
                  </span>
                  <span>Añadir al repositorio</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
