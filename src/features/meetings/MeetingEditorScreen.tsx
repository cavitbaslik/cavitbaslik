import { useMemo } from 'react';

import { t } from '@/i18n';
import { useNow } from '@/lib/useNow';
import { goBack, replace } from '@/lib/nav';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';

import { emptyMeetingForm, splitDateTime, type MeetingFormValues } from './form';
import { useMeeting, useParticipants, useSaveMeeting } from './hooks';
import { MeetingForm } from './MeetingForm';

/** Create (no id) or edit (id) screen. */
export function MeetingEditorScreen({ id }: { id?: string }) {
  const save = useSaveMeeting();
  const meeting = useMeeting(id ?? '');
  const participants = useParticipants(id ?? '');
  const now = useNow();

  const initial = useMemo<MeetingFormValues | null>(() => {
    if (!id) return emptyMeetingForm(now);
    const m = meeting.data;
    if (!m || !participants.data) return null;
    return {
      title: m.title,
      type: m.type,
      ...splitDateTime(m.scheduled_at),
      locationMode: m.location_mode,
      teamId: m.team_id,
      project: m.project ?? '',
      agenda: m.agenda ?? '',
      engine: m.engine,
      participants: participants.data.map((p) => ({
        id: p.id,
        name: p.name,
        email: p.email ?? '',
      })),
    };
  }, [id, meeting.data, participants.data, now]);

  const title = id ? t.meetings.form.editTitle : t.meetings.form.newTitle;
  return (
    <Screen title={title} onBack={goBack} backLabel={t.common.close}>
      {initial ? (
        <MeetingForm
          initial={initial}
          mode={id ? 'edit' : 'create'}
          busy={save.isPending}
          error={save.isError ? t.meetings.form.saveError : undefined}
          onCancel={goBack}
          onSubmit={(values, scheduledAt, startRecording) =>
            save.mutate(
              { id, values, scheduledAt, existingIds: participants.data?.map((p) => p.id) },
              {
                onSuccess: (m) => {
                  if (startRecording) replace(`/record?meetingId=${m.id}`);
                  else if (id) goBack();
                  else {
                    replace(`/meeting/${m.id}`);
                  }
                },
              },
            )
          }
        />
      ) : id && !meeting.isLoading && !meeting.data ? (
        <EmptyState message={t.meetings.detail.notFound} />
      ) : null}
    </Screen>
  );
}
