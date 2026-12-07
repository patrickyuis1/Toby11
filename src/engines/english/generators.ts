// Word Power & Grammar generators (KS2 spelling lists and Year 5 grammar).
// Misspellings are hand-written (never produced by rules) so a "wrong" option is never a real word.
import { GenerationError, textKey, textOpt, type GeneratorDef } from '../generatorTypes';

// correct | four plausible misspellings. Year 3/4 list first, then Year 5/6.
const SPELL_34 = [
  'accident|acident|accidant|axident|acsident',
  'actually|actualy|acshually|actuly|actaully',
  'believe|beleive|belive|beleave|bileive',
  'business|buisness|bisness|busness|bussiness',
  'calendar|calender|calandar|callendar|calindar',
  'caught|cought|caugt|cort|caut',
  'centre|centr|sentre|centere|cenetre',
  'different|diffrent|diferent|differant|difrent',
  'disappear|dissapear|disapear|dissappear|disapeer',
  'February|Febuary|Febrary|Febraury|Feburary',
  'favourite|favorit|faverite|favouret|favourate',
  'grammar|grammer|gramar|grammor|grammur',
  'guard|gaurd|gard|guared|guarde',
  'height|hieght|hight|heigth|heighte',
  'imagine|imajine|imagin|immagine|imagene',
  'island|iland|ilsand|islend|eyeland',
  'knowledge|knowlege|nowledge|knolledge|knowladge',
  'library|libary|liberry|librery|libbrary',
  'minute|minit|minnute|minut|mineute',
  'naughty|norty|naughtey|nauty|noughty',
  'often|offen|ofen|oftin|offten',
  'peculiar|peculier|pecular|peculliar|piculiar',
  'probably|probaly|probabley|probly|proberbly',
  'separate|seperate|separete|seprate|sepperate',
  'surprise|suprise|surprize|serprise|surpise',
  'therefore|therfore|therefor|thereforr|thairfore',
  'though|thow|thogh|thouh|thoughe',
  'women|wimmin|womin|wemen|wimen',
];
const SPELL_56 = [
  'accommodate|accomodate|acommodate|accommadate|acomodate',
  'achieve|acheive|achive|acheeve|achieeve',
  'ancient|anceint|ancent|anshent|anciant',
  'awkward|awkard|awkwerd|aukward|awkwood',
  'committee|comittee|commitee|committe|comitee',
  'conscience|consience|concience|conscence|conshience',
  'definite|definate|defenite|definit|defanite',
  'desperate|desparate|desprate|desperat|despirate',
  'embarrass|embarass|embarras|embaress|emberrass',
  'environment|enviroment|envirnment|environmint|envirament',
  'especially|expecially|especialy|espeshally|especialey',
  'exaggerate|exagerate|exaggarate|exxagerate|exagarate',
  'familiar|familar|famillar|familier|fammiliar',
  'foreign|foriegn|forein|forreign|foregn',
  'government|goverment|governmant|govermant|guvernment',
  'immediately|immediatly|imediately|immeadiately|immediatley',
  'marvellous|marvelluos|marvelus|marvellos|marvellious',
  'mischievous|mischievious|mischevous|mischivous|mischeivous',
  'necessary|neccessary|necesary|neccesary|nessesary',
  'neighbour|nieghbour|neighbur|naybour|neihgbour',
  'nuisance|nusiance|nuisence|newsance|nuisanse',
  'queue|queeu|queu|qeue|cueue',
  'recommend|recomend|reccommend|reccomend|recommand',
  'rhythm|rythm|rhythym|rhytm|rithm',
  'secretary|secretery|secratary|secetary|secritary',
  'sincere|sinsere|sincear|sinceer|sinceere',
  'temperature|temprature|temperture|tempreture|temparature',
  'twelfth|twelth|twelvth|twelveth|tweltf',
  'vegetable|vegtable|vegatable|vegetabel|vegitable',
  'yacht|yatch|yaht|yot|yatcht',
];

