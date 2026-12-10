export const MEETING_TYPES = [
  'other',
  'rd_project',
  'scrum_daily',
  'board',
  'sales',
  'customer_support',
] as const;
export type MeetingTypeId = (typeof MEETING_TYPES)[number];
