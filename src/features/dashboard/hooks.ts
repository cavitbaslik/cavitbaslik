import { useQuery } from '@tanstack/react-query';

import { getDashboardStats, meetingsRepo } from '@/db';
import { useSession } from '@/features/auth';

export const useDashboardStats = () => {
  const { userId } = useSession();
  return useQuery({
    queryKey: ['dashboard', 'stats', userId],
    queryFn: () => getDashboardStats(userId),
  });
};

export const useNextMeeting = () => {
  const { orgId } = useSession();
  return useQuery({
    queryKey: ['meetings', 'next', orgId],
    queryFn: async () =>
      (await meetingsRepo.list({ orgId, scope: 'upcoming', limit: 1 }))[0] ?? null,
  });
};

export const useMeetingPreview = (scope: 'upcoming' | 'past') => {
  const { orgId } = useSession();
  return useQuery({
    queryKey: ['meetings', 'preview', orgId, scope],
    queryFn: () => meetingsRepo.list({ orgId, scope, limit: 3 }),
  });
};
