import React from 'react';
import { CalendarSyncState } from '../../types';

export type GoogleSyncMode = 'bidirectional' | 'import_only' | 'publish_sprint';

export interface GoogleSyncConfig {
  connected: boolean;
  accountEmail: string;
  selectedCalendarId: string;
  syncMode: GoogleSyncMode;
  autoMeetLinks: boolean;
  lastSyncAt: string;
  lastSyncSummary: string;
}

interface GoogleCalendarSyncModalProps {
  isOpen: boolean;
  config: GoogleSyncConfig;
  isSyncing: boolean;
  pendingCount: number;
  syncedCount: number;
  onChangeConfig: (patch: Partial<GoogleSyncConfig>) => void;
  onSyncNow: () => void;
  onClose: () => void;
}

const CALENDAR_OPTIONS = [
  { id: 'primary', label: 'Calendario Principal (workspace@nexusboard.io)' },
  { id: 'sprint-42@nexusboard.io', label: 'Sprint 42 & Ceremonias Ágiles' },
  { id: 'team@nexusboard.io', label: 'Ingeniería & Sesiones Cowork' },
];

export const GoogleCalendarSyncModal: React.FC<
  GoogleCalendarSyncModalProps
> = ({
  isOpen,
  config,
  isSyncing,
  pendingCount,
  syncedCount,
  onChangeConfig,
  onSyncNow,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-surface-container-lowest/75 backdrop-blur-sm"
      />

      <aside
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-md h-full bg-surface-container-low border-l border-outline-variant/25 shadow-2xl flex flex-col overflow-hidden animate-fade-in"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-outline-variant/15 flex items-center justify-between bg-surface-container/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-surface-container-highest flex items-center justify-center border border-outline-variant/20">
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  d="M22.5 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  fill="#EA4335"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-bold text-on-surface">
                Configuración Google Calendar
              </h3>
              <p className="text-[11px] text-outline">
                Conector API v3 · Modo prueba interactivo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-outline hover:text-on-surface hover:bg-surface-container-high flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs custom-scrollbar">
          {/* 1. Estado de Conexión de Cuenta */}
          <div className="p-4 rounded-xl bg-surface-container/70 border border-outline-variant/20 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-outline uppercase tracking-wider">
                Estado de Cuenta
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1.5 ${
                  config.connected
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                    : 'bg-slate-500/15 text-slate-300 border border-slate-400/30'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    config.connected ? 'bg-emerald-400' : 'bg-slate-400'
                  }`}
                />
                {config.connected ? 'Conectado' : 'Desconectado'}
              </span>
            </div>

            {config.connected ? (
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface-container-lowest border border-outline-variant/15">
                <div className="min-w-0">
                  <p className="font-semibold text-on-surface truncate">
                    {config.accountEmail}
                  </p>
                  <p className="text-[11px] text-outline mt-0.5">
                    OAuth Sandbox · Scopes: calendar.events
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onChangeConfig({ connected: false })}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  Desconectar
                </button>
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-surface-container-lowest border border-dashed border-outline-variant/30 space-y-2.5">
                <p className="text-[11px] text-on-surface-variant leading-relaxed">
                  Conecta la cuenta simulada para probar la sincronización de
                  eventos y ceremonias con Google Calendar API.
                </p>
                <button
                  type="button"
                  onClick={() => onChangeConfig({ connected: true })}
                  className="w-full py-2 rounded-lg bg-primary text-on-primary font-semibold hover:opacity-95 transition-opacity"
                >
                  Conectar cuenta de prueba (workspace@nexusboard.io)
                </button>
              </div>
            )}
          </div>

          {/* 2. Calendario Seleccionado */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-outline">
              Calendario Destino / Origen
            </label>
            <select
              disabled={!config.connected}
              value={config.selectedCalendarId}
              onChange={(e) =>
                onChangeConfig({ selectedCalendarId: e.target.value })
              }
              className="w-full bg-surface-container-lowest text-on-surface px-3 py-2.5 rounded-xl border border-outline-variant/25 focus:border-primary outline-none disabled:opacity-45"
            >
              {CALENDAR_OPTIONS.map((cal) => (
                <option key={cal.id} value={cal.id}>
                  {cal.label}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Modo de Sincronización */}
          <div className="space-y-2">
            <label className="text-[11px] font-semibold text-outline">
              Modo de Sincronización
            </label>
            <div className="space-y-2">
              {(
                [
                  {
                    id: 'bidirectional',
                    title: 'Bidireccional (Recomendado)',
                    desc: 'Importa cambios externos y publica eventos de NexusBoard.',
                  },
                  {
                    id: 'import_only',
                    title: 'Importar desde Google Calendar',
                    desc: 'Solo lectura de bloques externos para evitar conflictos.',
                  },
                  {
                    id: 'publish_sprint',
                    title: 'Publicar ceremonias y bloques de Sprint',
                    desc: 'Envía Planning, Daily, Review y Retro hacia Google.',
                  },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  disabled={!config.connected}
                  onClick={() => onChangeConfig({ syncMode: mode.id })}
                  className={`w-full text-left p-3 rounded-xl border transition-all disabled:opacity-45 ${
                    config.syncMode === mode.id
                      ? 'bg-primary-container/25 border-primary text-on-surface'
                      : 'bg-surface-container/50 border-outline-variant/15 text-on-surface-variant hover:border-outline-variant/40'
                  }`}
                >
                  <div className="font-semibold text-xs">{mode.title}</div>
                  <div className="text-[11px] text-outline mt-0.5">
                    {mode.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 4. Auto-Meet */}
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-surface-container/60 border border-outline-variant/15">
            <div>
              <div className="font-semibold text-on-surface">
                Enlaces automáticos de Google Meet
              </div>
              <div className="text-[11px] text-outline">
                Generar URL conferenceLink al crear ceremonias
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onChangeConfig({ autoMeetLinks: !config.autoMeetLinks })
              }
              className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                config.autoMeetLinks ? 'bg-tertiary' : 'bg-surface-container-highest'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  config.autoMeetLinks ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* 5. Estado de Sincronización & Último Log */}
          <div className="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/20 space-y-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-outline">Eventos sincronizados</span>
              <span className="font-mono font-bold text-emerald-300 tabular-nums">
                {syncedCount} synced · {pendingCount} pendientes/locales
              </span>
            </div>
            <div className="text-[11px] text-on-surface-variant border-t border-outline-variant/10 pt-2 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-outline">Último sync:</span>
                <span className="font-mono text-on-surface">
                  {config.lastSyncAt}
                </span>
              </div>
              <p className="text-[11px] text-outline font-mono leading-relaxed">
                {config.lastSyncSummary}
              </p>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-outline-variant/15 bg-surface-container/50 flex items-center gap-2">
          <button
            type="button"
            disabled={!config.connected || isSyncing}
            onClick={onSyncNow}
            className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-500 to-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-45 hover:opacity-95 transition-all shadow-lg"
          >
            <span
              className={`material-symbols-outlined text-[16px] ${
                isSyncing ? 'animate-spin' : ''
              }`}
            >
              sync
            </span>
            <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar ahora'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface font-semibold text-xs hover:bg-surface-container-highest"
          >
            Listo
          </button>
        </div>
      </aside>
    </div>
  );
};
