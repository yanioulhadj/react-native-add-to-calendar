import AddToCalendar from './NativeAddToCalendar';

export type CalendarEvent = {
  title: string;
  startDate: Date | string;
  endDate: Date | string;
  allDay?: boolean;
  location?: string;
  notes?: string;
  url?: string;
};

export type EditorResult = {
  action: 'saved' | 'canceled' | 'unknown';
  eventId?: string;
};

function toTimestamp(date: Date | string, field: string): number {
  const time = new Date(date).getTime();
  if (Number.isNaN(time)) {
    throw new TypeError(`Invalid ${field}: ${String(date)}`);
  }
  return time;
}

/**
 * Opens the native event editor prefilled with `event`.
 * No calendar permission is required on iOS 17+ and Android.
 * On Android the outcome cannot be detected, so `action` is always `unknown`.
 */
export async function presentEventEditor(
  event: CalendarEvent
): Promise<EditorResult> {
  const startDate = toTimestamp(event.startDate, 'startDate');
  const endDate = toTimestamp(event.endDate, 'endDate');
  if (endDate < startDate) {
    throw new RangeError('endDate must be after startDate');
  }

  const result = await AddToCalendar.presentEventEditor({
    ...event,
    startDate,
    endDate,
  });
  return result as EditorResult;
}
