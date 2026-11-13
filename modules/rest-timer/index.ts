import { NativeModule, requireOptionalNativeModule } from 'expo';

export type NativeTimerState = {
  restStartedAt: number | null;
  pausedElapsedMs: number;
  updatedAt: number;
};

export type ShowOptions = NativeTimerState & {
  runningTitle: string;
  pausedTitle: string;
  body: string;
};

type Events = {
  /** A notification button (pause/resume, Reset) changed the timer. */
  onAction: (state: NativeTimerState) => void;
};

declare class RestTimerNativeModule extends NativeModule<Events> {
  show(options: ShowOptions): void;
  hide(): void;
  getState(): NativeTimerState | null;
}

/** Android rest-timer notification. null in Expo Go and on iOS, where there is no native module. */
export const RestTimer = requireOptionalNativeModule<RestTimerNativeModule>('RestTimer');
