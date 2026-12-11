import {
  combineDateTime,
  formatDateInput,
  formatTimeInput,
  parseDateInput,
  parseTimeInput,
  quickTimes,
  startOfDay,
} from '@/lib/datetime';
import type { LocationMode, MeetingEngine, MeetingInput } from '@/db';

export interface ParticipantDraft {
  /** Set for participants that already exist in the DB (edit mode). */
  id?: string;
  name: string;
  email: string;
}

export interface MeetingFormValues {
  title: string;
  type: string;
  date: string;
  time: string;
  locationMode: LocationMode;
  teamId: string | null;
  project: string;
  agenda: string;
  engine: MeetingEngine;
  participants: ParticipantDraft[];
}

export type MeetingFormError = 'titleRequired' | 'dateInvalid' | 'timeInvalid' | 'dateNeeded';
export type MeetingFormErrors = Partial<Record<'title' | 'datetime', MeetingFormError>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emptyMeetingForm(now: number): MeetingFormValues {
  return {
    title: '',
    type: 'other',
    ...splitDateTime(quickTimes(now).now),
    locationMode: 'in_person',
    teamId: null,
    project: '',
    agenda: '',
    engine: 'local',
    participants: [],
  };
}

export function splitDateTime(ts: number | null): { date: string; time: string } {
  return ts === null
    ? { date: '', time: '' }
    : { date: formatDateInput(ts), time: formatTimeInput(ts) };
}

/** Empty date+time = unscheduled (null). A time without a date is an error; a date alone means 09:00. */
export function resolveSchedule(
  date: string,
  time: string,
): { ok: true; value: number | null } | { ok: false; error: MeetingFormError } {
  const d = date.trim();
  const tm = time.trim();
  if (!d && !tm) return { ok: true, value: null };
  if (!d) return { ok: false, error: 'dateNeeded' };
  const day = parseDateInput(d);
  if (day === null) return { ok: false, error: 'dateInvalid' };
  const minutes = tm ? parseTimeInput(tm) : 9 * 60;
  if (minutes === null) return { ok: false, error: 'timeInvalid' };
  return { ok: true, value: combineDateTime(day, minutes) };
}

export function validateMeetingForm(
  v: MeetingFormValues,
): { ok: true; scheduledAt: number | null } | { ok: false; errors: MeetingFormErrors } {
  const errors: MeetingFormErrors = {};
  if (!v.title.trim()) errors.title = 'titleRequired';
  const sched = resolveSchedule(v.date, v.time);
  if (!sched.ok) errors.datetime = sched.error;
  if (Object.keys(errors).length || !sched.ok) return { ok: false, errors };
  return { ok: true, scheduledAt: sched.value };
}

export function validateParticipant(
  p: ParticipantDraft,
): 'participantName' | 'participantEmail' | null {
  if (!p.name.trim()) return 'participantName';
  if (p.email.trim() && !EMAIL_RE.test(p.email.trim())) return 'participantEmail';
  return null;
}

/** Trims lines and drops blanks; null when empty. */
export function normalizeAgenda(text: string): string | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.length ? lines.join('\n') : null;
}

export function agendaLines(agenda: string | null): string[] {
  return agenda ? agenda.split('\n').filter(Boolean) : [];
}

export function toMeetingInput(
  orgId: string,
  ownerId: string,
  v: MeetingFormValues,
  scheduledAt: number | null,
): MeetingInput {
  return {
    orgId,
    ownerId,
    title: v.title.trim(),
    type: v.type,
    scheduledAt,
    locationMode: v.locationMode,
    teamId: v.teamId,
    project: v.project.trim() || null,
    agenda: normalizeAgenda(v.agenda),
    engine: v.engine,
  };
}

/** Value shown by the system picker: the parsed field, else `fallback` (usually now). */
export function pickerValue(date: string, time: string, fallback: number): Date {
  const day = parseDateInput(date);
  const minutes = parseTimeInput(time);
  const base = day ?? startOfDay(fallback);
  const fb = new Date(fallback);
  const mins = minutes ?? (day === null ? fb.getHours() * 60 + fb.getMinutes() : 9 * 60);
  return new Date(combineDateTime(base, mins));
}

/** Applies a picked Date to the text fields; the other field is kept as typed. */
export function applyPicked(
  kind: 'date' | 'time',
  picked: Date,
  current: { date: string; time: string },
): { date: string; time: string } {
  const ts = picked.getTime();
  return kind === 'date'
    ? { date: formatDateInput(ts), time: current.time || formatTimeInput(ts) }
    : { date: current.date || formatDateInput(ts), time: formatTimeInput(ts) };
}
