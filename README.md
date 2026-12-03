# react-native-add-to-calendar

Add events to the native calendar on iOS and Android, for bare React Native apps.

- Native event editor, prefilled with your event
- No calendar permission on iOS 17+ and Android
- New Architecture (Turbo Module)

## Installation

```sh
npm install react-native-add-to-calendar
cd ios && pod install
```

### iOS < 17

Before iOS 17, the editor requires calendar access. Add this key to your `Info.plist`:

```xml
<key>NSCalendarsUsageDescription</key>
<string>Add events to your calendar</string>
```

## Usage

```ts
import { presentEventEditor } from 'react-native-add-to-calendar';

const { action, eventId } = await presentEventEditor({
  title: 'Coffee with Alex',
  startDate: new Date('2026-12-24T10:00:00'),
  endDate: new Date('2026-12-24T10:30:00'),
  location: 'Café de Flore, Paris',
  notes: 'Talk about the new project',
  url: 'https://example.com',
});
```

### `presentEventEditor(event)`

Opens the native editor. The user can review the event, pick a calendar and save it.

| Field       | Type             | Required |
| ----------- | ---------------- | -------- |
| `title`     | `string`         | yes      |
| `startDate` | `Date \| string` | yes      |
| `endDate`   | `Date \| string` | yes      |
| `allDay`    | `boolean`        | no       |
| `location`  | `string`         | no       |
| `notes`     | `string`         | no       |
| `url`       | `string`         | no       |

Resolves with:

- `action`: `'saved'` or `'canceled'` on iOS. Always `'unknown'` on Android, since calendar apps do not report the outcome.
- `eventId`: identifier of the saved event on iOS, when available. From iOS 17 the editor runs without calendar access, so it may be missing.

Rejects with one of these codes: `E_BUSY`, `E_PERMISSION_DENIED`, `E_NO_VIEW_CONTROLLER`, `E_NO_ACTIVITY`, `E_NO_CALENDAR_APP`.

On Android, `url` is appended to the description, as calendar events have no URL field.

## Contributing

- [Development workflow](CONTRIBUTING.md#development-workflow)
- [Sending a pull request](CONTRIBUTING.md#sending-a-pull-request)
- [Code of conduct](CODE_OF_CONDUCT.md)

## License

MIT
