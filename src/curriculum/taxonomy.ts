import type { Stage, Subject, SubTopicId } from '../types';

export interface SubTopicDef {
  id: SubTopicId;
  subject: Subject;
  label: string;
  /** Lowest stage at which the topic is introduced in daily plans. */
  minStage: Stage;
  /** A real-world activity a parent can do away from the screen. */
  offlineTip: string;
  /** What usually goes wrong, used by the coaching engine. */
  commonSlip: string;
}

export interface SubjectDef {
  id: Subject;
  label: string;
  short: string;
  kidName: string;
  colour: string; // tailwind colour family
  emoji: string;
}

export const SUBJECTS: SubjectDef[] = [
  { id: 'maths', label: 'Mathematics', short: 'Maths', kidName: 'Number Peaks', colour: 'sky', emoji: '🔢' },
  { id: 'english', label: 'English', short: 'English', kidName: 'Story Forest', colour: 'emerald', emoji: '📖' },
  { id: 'vr', label: 'Verbal Reasoning', short: 'VR', kidName: 'Word Caves', colour: 'amber', emoji: '🔤' },
  { id: 'nvr', label: 'Non-Verbal Reasoning', short: 'NVR', kidName: 'Shape Canyon', colour: 'violet', emoji: '🔷' },
  { id: 'explorer', label: 'Explorer Challenge (KS2)', short: 'Explorer', kidName: 'Discovery Coast', colour: 'orange', emoji: '🌍' },
];

export const subjectDef = (s: Subject): SubjectDef => SUBJECTS.find((d) => d.id === s) ?? SUBJECTS[0];

const m = (id: string, label: string, minStage: Stage, offlineTip: string, commonSlip: string): SubTopicDef => ({
  id: `maths.${id}`,
  subject: 'maths',
  label,
  minStage,
  offlineTip,
  commonSlip,
});
const e = (id: string, label: string, minStage: Stage, offlineTip: string, commonSlip: string): SubTopicDef => ({
  id: `english.${id}`,
  subject: 'english',
  label,
  minStage,
  offlineTip,
  commonSlip,
});
const v = (id: string, label: string, minStage: Stage, offlineTip: string, commonSlip: string): SubTopicDef => ({
  id: `vr.${id}`,
  subject: 'vr',
  label,
  minStage,
  offlineTip,
  commonSlip,
});
const n = (id: string, label: string, minStage: Stage, offlineTip: string, commonSlip: string): SubTopicDef => ({
  id: `nvr.${id}`,
  subject: 'nvr',
  label,
  minStage,
  offlineTip,
  commonSlip,
});

