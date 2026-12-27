// The site's polls (web/README.md, "Polls"): the questions, for the page (poll.js) and the server (polls.mjs) alike. A next poll
// is a new entry here, on top, and its key in features.js with everyone: true: the owner opens it on his day, and closes it, on the
// admin page's Early access tab. No other code.
// id: names its counts in the store and this browser's mark; never used again. key: its feature. until: the day it closes by itself
// (YYYY-MM-DD, 00:00 UTC), or null. card: the one line on the card. last: true on an answer: the questions after it are not
// asked. cross: pairs of questions whose answers are also counted together. The ids are stored, so an entry that has been out
// keeps them; title, card, intro and text are English texts of the page, translated in the tables (skill web-languages).
export const POLLS = [
  { id: '2026-12-online-worlds', key: 'poll-online-worlds', until: null,
    title: 'One world, many managers. Would you play?',
    card: 'Three short questions about online worlds in CM 01/02.',
    intro: "We're thinking about online worlds in CM 01/02: a server that's always there, each player with their own club, playing over several seasons. Nothing is decided yet. Tell us what you'd like!",
    questions: [
      { id: 'join', text: 'Would you join?', answers: [
        { id: 'anyone', text: 'Yes, with players from everywhere' },
        { id: 'friends', text: 'Yes, but only with my friends' },
        { id: 'maybe', text: 'Maybe, it depends on the time it takes' },
        { id: 'alone', text: 'No, I prefer to play alone', last: true }] },
      { id: 'pace', text: 'What pace suits you?', answers: [
        { id: 'evenings', text: 'Everyone online together, on fixed evenings' },
        { id: 'several', text: 'A few matches a day, each plays when they can' },
        { id: 'daily', text: 'One match day a day' },
        { id: 'weekly', text: 'One match day a week' }] },
      { id: 'seasons', text: 'How many seasons should a world last?', answers: [
        { id: 'one', text: 'One' },
        { id: 'three', text: 'Three' },
        { id: 'five', text: 'Five or more' },
        { id: 'endless', text: 'It should never end' }] },
    ],
    cross: [['join', 'pace']] },
];

// Whether its own end has not come. Whether it is open to this player is early.js's (page) and early.mjs's (server) to say.
export const isOn = (poll, day = new Date().toISOString().slice(0, 10)) => !poll.until || day < poll.until;

// The questions asked with these answers ({ question: answer }): up to the first one answered with a last.
export function askedOf(poll, answers = {}) {
  const at = poll.questions.findIndex((q) => q.answers.some((a) => a.last && a.id === answers[q.id]));
  return at < 0 ? poll.questions : poll.questions.slice(0, at + 1);
}
