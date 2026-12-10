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
  recurrence?: Recurrence;
  /** IANA time zone of the event, e.g. `America/New_York`. Defaults to the device time zone. */
  timeZone?: string;
};

export type Recurrence = {
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  /** Repeats every `interval` periods. Defaults to 1. */
  interval?: number;
  /** No occurrence starts after this date. Cannot be combined with `occurrences`. */
  endDate?: Date | string;
  /** Number of occurrences. Cannot be combined with `endDate`. */
  occurrences?: number;
};

export type EditorResult = {
  action: 'saved' | 'canceled' | 'unknown';
  eventId?: string;
};

export type Calendar = {
  id: string;
  title: string;
  /** Hex color, e.g. `#1BADF8`. */
  color: string;
  /** Account or source of the calendar, e.g. `iCloud`. */
  account: string;
  /** Whether `addEvents` uses this calendar by default. */
  isDefault: boolean;
};

export type AddEventsOptions = {
  /** Calendar to save the events to, from `getCalendars`. Defaults to the default calendar. */
  calendarId?: string;
};

export type PermissionStatus = 'granted' | 'denied';

export type PermissionOptions = {
  /** `write` is enough to add events, `full` is needed to read calendars and remove events. */
  access?: 'write' | 'full';
};

function toTimestamp(date: Date | string, field: string): number {
  const time = new Date(date).getTime();
  if (Number.isNaN(time)) {
    throw new TypeError(`Invalid ${field}: ${String(date)}`);
  }
  return time;
}

function isValidTimeZone(timeZone: string) {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

function isPositiveInteger(value: number | undefined) {
  return value === undefined || (Number.isInteger(value) && value > 0);
}

function toNativeRecurrence(recurrence: Recurrence) {
  if (
    !isPositiveInteger(recurrence.interval) ||
    !isPositiveInteger(recurrence.occurrences)
  ) {
    throw new RangeError('interval and occurrences must be positive integers');
  }
  if (recurrence.endDate !== undefined && recurrence.occurrences) {
    throw new TypeError('Use either recurrence.endDate or occurrences');
  }
  return {
    ...recurrence,
    endDate:
      recurrence.endDate === undefined
        ? undefined
        : toTimestamp(recurrence.endDate, 'recurrence.endDate'),
  };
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
  if (event.timeZone !== undefined && !isValidTimeZone(event.timeZone)) {
    throw new RangeError(`Invalid timeZone: ${event.timeZone}`);
  }
  const recurrence = event.recurrence && toNativeRecurrence(event.recurrence);
  return { ...event, startDate, endDate, recurrence };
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
 * Requests calendar access, write-only by default.
 * On iOS 17+, `full` access is needed to read calendars and remove events.
 * Android always requests read and write access.
 */
export async function requestPermission({
  access = 'write',
}: PermissionOptions = {}): Promise<PermissionStatus> {
  const status = await AddToCalendar.requestPermission(access);
  return status as PermissionStatus;
}

/**
 * Saves `events` without any UI, to the default calendar unless `calendarId` is given.
 * Resolves with the identifiers of the created events.
 */
export async function addEvents(
  events: CalendarEvent[],
  { calendarId }: AddEventsOptions = {}
): Promise<string[]> {
  return AddToCalendar.addEvents(events.map(toNativeEvent), calendarId ?? null);
}

/**
 * Lists the calendars the app can write to.
 * Requires `full` access on iOS 17+.
 */
export async function getCalendars(): Promise<Calendar[]> {
  return AddToCalendar.getCalendars();
}

/**
 * Removes the events with these identifiers, with all their occurrences.
 * Identifiers of events that no longer exist are ignored.
 * Requires `full` access on iOS 17+.
 */
export async function removeEvents(ids: string[]): Promise<void> {
  return AddToCalendar.removeEvents(ids);
}
