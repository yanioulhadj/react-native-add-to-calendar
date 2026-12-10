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

export interface Spec extends TurboModule {
  presentEventEditor(event: NativeEvent): Promise<NativeEditorResult>;
  requestPermission(access: string): Promise<string>;
  addEvents(events: NativeEvent[]): Promise<string[]>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('AddToCalendar');