const spelling: GeneratorDef = {
  key: 'english.spelling',
  subject: 'english',
  subTopic: 'english.spelling',
  questionType: 'Spelling',
  minStage: 1,
  targetSeconds: 25,
  optionKey: (o) => (o.kind === 'text' ? o.text : ''),
  make(rng, d) {
    const list = d === 1 ? SPELL_34 : d === 2 ? [...SPELL_34, ...SPELL_56] : SPELL_56;
    const [correct, ...wrong] = rng.pick(list).split('|');
    if (wrong.length !== 4) throw new GenerationError('bad spelling row');
    return {
      prompt: 'Which spelling is correct?',
      correct: textOpt(correct),
      distractors: wrong.map(textOpt),
      clue: 'Say the word slowly in syllables. Which one LOOKS right too?',
      workedSolution: [`The correct spelling is "${correct}".`, `Tip: write it in syllables and spot the tricky part (e.g. double letters or silent letters).`],
    };
  },
};

// ------------------------------------------------------------------ word classes
const ADJ = ['curious', 'enormous', 'sleepy', 'brave', 'tiny', 'ancient', 'muddy', 'cheerful'];
const NOUN = ['fox', 'giant', 'explorer', 'robot', 'dragon', 'puppy', 'pirate', 'knight'];
const VERB = ['crept', 'wandered', 'raced', 'tiptoed', 'scrambled', 'marched', 'climbed', 'hurried'];
const ADV = ['quietly', 'nervously', 'quickly', 'slowly', 'proudly', 'carefully', 'happily', 'bravely'];
const PREP = ['across', 'under', 'through', 'towards', 'over', 'behind', 'around', 'beside'];
const PLACE = ['hill', 'bridge', 'forest', 'river', 'castle', 'gate', 'field', 'wall'];
const CLASS_HELP: Record<string, string> = {
  adjective: 'An adjective describes a noun (what is it like?).',
  noun: 'A noun is a person, place, animal or thing.',
  verb: 'A verb is an action or "doing" word.',
  adverb: 'An adverb tells you HOW, WHEN or WHERE an action happens. Many end in -ly.',
  preposition: 'A preposition shows where something is in relation to something else (under, over, across…).',
};

const wordClass: GeneratorDef = {
  key: 'english.word-class',
  subject: 'english',
  subTopic: 'english.grammar',
  questionType: 'Word Classes',
  minStage: 1,
  targetSeconds: 30,
  optionKey: textKey,
  make(rng) {
    const w = { adjective: rng.pick(ADJ), noun: rng.pick(NOUN), verb: rng.pick(VERB), adverb: rng.pick(ADV), preposition: rng.pick(PREP) };
    const place = rng.pick(PLACE);
    const sentence = `The ${w.adjective} ${w.noun} ${w.verb} ${w.adverb} ${w.preposition} the ${place}.`;
    const cls = rng.pick(Object.keys(w)) as keyof typeof w;
    return {
      prompt: `Which word in this sentence is ${cls === 'adjective' || cls === 'adverb' ? 'an' : 'a'} ${cls.toUpperCase()}? "${sentence}"`,
      correct: textOpt(w[cls]),
      distractors: (Object.keys(w) as Array<keyof typeof w>).filter((k) => k !== cls).map((k) => textOpt(w[k])),
      clue: CLASS_HELP[cls],
      workedSolution: [CLASS_HELP[cls], `In this sentence, "${w[cls]}" is the ${cls}.`, `(${w.adjective} = adjective, ${w.noun} = noun, ${w.verb} = verb, ${w.adverb} = adverb, ${w.preposition} = preposition.)`],
    };
  },
};

