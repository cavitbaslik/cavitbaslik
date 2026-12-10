import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { actionsRepo, type ActionPatch, type ActionView } from '@/db';
import { useSession } from '@/features/auth';

export type ActionsTab = 'mine' | 'due_soon' | 'overdue' | 'done';

const TAB_VIEW: Record<ActionsTab, ActionView> = {
  mine: 'open',
  due_soon: 'due_soon',
  overdue: 'overdue',
  done: 'done',
};

export const useActionList = (tab: ActionsTab, limit?: number) => {
  const { orgId, userId } = useSession();
  return useQuery({
    queryKey: ['actions', 'list', orgId, userId, tab, limit ?? null],
    queryFn: () => actionsRepo.list({ orgId, ownerId: userId, view: TAB_VIEW[tab], limit }),
  });
};

function useInvalidate() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ['actions'] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
}

export function useUpdateAction() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ActionPatch }) =>
      actionsRepo.update(id, patch),
    onSuccess: invalidate,
  });
}

export function useCreateAction() {
  const { orgId, userId } = useSession();
  const invalidate = useInvalidate();
  // TODO(Faz sonrası): schedule a local reminder notification for `due`.
  return useMutation({
    mutationFn: (input: { title: string; due: number | null; meetingId?: string | null }) =>
      actionsRepo.create({
        orgId,
        title: input.title.trim(),
        due: input.due,
        meetingId: input.meetingId ?? null,
        ownerId: userId,
      }),
    onSuccess: invalidate,
  });
}
