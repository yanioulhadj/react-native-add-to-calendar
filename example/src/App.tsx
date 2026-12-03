import { useState } from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';
import { presentEventEditor } from 'react-native-add-to-calendar';

export default function App() {
  const [status, setStatus] = useState('');

  const addEvent = async () => {
    const start = new Date(Date.now() + 60 * 60 * 1000);
    try {
      const result = await presentEventEditor({
        title: 'Coffee with Alex',
        startDate: start,
        endDate: new Date(start.getTime() + 30 * 60 * 1000),
        location: 'Café de Flore, Paris',
        notes: 'Talk about the new project',
        url: 'https://github.com/yanioulhadj/react-native-add-to-calendar',
      });
      setStatus(JSON.stringify(result));
    } catch (error) {
      setStatus(String(error));
    }
  };

  return (
    <View style={styles.container}>
      <Button title="Add event" onPress={addEvent} />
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
