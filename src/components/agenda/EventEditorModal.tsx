import React, { useEffect, useState } from 'react';
import { CalendarEvent, CalendarSource } from '../../types';
import {
  buildIsoDateTime,
  formatMinutesToHHMM,
  parseEventTimeRange,
  parseTimeToMinutes,
} from '../../utils/agendaHelpers';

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
  weekDays,
  onClose,
  onSaveNew,
  onSaveEdit,
  onDelete,
  onOpenMeet,
}) => {
  const [title, setTitle] = useState('');
  const [day, setDay] = useState<number>(24);
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState('15:00');
  const [source, setSource] = useState<CalendarSource>('nexus_core');
  const [conferenceLink, setConferenceLink] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [notes, setNotes] = useState('');
  const [ceremonyType, setCeremonyType] = useState<
    CalendarEvent['ceremonyType'] | ''
  >('');

  useEffect(() => {
    if (!isOpen) return;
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

  if (!isOpen) return null;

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
      calendarId:
        source === 'google_calendar' ? 'primary' : 'sprint-42@nexusboard.io',
      externalId: editingEvent?.externalId,
      syncState:
        source === 'google_calendar'
          ? editingEvent?.syncState || 'pending'
          : 'local',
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

  return (
    <div className="fixed inset-0 z-50 bg-surface-container-lowest/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-surface-container-low rounded-2xl p-6 shadow-2xl border border-outline-variant/25 flex flex-col gap-4 animate-fade-in"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-outline-variant/15">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center">
              <span className="material-symbols-outlined text-[18px]">
                {editingEvent ? 'edit_calendar' : 'event'}
              </span>
            </span>
            <div>
              <h3 className="text-sm font-bold text-on-surface">
                {editingEvent ? 'Editar Evento' : 'Agendar Nuevo Evento'}
              </h3>
              <p className="text-[11px] text-outline">
                Zona horaria activa: {timeZoneLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-outline hover:text-on-surface p-1 rounded-lg"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-outline">
              Título del Evento
            </label>
            <input
              type="text"
              required
              autoFocus
              placeholder="ej. Daily Standup / Review CRDT"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-surface-container-lowest text-on-surface px-3 py-2 rounded-xl border border-outline-variant/25 focus:border-primary outline-none text-sm font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-outline">
                Día (Oct 2024)
              </label>
              <select
                value={day}
                onChange={(e) => setDay(Number(e.target.value))}
                className="w-full bg-surface-container-lowest text-on-surface px-2.5 py-2 rounded-xl border border-outline-variant/25 outline-none"
              >
                {weekDays.map((d) => (
                  <option key={d.date} value={d.date}>
                    {d.dayName} {d.date} {d.isToday ? '(Hoy)' : ''}
                  </option>
                ))}
                {!weekDays.some((w) => w.date === day) && (
                  <option value={day}>Octubre {day}</option>
                )}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-outline">
                Hora Inicio
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface px-2.5 py-2 rounded-xl border border-outline-variant/25 outline-none font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-outline">
                Hora Fin
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface px-2.5 py-2 rounded-xl border border-outline-variant/25 outline-none font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-outline">
                Origen / Categoría
              </label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as CalendarSource)}
                className="w-full bg-surface-container-lowest text-on-surface px-3 py-2 rounded-xl border border-outline-variant/25 outline-none"
              >
                <option value="nexus_core">NexusBoard Core</option>
                <option value="google_calendar">Google Calendar</option>
                <option value="team_session">Sesión de Equipo</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-outline">
                Ceremonia Sprint (Opcional)
              </label>
              <select
                value={ceremonyType}
                onChange={(e) =>
                  setCeremonyType(
                    e.target.value as CalendarEvent['ceremonyType'] | ''
                  )
                }
                className="w-full bg-surface-container-lowest text-on-surface px-3 py-2 rounded-xl border border-outline-variant/25 outline-none"
              >
                <option value="">Evento general</option>
                <option value="planning">Sprint Planning</option>
                <option value="daily">Daily Standup</option>
                <option value="review">Sprint Review</option>
                <option value="retrospective">Retrospective</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-outline">
                Enlace de Reunión (conferenceLink)
              </label>
              {!conferenceLink ? (
                <button
                  type="button"
                  onClick={() =>
                    setConferenceLink(
                      `https://meet.google.com/nex-${Math.random()
                        .toString(36)
                        .slice(2, 6)}`
                    )
                  }
                  className="text-[11px] text-secondary font-semibold hover:underline"
                >
                  + Generar Google Meet
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenMeet(conferenceLink)}
                  className="text-[11px] text-emerald-300 font-semibold hover:underline"
                >
                  Probar sala →
                </button>
              )}
            </div>
            <input
              type="text"
              placeholder="https://meet.google.com/..."
              value={conferenceLink}
              onChange={(e) => setConferenceLink(e.target.value)}
              className="w-full bg-surface-container-lowest text-sky-200 font-mono px-3 py-2 rounded-xl border border-outline-variant/25 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-outline">
                Ubicación / Sala
              </label>
              <input
                type="text"
                placeholder="ej. Sala Principal Cowork"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface px-3 py-2 rounded-xl border border-outline-variant/25 outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-outline">
                Notas rápidas
              </label>
              <input
                type="text"
                placeholder="Agenda o acuerdos clave..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface px-3 py-2 rounded-xl border border-outline-variant/25 outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant/15">
            {editingEvent ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingEvent.id);
                  onClose();
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[15px]">
                  delete
                </span>
                <span>Eliminar</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface hover:bg-surface-container-highest font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-primary text-on-primary font-semibold hover:opacity-95 shadow-md"
              >
                {editingEvent ? 'Guardar Cambios' : 'Agendar Evento'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
