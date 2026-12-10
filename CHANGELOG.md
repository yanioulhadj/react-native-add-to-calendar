# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [0.3.0] - 2026-12-10

### Added

- `requestPermission({ access: 'full' })` requests full calendar access, needed on iOS 17+ to read calendars and remove events. Without options, write-only access is still requested.
- `getCalendars()` lists the calendars the app can write to, with their id, title, color, account and whether it is the default one.
- `addEvents(events, { calendarId })` saves events to a given calendar instead of the default one.
- `removeEvents(ids)` removes events by identifier, including all occurrences of recurring events. Unknown identifiers are ignored.
- `E_CALENDAR_NOT_FOUND` error when `calendarId` is unknown or read-only.

### Changed

- `E_SAVE_FAILED` now also covers failed removals.
- iOS apps using `getCalendars` or `removeEvents` need the `NSCalendarsFullAccessUsageDescription` key in `Info.plist`.

## [0.2.0] - 2026-12-08

### Added

- `alarms` on events: reminders in minutes before the start, e.g. `[10, 60]`.
- `recurrence` on events: daily, weekly, monthly or yearly, with an `interval` and either an `endDate` or a number of `occurrences`.
- `timeZone` on events: IANA time zone of the event, e.g. `America/New_York`. Defaults to the device time zone.
- Validation of these fields before anything is saved: negative alarms, invalid recurrence or unknown time zone throw an error.

### Known limitations

- The Android event editor does not support alarms. They are only saved by `addEvents`.

## [0.1.0] - 2026-12-07

### Added

- `presentEventEditor(event)` opens the native event editor prefilled with the event, without any permission on iOS 17+ and Android.
- `requestPermission()` requests write-only access on iOS 17+, and read and write access on Android.
- `addEvents(events)` saves several events at once to the default calendar, without any UI, and returns their identifiers.
- Event fields: `title`, `startDate`, `endDate`, `allDay`, `location`, `notes` and `url`.
- Error codes: `E_BUSY`, `E_PERMISSION_DENIED`, `E_NO_VIEW_CONTROLLER`, `E_NO_ACTIVITY`, `E_NO_CALENDAR_APP`, `E_NO_CALENDAR` and `E_SAVE_FAILED`.

[0.3.0]: https://github.com/yanioulhadj/react-native-add-to-calendar/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/yanioulhadj/react-native-add-to-calendar/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/yanioulhadj/react-native-add-to-calendar/releases/tag/v0.1.0
