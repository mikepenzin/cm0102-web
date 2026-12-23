// What the page hands to the Install screen (web/install.js, loader.js installPart).
export type Kind = 'app' | 'prompt' | 'installed' | 'ios-safari' | 'ios-chrome' | 'ios-other' | 'in-app' | 'mac-safari'
  | 'android-firefox' | 'android' | 'chrome' | 'firefox-windows' | 'none';
export interface How { kind: Kind; ipad: boolean; version: number }       // version: Safari's, 0 when it does not say
export interface Saves { saves: number; older: number; sets: number }     // in this browser's storage
export interface InstallPart {
  now(): How;
  onChange(fn: () => void): () => void;        // the browser can ask now, or the app was installed
  ask(): Promise<void>;                        // the browser's own question
  playing(): boolean;                          // a game is in play: what was done since its last save is in no file
  readonly host: string;
  saves(): Promise<Saves | null>;              // null: the storage did not answer
  size(): Promise<string | null>;              // the game files: '467 MB'
  downloadAll(): Promise<string[]>;            // what is missing from the zip and why, as sentences; none: all is in it
}
