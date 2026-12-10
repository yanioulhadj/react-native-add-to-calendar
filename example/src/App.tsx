import { useState } from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';
import {
  addEvents,
  getCalendars,
  presentEventEditor,
  removeEvents,
  requestPermission,
  type CalendarEvent,
} from 'react-native-add-to-calendar';

const HOUR = 60 * 60 * 1000;

function sampleEvent(title: string, inHours: number): CalendarEvent {
  const start = new Date(Date.now() + inHours * HOUR);
  return {
    title,
    startDate: start,
    endDate: new Date(start.getTime() + HOUR / 2),
    location: 'Café de Flore, Paris',
    notes: 'Talk about the new project',
    url: 'https://github.com/yanioulhadj/react-native-add-to-calendar',
    alarms: [10],
  };
}

export default function App() {
  const [status, setStatus] = useState('');
  const [savedIds, setSavedIds] = useState<string[]>([]);

  const run = (action: () => Promise<unknown>) => async () => {
    try {
      setStatus(JSON.stringify(await action()));
    } catch (error) {
      setStatus(String(error));
    }
  };

  const openEditor = run(() =>
    presentEventEditor(sampleEvent('Coffee with Alex', 1))
  );

  const saveEvents = run(async () => {
    if ((await requestPermission()) !== 'granted') {
      return 'Permission denied';
    }
    const ids = await addEvents([
      {
        ...sampleEvent('Standup', 24),
        recurrence: { frequency: 'weekly', occurrences: 4 },
      },
      { ...sampleEvent('Retrospective', 48), timeZone: 'America/New_York' },
    ]);
    setSavedIds(ids);
    return ids;
  });

  const removeSavedEvents = run(async () => {
    if ((await requestPermission({ access: 'full' })) !== 'granted') {
      return 'Permission denied';
    }
    await removeEvents(savedIds);
    setSavedIds([]);
    return { removed: savedIds };
  });

  const listCalendars = run(async () => {
    if ((await requestPermission({ access: 'full' })) !== 'granted') {
      return 'Permission denied';
    }
    return getCalendars();
  });

  const saveToLastCalendar = run(async () => {
    if ((await requestPermission({ access: 'full' })) !== 'granted') {
      return 'Permission denied';
    }
    const calendar = (await getCalendars()).at(-1);
    if (!calendar) {
      return 'No calendar';
    }
    const ids = await addEvents([sampleEvent('Lunch', 72)], {
      calendarId: calendar.id,
    });
    return { calendar: calendar.title, ids };
  });

  return (
    <View style={styles.container}>
      <Button title="Open event editor" onPress={openEditor} />
      <Button title="Add two events" onPress={saveEvents} />
      <Button title="List calendars" onPress={listCalendars} />
      <Button title="Add to last calendar" onPress={saveToLastCalendar} />
      <Button title="Remove added events" onPress={removeSavedEvents} />
      <Text testID="status">{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
});
