import { useAuthStore } from './store';

// TODO(Faz 4): the org comes from the Supabase profile; the mock has a single local org.
export const MOCK_ORG_ID = 'org-local';

export function useSession() {
  const user = useAuthStore((s) => s.user);
  return { orgId: MOCK_ORG_ID, userId: user?.id ?? '', user };
}
