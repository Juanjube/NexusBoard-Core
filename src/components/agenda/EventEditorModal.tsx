import React, { useEffect, useState } from 'react';
import { CalendarEvent, CalendarSource } from '../../types';
import {
  buildIsoDateTime,
  formatMinutesToHHMM,
  parseEventTimeRange,
  parseTimeToMinutes,
} from '../../utils/agendaHelpers';
import { Button, ConfirmDialog, Input, Modal, Select } from '../ui';

export interface EventDraftInitial {
  day: number;
  startHHMM: string;
  endHHMM: string;
  title?: string;
  type?: CalendarSource;
  ceremonyType?: CalendarEvent['ceremonyType'];
  subtitle?: string;
  conferenceLink?: string;
}

interface EventEditorModalProps {
  isOpen: boolean;
  editingEvent: CalendarEvent | null;
  draftInitial: EventDraftInitial | null;
  timeZoneLabel: string;
  monthLabel: string;
  weekDays: { dayName: string; date: number; fullName: string; isToday?: boolean }[];
  onClose: () => void;
  onSaveNew: (ev: Omit<CalendarEvent, 'id'>) => void;
  onSaveEdit: (ev: CalendarEvent) => void;
  onDelete: (eventId: string) => void;
  onOpenMeet: (link?: string) => void;
}

