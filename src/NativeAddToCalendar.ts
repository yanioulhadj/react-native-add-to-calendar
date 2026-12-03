import { TurboModuleRegistry, type TurboModule } from 'react-native';

type NativeEvent = {
  title: string;
  startDate: number;
  endDate: number;
  allDay?: boolean;
  location?: string;
  notes?: string;
  url?: string;
};

type NativeEditorResult = {
  action: string;
  eventId?: string;
};

export interface Spec extends TurboModule {
  presentEventEditor(event: NativeEvent): Promise<NativeEditorResult>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('AddToCalendar');
