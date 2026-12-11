// Şema, migrasyon ve repository'ler (Faz 1). UI yalnızca buradan veri okur/yazar.
// TODO(security): SQLCipher şifreleme sonraki fazda.
export { getDb, setDb } from './client';
export { runMigrations } from './migrate';
export type { SqlDriver, Executor } from './driver';
export { meetingsRepo } from './repos/meetingsRepo';
export type {
  MeetingRow,
  MeetingInput,
  MeetingPatch,
  MeetingFilter,
  MeetingScope,
  MeetingStatus,
  MeetingEngine,
  LocationMode,
} from './repos/meetingsRepo';
export { actionsRepo } from './repos/actionsRepo';
export type {
  ActionRow,
  ActionInput,
  ActionPatch,
  ActionFilter,
  ActionView,
  ActionStatus,
} from './repos/actionsRepo';
export { teamsRepo } from './repos/teamsRepo';
export type { TeamRow, TeamMemberRow } from './repos/teamsRepo';
export { participantsRepo } from './repos/participantsRepo';
export type { ParticipantRow, ParticipantInput, ParticipantPatch } from './repos/participantsRepo';
export { getDashboardStats } from './stats';
export type { DashboardStats } from './stats';
export { segmentsRepo } from './repos/segmentsRepo';
export type { SegmentRow, SegmentInput, SegmentPatch, SegmentStatus } from './repos/segmentsRepo';
export { notesRepo } from './repos/notesRepo';
export type { NoteRow, NoteInput } from './repos/notesRepo';
export { minutesRepo, nextMinutesStatus, isMinutesEditable } from './repos/minutesRepo';
export type { MinutesRow, MinutesStatus, MinutesEvent } from './repos/minutesRepo';