export const EventEditorModal: React.FC<EventEditorModalProps> = ({
  isOpen,
  editingEvent,
  draftInitial,
  timeZoneLabel,
  monthLabel,
  weekDays,
  onClose,
  onSaveNew,
  onSaveEdit,
  onDelete,
  onOpenMeet,
}) => {
  const [title, setTitle] = useState('');
  const [day, setDay] = useState<number>(weekDays[0]?.date ?? new Date().getDate());
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState('15:00');
  const [source, setSource] = useState<CalendarSource>('nexus_core');
  const [conferenceLink, setConferenceLink] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [notes, setNotes] = useState('');
  const [ceremonyType, setCeremonyType] = useState<CalendarEvent['ceremonyType'] | ''>('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setConfirmDeleteOpen(false);
    if (editingEvent) {
      const parsed = parseEventTimeRange(editingEvent);
      setTitle(editingEvent.title);
      setDay(editingEvent.day);
      setStartTime(parsed.startStr);
      setEndTime(parsed.endStr);
      setSource(editingEvent.source || editingEvent.type);
      setConferenceLink(
        editingEvent.conferenceLink ||
          (editingEvent.hasMeet ? 'https://meet.google.com/nex-core-sync' : '')
      );
      setSubtitle(editingEvent.subtitle || editingEvent.location || '');
      setNotes(editingEvent.notes || '');
      setCeremonyType(editingEvent.ceremonyType || '');
    } else if (draftInitial) {
      setTitle(draftInitial.title || '');
      setDay(draftInitial.day);
      setStartTime(draftInitial.startHHMM);
      setEndTime(draftInitial.endHHMM);
      setSource(draftInitial.type || 'nexus_core');
      setConferenceLink(draftInitial.conferenceLink || '');
      setSubtitle(draftInitial.subtitle || '');
      setNotes('');
      setCeremonyType(draftInitial.ceremonyType || '');
    }
  }, [isOpen, editingEvent, draftInitial]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const sMin = parseTimeToMinutes(startTime, 9 * 60);
    let eMin = parseTimeToMinutes(endTime, sMin + 60);
    if (eMin <= sMin) eMin = sMin + 30;

    const normStart = formatMinutesToHHMM(sMin);
    const normEnd = formatMinutesToHHMM(eMin);
    const timeRange = `${normStart} - ${normEnd}`;
    const hasMeet = Boolean(conferenceLink.trim());
    const tzOffset = timeZoneLabel.includes('-6')
      ? '-06:00'
      : timeZoneLabel.includes('-3')
      ? '-03:00'
      : timeZoneLabel.includes('UTC')
      ? '+00:00'
      : '-05:00';

    const payload: Omit<CalendarEvent, 'id'> = {
      title: title.trim(),
      time: timeRange,
      startTime: normStart,
      endTime: normEnd,
      day,
      type: source,
      source,
      calendarId: source === 'google_calendar' ? 'primary' : 'sprint-42@nexusboard.io',
      externalId: editingEvent?.externalId,
      syncState: 'local',
      start: buildIsoDateTime(day, normStart, tzOffset),
      end: buildIsoDateTime(day, normEnd, tzOffset),
      timeZone: timeZoneLabel,
      conferenceLink: conferenceLink.trim() || undefined,
      hasMeet,
      subtitle: subtitle.trim() || undefined,
      notes: notes.trim() || undefined,
      ceremonyType: ceremonyType || undefined,
      completed: editingEvent?.completed || false,
    };

    if (editingEvent) {
      onSaveEdit({ ...editingEvent, ...payload });
    } else {
      onSaveNew(payload);
    }
    onClose();
  };

  const dayOptions = [
    ...weekDays.map((d) => ({
      value: String(d.date),
      label: `${d.dayName} ${d.date}${d.isToday ? ' (Hoy)' : ''}`,
    })),
    ...(!weekDays.some((w) => w.date === day)
      ? [{ value: String(day), label: `Día ${day} (${monthLabel})` }]
      : []),
  ];

  return (
    <>
      <Modal
        open={isOpen}
        onClose={onClose}
        title={editingEvent ? 'Editar Evento' : 'Agendar Nuevo Evento'}
        subtitle={`Zona horaria activa: ${timeZoneLabel}`}
        icon={editingEvent ? 'edit_calendar' : 'event'}
        maxWidthClass="sm:max-w-lg"
        footer={
          <div className="flex items-center justify-between w-full gap-2">
            {editingEvent ? (
              <Button
                variant="danger"
                size="sm"
                icon="delete"
                onClick={() => setConfirmDeleteOpen(true)}
              >
                Eliminar
              </Button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="submit" form="agenda-event-editor-form" variant="primary">
                {editingEvent ? 'Guardar Cambios' : 'Agendar Evento'}
              </Button>
            </div>
          </div>
        }
      >
        <form id="agenda-event-editor-form" onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Título del Evento"
            required
            autoFocus
            placeholder="ej. Daily Standup / Review CRDT"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label={`Día (${monthLabel})`}
              value={String(day)}
              onChange={(e) => setDay(Number(e.target.value))}
              options={dayOptions}
            />

            <Input
              label="Hora Inicio"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />

            <Input
              label="Hora Fin"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Origen / Categoría"
              value={source}
              onChange={(e) => setSource(e.target.value as CalendarSource)}
              options={[
                { value: 'nexus_core', label: 'NexusBoard Core' },
                { value: 'team_session', label: 'Sesión de Equipo' },
                { value: 'google_calendar', label: 'Google Calendar (Próximamente)' },
              ]}
            />

            <Select
              label="Ceremonia Sprint (Opcional)"
              value={ceremonyType}
              onChange={(e) =>
                setCeremonyType(e.target.value as CalendarEvent['ceremonyType'] | '')
              }
              options={[
                { value: '', label: 'Evento general' },
                { value: 'planning', label: 'Sprint Planning' },
                { value: 'daily', label: 'Daily Standup' },
                { value: 'review', label: 'Sprint Review' },
                { value: 'retrospective', label: 'Retrospective' },
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-on-surface-variant">
                Enlace de Reunión (Opcional)
              </span>
              {!conferenceLink ? (
                <button
                  type="button"
                  onClick={() =>
                    setConferenceLink(
                      `https://meet.google.com/nex-${Math.random().toString(36).slice(2, 6)}`
                    )
                  }
                  className="text-xs text-primary font-semibold hover:underline cursor-pointer"
                >
                  + Generar sala Meet
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenMeet(conferenceLink)}
                  className="text-xs text-success font-semibold hover:underline cursor-pointer"
                >
                  Probar sala →
                </button>
              )}
            </div>
            <Input
              placeholder="https://meet.google.com/..."
              value={conferenceLink}
              onChange={(e) => setConferenceLink(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Ubicación / Sala"
              placeholder="ej. Sala Principal Cowork"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
            />

            <Input
              label="Notas rápidas"
              placeholder="Agenda o acuerdos clave..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          if (editingEvent) {
            onDelete(editingEvent.id);
            setConfirmDeleteOpen(false);
            onClose();
          }
        }}
        title="¿Eliminar evento?"
        description={
          editingEvent
            ? `Se eliminará "${editingEvent.title}" de la agenda. Podrás deshacer esta acción durante 5 segundos.`
            : ''
        }
        confirmLabel="Eliminar evento"
        variant="danger"
      />
    </>
  );
};