export const SUB_TOPICS: SubTopicDef[] = [
  // ---- Mathematics ----
  m('place-value', 'Number & Place Value', 1, 'Read car number plates or house numbers aloud and ask "what is the 3 worth?".', 'mixing up the value of a digit with the digit itself'),
  m('arithmetic', 'Mental & Written Arithmetic', 1, 'Play "shop": add up two or three prices at the supermarket before reaching the till.', 'carrying and borrowing errors'),
  m('fdp', 'Fractions, Decimals & Percentages', 1, 'Split a recipe, a pizza or pocket money into halves, thirds and fifths together.', 'finding one part but forgetting to multiply for several parts'),
  m('ratio', 'Ratio & Proportion', 2, 'Make squash or a recipe for 2 people, then scale it for 6.', 'adding instead of scaling'),
  m('algebra', 'Algebra & Missing Numbers', 1, 'Ask "I think of a number, add 7 and get 20. What was it?" on car journeys.', 'doing the operation forwards instead of undoing it'),
  m('measurement', 'Measurement & Time', 1, 'Read bus or train timetables and work out journey lengths; weigh ingredients.', 'treating time as base 10 (e.g. 1:50 + 20 minutes = 1:70)'),
  m('geometry', 'Geometry: Angles, Area, Perimeter & Coordinates', 1, 'Measure the perimeter of a room with a tape measure; spot right angles around the house.', 'confusing area with perimeter'),
  m('data', 'Data Handling & Word Problems', 1, 'Make a tally chart of car colours passing the window, then ask questions about it.', 'missing a step in a multi-step problem'),

  // ---- English ----
  e('comp-literal', 'Comprehension: Finding Facts', 1, 'Read a short article together and ask "where does it say that?" questions.', 'answering from memory instead of checking the text'),
  e('comp-inference', 'Comprehension: Inference', 1, 'While reading a bedtime story ask "how do you think she feels, and how do you know?".', 'choosing an answer that is true but not supported by the text'),
  e('comp-vocab', 'Comprehension: Vocabulary in Context', 1, 'Collect one "word of the day" from a book and use it at dinner.', 'picking the common meaning instead of the meaning in the sentence'),
  e('spelling', 'Spelling', 1, 'Play "spot the mistake" with a few deliberately misspelt words on a shopping list.', 'sound-spelling for tricky patterns (-cial, -tion, ie/ei)'),
  e('punctuation', 'Punctuation', 1, 'Read a paragraph aloud with and without pauses and talk about where commas go.', 'missing apostrophes and speech marks'),
  e('grammar', 'Grammar', 1, 'Spot verbs and adjectives in a comic strip.', 'tense and subject-verb agreement slips'),
  e('synonyms-antonyms', 'Synonyms & Antonyms', 1, 'Play "say it another way": take turns finding a different word with the same meaning.', 'confusing similar-looking words'),
  e('comp-prediction', 'Comprehension: Prediction', 1, 'Pause a bedtime story at a cliffhanger: "what happens next, and what is your clue?".', 'guessing without a clue from the text'),
  e('cloze', 'Cloze Passages', 2, 'Cover a word in a sentence and guess what fits.', 'choosing a word that sounds right but breaks the grammar'),

  // ---- Verbal Reasoning (GL 21 types) ----
  v('insert-letter', 'Insert a Letter', 1, 'Write two words with a gap and find one letter that finishes both.', 'only checking one of the two words'),
  v('two-odd-ones', 'Two Odd Ones Out', 1, 'Name three animals and two vehicles: which two do not belong?', 'stopping after spotting just one odd word'),
  v('related-words', 'Related Words', 1, 'Play "which word goes with these?" using groups like fruit or tools.', 'linking words by sound instead of meaning'),
  v('closest-meaning', 'Closest Meaning', 1, 'Use a children\'s thesaurus to find three ways to say "big".', 'confusing similar-looking words'),
  v('hidden-word', 'Hidden Word', 1, 'Hunt for four-letter words hidden across two words on road signs.', 'looking only inside one word'),
  v('missing-word', 'Missing Word', 2, 'Hide three letters of a word in a sentence and ask which word fits.', 'not re-reading the full sentence'),
  v('letters-for-numbers', 'Letters for Numbers', 2, 'Turn sums into codes: "if A=2 and B=5, what is A×B?".', 'doing the sum but picking the wrong letter'),
  v('move-letter', 'Move a Letter', 2, 'With letter tiles, move one letter from one word to another to make two new words.', 'forgetting that both new words must be real'),
  v('letter-series', 'Letter Series', 1, 'Write the alphabet on a strip and count jumps between letters.', 'miscounting the jump, especially past Z'),
  v('word-connections', 'Word Connections', 1, 'Pair words by type: hand is to glove as foot is to…?', 'choosing a related word with the wrong relationship'),
  v('number-series', 'Number Series', 1, 'Count in 3s, 4s and 7s on walks; spot growing and shrinking patterns.', 'missing a two-step pattern'),
  v('compound-words', 'Compound Words', 1, 'Play "word glue": stick two small words together (sun + flower).', 'joining words that make a non-word'),
  v('make-a-word', 'Make a Word', 3, 'Build words from letters taken from two other words.', 'not tracking which letters were used'),
  v('letter-connections', 'Letter Connections', 2, 'Use an alphabet strip to see how pairs of letters move.', 'tracking one letter of the pair but not the other'),
  v('reading-information', 'Reading Information (Logic)', 2, 'Make up "who sits where" puzzles at the dinner table.', 'not writing the facts down'),
  v('opposite-meaning', 'Opposite Meaning', 1, 'Play opposites ping-pong: "ancient!" "modern!".', 'picking a related word rather than an opposite'),
  v('complete-the-sum', 'Complete the Sum', 2, 'Balance number sentences: 6 × 4 = 30 − ?', 'working out only one side'),
  v('related-numbers', 'Related Numbers', 2, 'Spot the rule linking three numbers in a group.', 'finding a rule that works for one group only'),
  v('word-number-codes', 'Word-Number Codes', 3, 'Make secret codes where each letter of a word is a number.', 'losing track of which code is which word'),
  v('complete-the-word', 'Complete the Word', 2, 'Fill the gap in a word with a smaller three-letter word.', 'trying letters instead of whole words'),
  v('same-meaning', 'Same Meaning (Two Groups)', 2, 'Find words that mean the same in two different senses (e.g. "bark").', 'only considering one meaning of a word'),

  // ---- Non-Verbal Reasoning ----
  n('odd-one-out', 'Odd One Out', 1, 'Lay out five Lego bricks where one is different in a hidden way; ask why.', 'spotting a difference that several shapes share'),
  n('analogies', 'Analogies', 1, 'Act out "this changes to that" with toys: turn, flip, colour.', 'copying only one of the changes'),
  n('matrices', 'Matrices (Grids)', 1, 'Make a 3×3 grid of coins or counters with a row and column rule.', 'checking rows but not columns'),
  n('sequences', 'Sequences', 1, 'Rotate a toy a quarter turn each step and predict the next position.', 'tracking one changing element but not another'),
  n('codes', 'Code Breaking', 2, 'Invent symbols for "big/small" and "red/blue" and write codes for toys.', 'matching the wrong letter to the wrong feature'),
  n('rotations-reflections', 'Rotations & Reflections', 1, 'Use a hand mirror on drawings and compare with turning the paper.', 'confusing a turn with a flip'),
  n('cubes-nets', '2D-to-3D Nets & Cubes', 2, 'Cut open a cereal box and fold it back; draw symbols on the faces.', 'showing two opposite faces at once'),
  n('hidden-shapes', 'Hidden Shapes', 2, 'Find shapes hidden in tiled floors or window frames.', 'accepting a shape that has been turned or flipped'),
];

