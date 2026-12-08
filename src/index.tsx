import AddToCalendar from './NativeAddToCalendar';

export type CalendarEvent = {
  title: string;
  startDate: Date | string;
  endDate: Date | string;
  allDay?: boolean;
  location?: string;
  notes?: string;
  url?: string;
  /** Reminders, in minutes before the start. */
  alarms?: number[];
};

export type EditorResult = {
  action: 'saved' | 'canceled' | 'unknown';
  eventId?: string;
};

export type PermissionStatus = 'granted' | 'denied';

function toTimestamp(date: Date | string, field: string): number {
  const time = new Date(date).getTime();
  if (Number.isNaN(time)) {
    throw new TypeError(`Invalid ${field}: ${String(date)}`);
  }
  return time;
}

function toNativeEvent(event: CalendarEvent) {
  const startDate = toTimestamp(event.startDate, 'startDate');
  const endDate = toTimestamp(event.endDate, 'endDate');
  if (endDate < startDate) {
    throw new RangeError('endDate must be after startDate');
  }
  if (event.alarms?.some((m) => !Number.isFinite(m) || m < 0)) {
    throw new RangeError('alarms must be 0 or more minutes');
  }
  return { ...event, startDate, endDate };
}

/**
 * Opens the native event editor prefilled with `event`.
 * No calendar permission is required on iOS 17+ and Android.
 * On Android the outcome cannot be detected, so `action` is always `unknown`.
 */
export async function presentEventEditor(
  event: CalendarEvent
): Promise<EditorResult> {
  const result = await AddToCalendar.presentEventEditor(toNativeEvent(event));
  return result as EditorResult;
}

/**
 * Requests the permission needed by `addEvents`.
 * Write-only access on iOS 17+, read and write access on Android.
 */
export async function requestPermission(): Promise<PermissionStatus> {
  const status = await AddToCalendar.requestPermission();
  return status as PermissionStatus;
}

/**
 * Saves `events` to the default calendar without any UI.
 * Resolves with the identifiers of the created events.
 */
export async function addEvents(events: CalendarEvent[]): Promise<string[]> {
  return AddToCalendar.addEvents(events.map(toNativeEvent));
}
