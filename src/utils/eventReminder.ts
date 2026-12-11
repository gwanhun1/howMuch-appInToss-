export const EVENT_REMINDER_TEMPLATE = "howmuch-ledger-event-reminder";

export function isEventReminderType(type: unknown) {
  return type === "축의금" || type === "조의금" || type === "돌잔치";
}

export function getEventReminderWindow(now = new Date()) {
  const seoulTime = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const hour = seoulTime.getUTCHours();
  seoulTime.setUTCDate(seoulTime.getUTCDate() + 1);
  return { eventDate: seoulTime.toISOString().slice(0, 10), hour };
}

export function canScheduleEventReminder(date: string, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return false;
  const { eventDate, hour } = getEventReminderWindow(now);
  return date > eventDate || (date === eventDate && hour < 9);
}