// ------------------------------------------------------------------ verb forms & tense
// base | -s form | past | -ing | past participle | object phrase ({p} = possessive)
const VERBS = [
  'go|goes|went|going|gone|to the park',
  'eat|eats|ate|eating|eaten|an apple',
  'write|writes|wrote|writing|written|a letter to {p} cousin',
  'swim|swims|swam|swimming|swum|in the lake',
  'take|takes|took|taking|taken|the bus to school',
  'see|sees|saw|seeing|seen|a fox in the garden',
  'choose|chooses|chose|choosing|chosen|a book from the library',
  'sing|sings|sang|singing|sung|a song in the choir',
  'throw|throws|threw|throwing|thrown|the ball to {p} dog',
  'ride|rides|rode|riding|ridden|{p} bike to the shops',
  'give|gives|gave|giving|given|the rabbit some carrots',
  'speak|speaks|spoke|speaking|spoken|to {p} teacher',
  'draw|draws|drew|drawing|drawn|a map of the island',
];
const PEOPLE: Array<[string, string]> = [['Mia', 'her'], ['Sam', 'his'], ['Priya', 'her'], ['Leo', 'his'], ['Grace', 'her'], ['Omar', 'his']];

const verbForms: GeneratorDef = {
  key: 'english.verb-forms',
  subject: 'english',
  subTopic: 'english.grammar',
  questionType: 'Verb Tense',
  minStage: 1,
  targetSeconds: 25,
  optionKey: textKey,
  make(rng, d) {
    const [base, s3, past, ing, pp, objRaw] = rng.pick(VERBS).split('|');
    const [name, pos] = rng.pick(PEOPLE);
    const obj = objRaw.replace('{p}', pos);
    const frames = [
      { pre: `Yesterday, ${name}`, post: obj, ans: past, why: '"Yesterday" means it has already happened, so we use the simple past tense.' },
      { pre: `Every Saturday, ${name}`, post: obj, ans: s3, why: '"Every Saturday" means it happens regularly, so we use the present tense. With one person (he/she) we add -s or -es.' },
      { pre: `Right now, ${name} is`, post: obj, ans: ing, why: '"is" + an -ing verb shows something happening right now (present progressive).' },
      { pre: `${name} has already`, post: obj, ans: pp, why: '"has" + the past participle makes the present perfect tense.' },
      { pre: `Tomorrow, ${name} will`, post: obj, ans: base, why: '"will" is followed by the base form of the verb.' },
    ];
    const f = d === 1 ? rng.pick(frames.slice(0, 3)) : rng.pick(frames);
    const opts = [base, s3, past, ing, pp];
    if (new Set(opts).size !== 5) throw new GenerationError('ambiguous forms');
    return {
      prompt: `Choose the word that best completes the sentence: "${f.pre} ___ ${f.post}."`,
      correct: textOpt(f.ans),
      distractors: opts.filter((o) => o !== f.ans).map(textOpt),
      clue: 'Look at the time word or the helping verb just before the gap.',
      workedSolution: [f.why, `"${f.pre} ${f.ans} ${f.post}."`],
    };
  },
};

// ------------------------------------------------------------------ Year 5: modal verbs
const MODALS = ['might', 'could', 'should', 'will', 'must', 'may'];
const TASKS = ['visit the museum', 'finish the jigsaw', 'paint the fence', 'tidy the bedroom', 'bake some bread', 'plant the seeds'];

const modalVerb: GeneratorDef = {
  key: 'english.modal',
  subject: 'english',
  subTopic: 'english.grammar',
  questionType: 'Modal Verbs',
  minStage: 1,
  targetSeconds: 25,
  optionKey: textKey,
  make(rng) {
    const modal = rng.pick(MODALS);
    const [name] = rng.pick(PEOPLE);
    const task = rng.pick(TASKS);
    const [verb, ...rest] = task.split(' ');
    const noun = rest[rest.length - 1];
    const when = rng.pick(['tomorrow', 'later', 'today']);
    return {
      prompt: `Which word is the MODAL VERB in this sentence? "${name} ${modal} ${task} ${when}."`,
      correct: textOpt(modal),
      distractors: [name, verb, noun, when].map(textOpt),
      clue: 'A modal verb shows how likely or possible something is (can, could, might, will, must…).',
      workedSolution: ['Modal verbs (can, could, may, might, will, would, shall, should, must) go before a main verb and show possibility or certainty.', `Here "${modal}" goes before "${verb}", so "${modal}" is the modal verb.`],
    };
  },
};

export const ENGLISH_GENERATORS: GeneratorDef[] = [spelling, wordClass, verbForms, modalVerb];