const x = (id: string, label: string, minStage: Stage, offlineTip: string, commonSlip: string): SubTopicDef => ({
  id: `explorer.${id}`,
  subject: 'explorer',
  label,
  minStage,
  offlineTip,
  commonSlip,
});

SUB_TOPICS.push(
  // ---- Explorer Challenge: broader Year 5 KS2 knowledge applied to unfamiliar questions ----
  x('science', 'Science Thinking', 1, 'Do a kitchen experiment (which objects float? what dissolves?) and ask "what do you predict, and why?".', 'remembering a fact but not applying it to a new situation'),
  x('geography', 'Maps, Places & Compass', 1, 'Use a real map on a walk: find north, follow grid references and name the landmarks.', 'mixing up east and west, or reading grid references the wrong way round'),
  x('history', 'History & Timelines', 1, 'Make a family timeline with dates, then add events like the Moon landing.', 'muddling the order of events or the count between dates'),
  x('sources', 'Reading Sources & Diagrams', 1, 'Look at a bus timetable, a weather chart or a museum sign together and ask questions about it.', 'answering from what you already know instead of what the source shows'),
);

const byId = new Map(SUB_TOPICS.map((t) => [t.id, t]));

export const subTopicDef = (id: SubTopicId): SubTopicDef | undefined => byId.get(id);

export const subTopicLabel = (id: SubTopicId): string => byId.get(id)?.label ?? id;

export const subTopicsFor = (subject: Subject, stage?: Stage): SubTopicDef[] =>
  SUB_TOPICS.filter((t) => t.subject === subject && (stage === undefined || t.minStage <= stage));

export const isValidSubTopic = (id: string): boolean => byId.has(id);

export const STAGES: Array<{ id: Stage; label: string; short: string; description: string }> = [
  {
    id: 1,
    label: 'Stage 1 — Year 4 Foundation',
    short: 'Year 4 Foundation',
    description: 'Untimed, gentle pacing, visual hints on. Core KS2 skills and a friendly introduction to VR and NVR.',
  },
  {
    id: 2,
    label: 'Stage 2 — Year 5 Core Builder',
    short: 'Year 5 Core Builder',
    description: 'All 21 VR types, multi-step word problems, gentle pacing indicators.',
  },
  {
    id: 3,
    label: 'Stage 3 — Year 6 AGSB Exam Ready',
    short: 'Year 6 Exam Ready',
    description: 'Strict GL multiple-choice timing, 45–50 minute mock papers, A–E answer sheet mode and speed benchmarks.',
  },
];

/** Weekly rotation for the Core Skill Focus block (0 = Sunday). */
export const WEEKLY_ROTATION: Subject[] = ['nvr', 'maths', 'english', 'vr', 'nvr', 'maths', 'vr'];
