// What the page hands to the poll's window (web/poll.js).
export type Answers = Record<string, string>;                      // question id -> answer id
export interface Question { id: string; text: string; answers: { id: string; text: string }[] }
export interface Poll { id: string; intro: string; sent: boolean; questions: Question[] }     // in the player's language
export type Sent = 'sent' | 'closed' | 'many' | 'failed';
export interface PollPart {
  now(): Poll | null;                                  // null: none is open to this player
  asked(id: string, answers: Answers): string[];       // the questions these answers leave, by id
  draft(id: string): Answers;                          // what was chosen and not sent in this visit
  onChange(f: () => void): () => void;                 // the account, or the release, changed
  send(id: string, answers: Answers): Promise<Sent>;
}
