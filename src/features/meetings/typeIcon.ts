import type { IconName } from '@/ui/Icon';
import type { BadgeTone } from '@/ui/StatusBadge';
import type { MeetingStatus } from '@/db';

const TYPE_ICONS: Record<string, IconName> = {
  rd_project: 'flask-outline',
  scrum_daily: 'sync-outline',
  board: 'business-outline',
  sales: 'cash-outline',
  customer_support: 'headset-outline',
  other: 'chatbubbles-outline',
};

export const meetingTypeIcon = (type: string): IconName =>
  TYPE_ICONS[type] ?? 'chatbubbles-outline';

export const meetingStatusTone = (s: MeetingStatus): BadgeTone =>
  s === 'recording'
    ? 'danger'
    : s === 'done' || s === 'ready'
      ? 'success'
      : s === 'processing'
        ? 'warning'
        : 'info';
