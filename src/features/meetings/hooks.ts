import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  actionsRepo,
  meetingsRepo,
  notesRepo,
  participantsRepo,
  segmentsRepo,
  teamsRepo,
  type MeetingFilter,
  type MeetingRow,
} from '@/db';
import { useSession } from '@/features/auth';

import { quickMeetingTitle } from './quick';
import { toMeetingInput, validateParticipant, type MeetingFormValues } from './form';

export const meetingKeys = {
  all: ['meetings'] as const,
  list: (f: MeetingFilter) => ['meetings', 'list', f] as const,
  calendar: (orgId: string) => ['meetings', 'calendar', orgId] as const,
  one: (id: string) => ['meetings', 'one', id] as const,
  participants: (id: string) => ['meetings', 'participants', id] as const,
  teams: (orgId: string) => ['teams', orgId] as const,
};

export const useMeetingList = (f: Omit<MeetingFilter, 'orgId'>) => {
  const { orgId } = useSession();
  const filter: MeetingFilter = { orgId, ...f };
  return useQuery({ queryKey: meetingKeys.list(filter), queryFn: () => meetingsRepo.list(filter) });
};

/** All meetings of the org; used for calendar dots (independent of list filters). */
export const useCalendarMeetings = () => {
  const { orgId } = useSession();
  return useQuery({
    queryKey: meetingKeys.calendar(orgId),
    queryFn: () => meetingsRepo.list({ orgId, scope: 'all' }),
  });
};

export const useMeeting = (id: string) =>
  useQuery({ queryKey: meetingKeys.one(id), queryFn: () => meetingsRepo.getById(id) });

export const useParticipants = (meetingId: string) =>
  useQuery({
    queryKey: meetingKeys.participants(meetingId),
    queryFn: () => participantsRepo.listByMeeting(meetingId),
  });

export const useTeams = () => {
  const { orgId } = useSession();
  return useQuery({ queryKey: meetingKeys.teams(orgId), queryFn: () => teamsRepo.list(orgId) });
};

export const useMeetingActions = (meetingId: string) => {
  const { orgId } = useSession();
  return useQuery({
    queryKey: ['actions', 'byMeeting', meetingId],
    queryFn: () => actionsRepo.list({ orgId, meetingId }),
  });
};

export function useCreateTeam() {
  const { orgId } = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => teamsRepo.create({ orgId, name: name.trim() }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teams'] }),
  });
}

export function useRenameTeam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: { id: string; name: string }) => teamsRepo.update(a.id, { name: a.name }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teams'] }),
  });
}

export function useDeleteTeam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => teamsRepo.softDelete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teams'] }),
  });
}

/** Quick record: creates an unnamed meeting ("Toplantı GG.AA SS:DD") scheduled for now. */
export function useQuickMeeting() {
  const { orgId, userId } = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => {
      const now = Date.now();
      return meetingsRepo.create({
        orgId,
        ownerId: userId,
        title: quickMeetingTitle(now),
        scheduledAt: now,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: meetingKeys.all });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

interface SaveArgs {
  id?: string;
  values: MeetingFormValues;
  scheduledAt: number | null;
  /** Participant ids that existed before editing (to detect removals). */
  existingIds?: string[];
}

/** Creates or updates a meeting and syncs its participants (local write first). */
export function useSaveMeeting() {
  const { orgId, userId } = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, values, scheduledAt, existingIds = [] }: SaveArgs) => {
      const input = toMeetingInput(orgId, userId, values, scheduledAt);
      const valid = values.participants.filter((p) => validateParticipant(p) === null);
      const toRow = (p: (typeof valid)[number]) => ({
        name: p.name.trim(),
        email: p.email.trim() || null,
      });
      let meeting: MeetingRow | null;
      if (id) {
        meeting = await meetingsRepo.update(id, {
          title: input.title,
          type: input.type,
          scheduled_at: input.scheduledAt ?? null,
          location_mode: input.locationMode,
          team_id: input.teamId ?? null,
          project: input.project ?? null,
          agenda: input.agenda ?? null,
          engine: input.engine,
        });
        const keep = new Set(valid.map((p) => p.id).filter(Boolean));
        for (const pid of existingIds) if (!keep.has(pid)) await participantsRepo.softDelete(pid);
      } else {
        meeting = await meetingsRepo.create(input);
      }
      if (!meeting) throw new Error('meeting_not_found');
      const fresh = valid.filter((p) => !p.id).map(toRow);
      if (fresh.length) await participantsRepo.createMany(orgId, meeting.id, fresh);
      return meeting;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: meetingKeys.all });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useDeleteMeeting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => meetingsRepo.softDelete(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: meetingKeys.all });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export const useMeetingSegments = (id: string) =>
  useQuery({
    queryKey: ['meetings', 'segments', id] as const,
    queryFn: () => segmentsRepo.listByMeeting(id),
    refetchInterval: 3000, // statuses change in the background (queue)
  });

export const useMeetingNotes = (id: string) =>
  useQuery({
    queryKey: ['meetings', 'notes', id] as const,
    queryFn: () => notesRepo.listByMeeting(id),
  });
