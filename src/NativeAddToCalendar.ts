import {
  TurboModuleRegistry,
  type CodegenTypes,
  type TurboModule,
} from 'react-native';

/** Event built by `toNativeEvent`, passed as a plain object to native code. */
type NativeEvent = CodegenTypes.UnsafeObject;

type NativeEditorResult = {
  action: string;
  eventId?: string;
};

type NativeCalendar = {
  id: string;
  title: string;
  color: string;
  account: string;
  isDefault: boolean;
};

export interface Spec extends TurboModule {
  presentEventEditor(event: NativeEvent): Promise<NativeEditorResult>;
  requestPermission(access: string): Promise<string>;
  getCalendars(): Promise<NativeCalendar[]>;
  addEvents(
    events: NativeEvent[],
    calendarId: string | null
  ): Promise<string[]>;
  removeEvents(ids: string[]): Promise<void>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('AddToCalendar');
