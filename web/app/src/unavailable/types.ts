// What web/unavailable.js gives, as the screen reads it.
export interface Injury { kind: number; light: boolean; days: number }
export interface Ban { matches?: number; days?: number; starts: number; scope: string; reason: string; amount: number }
export interface Player { row: number; name: string; pos: string }
export interface Club { id: number; name: string; injured: (Player & Injury)[]; banned: (Player & Ban)[] | null }
export interface Match { club: number; home: boolean; comp: string; days: number }
export interface Side { manager: string; own: Club | null; match: Match | null; other: Club | null }
export interface TimeLeft { unit: string; n?: number }

// What the screen is opened for: the save that is open in Squad Hub (savedit.js SaveGame).
export interface Opened { game: object }
