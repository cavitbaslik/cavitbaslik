import { useSession } from '@/features/auth';
import { useDashboardStats } from '@/features/dashboard/hooks';
import { go } from '@/lib/nav';
import { AppHeader } from '@/ui/AppHeader';
import { initials, notificationCount } from '@/ui/headerLogic';
import { useTheme, useThemeStore } from '@/ui/theme';

/** Connected AppHeader shared by all tab screens (bell badge, theme switch, avatar). */
export function TabHeader({ title, home }: { title: string; home?: boolean }) {
  const th = useTheme();
  const { user } = useSession();
  const stats = useDashboardStats();
  const setPreference = useThemeStore((s) => s.setPreference);
  return (
    <AppHeader
      title={title}
      home={home}
      badge={notificationCount(stats.data)}
      initials={initials(user?.name)}
      // No notifications screen yet: the Dashboard "waiting" section lists the items.
      onBell={() => go('/')}
      onToggleTheme={() => setPreference(th.name === 'dark' ? 'light' : 'dark')}
      onAvatar={() => go('/more')}
    />
  );
}
