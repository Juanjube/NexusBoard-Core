import React from 'react';
import { Badge, Button, Modal } from '../ui';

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
  onChangeConfig: (patch: Partial<GoogleSyncConfig>) => void;
  onSyncNow: () => void;
  onClose: () => void;
}

export const GoogleCalendarSyncModal: React.FC<GoogleCalendarSyncModalProps> = ({
  isOpen,
  onClose,
}) => {
  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Integración Google Calendar"
      subtitle="Sincronización bidireccional OAuth 2.0"
      icon="calendar_month"
      maxWidthClass="sm:max-w-md"
      footer={
        <Button variant="primary" onClick={onClose}>
          Entendido
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/30 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-on-surface">Estado del Conector</span>
            <Badge variant="warning" icon="schedule">
              Próximamente
            </Badge>
          </div>
          <p className="text-[13px] text-on-surface-variant leading-relaxed">
            La sincronización directa con Google Calendar API v3 está deshabilitada temporalmente
            mientras preparamos la autenticación OAuth en vivo. Tus eventos locales y ceremonias de
            sprint siguen funcionando normalmente dentro de NexusBoard Core.
          </p>
        </div>

        <Button variant="secondary" disabled className="w-full" icon="sync">
          Sincronizar con Google Calendar (Próximamente)
        </Button>
      </div>
    </Modal>
  );
};
