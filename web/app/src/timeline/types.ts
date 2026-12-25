// What web/story.js gives, as far as the timeline reads it; story.js has it in words.
export interface Named { id: number; name: string }
export interface StorySeason {
  ref: unknown;                                                          // the season of the screen's own source: its Review button gives it back
  key: string; year: number; called: string; half: 1 | 2 | null; club: Named; comp: Named; pos: number; champion: boolean;
  won: (Named & { league: boolean })[];
}
export interface Event { kind: string }
export type Stop = StorySeason & { gap?: undefined; look: 'gold' | 'cup' | 'plain' | 'quiet'; events: Event[] };
export interface Gap { gap: true; key: string; label: string }
export interface Chapter { club: Named; from: number; to: number; stops: (Stop | Gap)[] }
export interface Story { name: string; chapters: Chapter[]; stops: (Stop | Gap)[] }
export interface Running { called: string; club: Named }
export type Kind = 'pdf' | 'picture';
// web/storyfile.js, fetched when a file is asked for.
export interface StoryFiles {
  makeFile(kind: Kind, story: Story, how: { art: unknown; light: boolean; signal: AbortSignal }): Promise<File>;
  saveFile(file: File): void;
  shareFile(file: File): Promise<boolean>;                               // false: the browser wants another press
}
export interface StoryPart {
  light(): boolean;                                                      // an iPhone or iPad with the game running: little memory is left
  files(): Promise<StoryFiles>;
}
