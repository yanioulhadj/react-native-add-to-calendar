# react-native-add-to-calendar

Add events to the native calendar on iOS and Android, for bare React Native apps.

- Native event editor, prefilled with your event, without any permission on iOS 17+ and Android
- Batch insertion without UI, with write-only access on iOS 17+
- Calendar listing, target calendar and event removal, with full access
- New Architecture (Turbo Module)

## Installation

```sh
npm install react-native-add-to-calendar
cd ios && pod install
```

### Permissions

Only needed for `addEvents`, `getCalendars` and `removeEvents`, or for `presentEventEditor` before iOS 17.

iOS, in `Info.plist`:

```xml
<!-- iOS 17+, write-only access -->
<key>NSCalendarsWriteOnlyAccessUsageDescription</key>
<string>Add events to your calendar</string>
<!-- iOS 17+, full access, only if you use getCalendars or removeEvents -->
<key>NSCalendarsFullAccessUsageDescription</key>
<string>Show and update your calendars</string>
<!-- Before iOS 17 -->
<key>NSCalendarsUsageDescription</key>
<string>Add events to your calendar</string>
```

Android, in `AndroidManifest.xml`:

```xml
<uses-permission android:name="android.permission.READ_CALENDAR" />
<uses-permission android:name="android.permission.WRITE_CALENDAR" />
```

## Usage

```ts
import {
  addEvents,
  presentEventEditor,
  requestPermission,
} from 'react-native-add-to-calendar';

const event = {
  title: 'Coffee with Alex',
  startDate: new Date('2026-12-24T10:00:00'),
  endDate: new Date('2026-12-24T10:30:00'),
  location: 'Café de Flore, Paris',
};

// Let the user review and save the event
const { action } = await presentEventEditor(event);

// Or save events directly
if ((await requestPermission()) === 'granted') {
  const ids = await addEvents([event, otherEvent]);
}
```

### `CalendarEvent`

| Field        | Type             | Required |
| ------------ | ---------------- | -------- |
| `title`      | `string`         | yes      |
| `startDate`  | `Date \| string` | yes      |
| `endDate`    | `Date \| string` | yes      |
| `allDay`     | `boolean`        | no       |
| `location`   | `string`         | no       |
| `notes`      | `string`         | no       |
| `url`        | `string`         | no       |
| `alarms`     | `number[]`       | no       |
| `recurrence` | `Recurrence`     | no       |
| `timeZone`   | `string`         | no       |

All-day events cover every day from `startDate` to `endDate`, both included.
On Android, `url` is appended to the description, as calendar events have no URL field.

`alarms` are reminders in minutes before the start, e.g. `[10, 60]`. The Android editor does not support them, they are only saved by `addEvents`.

`timeZone` is an IANA time zone, e.g. `America/New_York`, defaulting to the device one. Dates stay absolute instants: to create an event at 10:00 in New York, pass `'2026-12-24T10:00:00-05:00'`. It is ignored for all-day events.

### `Recurrence`

```ts
const event = {
  title: 'Standup',
  startDate: new Date('2026-12-28T09:30:00'),
  endDate: new Date('2026-12-28T09:45:00'),
  recurrence: { frequency: 'weekly', occurrences: 10 },
};
```

| Field         | Type                                           | Required |
| ------------- | ---------------------------------------------- | -------- |
| `frequency`   | `'daily' \| 'weekly' \| 'monthly' \| 'yearly'` | yes      |
| `interval`    | `number`                                       | no       |
| `endDate`     | `Date \| string`                               | no       |
| `occurrences` | `number`                                       | no       |

`interval` repeats the event every N periods, 1 by default. No occurrence starts after `endDate`. Use either `endDate` or `occurrences`; without both, the event repeats forever.

### `presentEventEditor(event)`

Opens the native editor. The user can review the event, pick a calendar and save it.

Resolves with:

- `action`: `'saved'` or `'canceled'` on iOS. Always `'unknown'` on Android, since calendar apps do not report the outcome.
- `eventId`: identifier of the saved event on iOS, when available. From iOS 17 the editor runs without calendar access, so it may be missing.

### `requestPermission(options?)`

Asks for calendar access and resolves with `'granted'` or `'denied'`.

- `access: 'write'` (default) is enough for `addEvents`: write-only on iOS 17+.
- `access: 'full'` is needed by `getCalendars` and `removeEvents` on iOS 17+.

Before iOS 17, both request full access. Android always requests read and write access.

### `getCalendars()`

Resolves with the calendars the app can write to:

```ts
[{ id, title, color: '#1BADF8', account: 'iCloud', isDefault: true }];
```

`isDefault` marks the calendar used by `addEvents` without `calendarId`.

### `addEvents(events, options?)`

Saves the events without any UI. Resolves with the identifiers of the created events.
Dates are validated before anything is saved.

- `calendarId`: calendar to save to, from `getCalendars`. Defaults to the default calendar.

### `removeEvents(ids)`

Removes the events with these identifiers, including all occurrences of recurring events. Identifiers of events that no longer exist are ignored.

### Errors

Promises reject with one of these codes:

| Code                   | Cause                                        |
| ---------------------- | -------------------------------------------- |
| `E_BUSY`               | An editor is already presented               |
| `E_PERMISSION_DENIED`  | Calendar access is missing                   |
| `E_NO_VIEW_CONTROLLER` | No iOS view controller to present the editor |
| `E_NO_ACTIVITY`        | No Android activity available                |
| `E_NO_CALENDAR_APP`    | No Android app can handle the editor         |
| `E_NO_CALENDAR`        | No calendar the app can write to             |
| `E_CALENDAR_NOT_FOUND` | No writable calendar with this `calendarId`  |
| `E_SAVE_FAILED`        | The changes could not be saved               |

## Contributing

- [Development workflow](CONTRIBUTING.md#development-workflow)
- [Sending a pull request](CONTRIBUTING.md#sending-a-pull-request)
- [Code of conduct](CODE_OF_CONDUCT.md)

## License

MIT
