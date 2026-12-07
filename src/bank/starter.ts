// Original GL-style starter bank written for Toby 11+.
// None of these items are copied from published GL, Bond or CGP papers.
import type { DataTable, Difficulty, Passage, Question, Stage, SubTopicId } from '../types';
import { createRng } from '../lib/util';

export const STARTER_PAPER_ID = 'starter-pack';

export interface Item {
  id: string;
  t: SubTopicId;
  type: string;
  d: Difficulty;
  prompt: string;
  options: string[];
  answer: string;
  clue: string;
  steps: string[];
  passage?: string;
  keepOrder?: boolean;
  stage?: Stage;
  secs?: number;
  table?: DataTable;
}

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

export function build(it: Item): Question {
  const opts = it.keepOrder ? it.options : createRng(hash(it.id)).shuffle(it.options);
  const answerIndex = opts.indexOf(it.answer);
  if (answerIndex < 0 || it.options.length !== 5 || new Set(it.options).size !== 5) {
    throw new Error(`Starter item ${it.id} is malformed`);
  }
  const subject = it.t.split('.')[0] as Question['subject'];
  return {
    id: `starter:${it.id}`,
    subject,
    subTopic: it.t,
    questionType: it.type,
    difficulty: it.d,
    minStage: it.stage ?? (it.d === 3 ? 2 : 1),
    prompt: it.prompt,
    passageId: it.passage,
    table: it.table,
    options: opts.map((text) => ({ kind: 'text', text })),
    answerIndex,
    clue: it.clue,
    workedSolution: it.steps,
    sourcePaperId: STARTER_PAPER_ID,
    origin: 'starter',
    targetSeconds: it.secs ?? ((subject === 'english' || subject === 'explorer') && it.passage ? 45 : 35),
  };
}

export const STARTER_PASSAGES: Passage[] = [
  {
    id: 'passage-gale',
    title: 'The Night of the Gale',
    sourcePaperId: STARTER_PAPER_ID,
    text: `Grandpa Albert had kept the lighthouse on Gull Rock for thirty-one years, and in all that time he had never seen the sea so furious. Waves the size of houses hurled themselves at the cliffs, and the wind howled around the tower like a hungry wolf.

Finn pressed his nose against the cold glass. Far below, a small fishing boat was battling to reach the harbour. Its tiny light bobbed up and down, vanishing and reappearing between the waves.

"Is the lamp working, Grandpa?" Finn asked anxiously.

Albert did not answer at once. He climbed the spiral stairs two at a time, his boots clanging on the iron steps. When Finn caught up with him, the old man was polishing the great lens with his sleeve, muttering under his breath.

"Salt," he said at last. "The spray has crusted the glass. The beam can hardly get through."

Together they scrubbed until their arms ached. Slowly the beam grew brighter, sweeping across the black water like a giant's arm. Below them, the little boat turned, steadied, and began to follow the light towards safety.

Albert let out a long breath and ruffled Finn's hair. "Thirty-one years," he murmured, "and I've never been so glad of a helper."`,
  },
  {
    id: 'passage-hedgehogs',
    title: 'Hedgehogs in Your Garden',
    sourcePaperId: STARTER_PAPER_ID,
    text: `Hedgehogs are small, spiny mammals that can be found in gardens, parks and hedgerows across Britain. An adult hedgehog has between five and seven thousand spines, which are actually stiff, hollow hairs. When it feels threatened, a hedgehog rolls into a tight ball so that only its spines are showing.

Hedgehogs are nocturnal, which means they sleep during the day and come out at night to feed. Their favourite foods are beetles, caterpillars and earthworms, which is why gardeners often think of them as helpful visitors. In a single night, a hedgehog may travel up to two kilometres searching for food.

From around November to March, when food is scarce, hedgehogs hibernate. They build nests of dry leaves under hedges or log piles, and their body temperature drops dramatically to save energy.

Sadly, the number of hedgehogs in Britain has fallen sharply in recent years. You can help by leaving a small gap at the bottom of your garden fence, so that hedgehogs can move freely between gardens, and by checking bonfire piles before lighting them.`,
  },
];

const ITEMS: Item[] = [
  // ======================= MATHS =======================
  { id: 'm01', t: 'maths.place-value', type: 'Place Value', d: 1, prompt: 'Which number is made of 4 thousands, 6 tens and 2 ones?', options: ['462', '4,062', '4,602', '40,062', '4,620'], answer: '4,062', clue: 'There are no hundreds, so the hundreds column needs a 0.', steps: ['Write the columns: thousands, hundreds, tens, ones.', '4 thousands, 0 hundreds, 6 tens, 2 ones.', 'That makes 4,062.'] },
  { id: 'm02', t: 'maths.place-value', type: 'Decimals', d: 2, prompt: 'Which of these numbers is the largest?', options: ['0.7', '0.65', '0.079', '0.69', '0.609'], answer: '0.7', clue: 'Compare the tenths digit first.', steps: ['Look at the tenths (first digit after the point): 7, 6, 0, 6, 6.', '0.7 has 7 tenths, more than any other.', 'So 0.7 is the largest, even though it has fewer digits.'] },
  { id: 'm03', t: 'maths.place-value', type: 'Rounding', d: 1, prompt: 'What is 3,456 rounded to the nearest thousand?', options: ['3,000', '4,000', '3,500', '3,400', '3,460'], answer: '3,000', clue: 'Is it closer to 3,000 or 4,000?', steps: ['3,456 is between 3,000 and 4,000.', 'Look at the hundreds digit: 4, which is less than 5.', 'So round down to 3,000.'] },
  { id: 'm04', t: 'maths.arithmetic', type: 'Addition', d: 1, prompt: 'What is 348 + 275?', options: ['613', '623', '523', '633', '6,113'], answer: '623', clue: 'Add the ones, then tens, then hundreds. Remember to carry.', steps: ['Ones: 8 + 5 = 13. Write 3, carry 1.', 'Tens: 4 + 7 + 1 = 12. Write 2, carry 1.', 'Hundreds: 3 + 2 + 1 = 6. Answer: 623.'] },
  { id: 'm05', t: 'maths.arithmetic', type: 'Subtraction', d: 2, prompt: 'What is 1,000 − 368?', options: ['632', '742', '642', '668', '732'], answer: '632', clue: 'Count on from 368 to 1,000.', steps: ['From 368 to 400 is 32.', 'From 400 to 1,000 is 600.', '32 + 600 = 632.'] },
  { id: 'm06', t: 'maths.arithmetic', type: 'Multiplication', d: 2, prompt: 'What is 46 × 7?', options: ['282', '312', '322', '332', '352'], answer: '322', clue: 'Do 40 × 7 and 6 × 7 separately.', steps: ['40 × 7 = 280.', '6 × 7 = 42.', '280 + 42 = 322.'] },
  { id: 'm07', t: 'maths.arithmetic', type: 'Number Facts', d: 1, prompt: 'Which calculation gives the answer 48?', options: ['6 × 7', '96 ÷ 3', '8 × 6', '50 − 3', '12 × 3'], answer: '8 × 6', clue: 'Work out each one. Only one equals 48.', steps: ['6 × 7 = 42, 96 ÷ 3 = 32, 50 − 3 = 47, 12 × 3 = 36.', '8 × 6 = 48 ✓'] },
  { id: 'm08', t: 'maths.fdp', type: 'Equivalent Fractions', d: 1, prompt: 'Which fraction is equivalent to 3/4?', options: ['6/9', '9/12', '4/5', '6/10', '3/8'], answer: '9/12', clue: 'Multiply the top and bottom by the same number.', steps: ['3/4: multiply top and bottom by 3.', '3 × 3 = 9 and 4 × 3 = 12, so 3/4 = 9/12.'] },
  { id: 'm09', t: 'maths.fdp', type: 'Decimals to Fractions', d: 1, prompt: 'Which fraction is the same as 0.25?', options: ['1/25', '2/5', '1/4', '25/10', '1/2'], answer: '1/4', clue: '0.25 is 25 hundredths. How many 25s make 100?', steps: ['0.25 = 25/100.', 'Divide top and bottom by 25: 1/4.'] },
  { id: 'm10', t: 'maths.fdp', type: 'Fraction Word Problems', d: 1, prompt: 'Mia ate 2/8 of a pizza and Jack ate 3/8. What fraction of the pizza is left?', options: ['5/8', '3/8', '1/8', '5/16', '3/16'], answer: '3/8', clue: 'The whole pizza is 8/8.', steps: ['Together they ate 2/8 + 3/8 = 5/8.', 'The whole pizza is 8/8.', '8/8 − 5/8 = 3/8 left.'] },
  { id: 'm11', t: 'maths.fdp', type: 'Percentages', d: 3, prompt: 'What is 30% of 70?', options: ['21', '7', '10', '23', '2.1'], answer: '21', clue: 'Find 10% first.', steps: ['10% of 70 = 7.', '30% is 3 lots of 10%: 3 × 7 = 21.'] },
  { id: 'm12', t: 'maths.ratio', type: 'Proportion', d: 2, prompt: 'A recipe uses 3 eggs to make 12 pancakes. How many eggs are needed for 20 pancakes?', options: ['4', '5', '6', '8', '15'], answer: '5', clue: 'How many pancakes does one egg make?', steps: ['12 pancakes ÷ 3 eggs = 4 pancakes per egg.', '20 pancakes ÷ 4 = 5 eggs.'] },
  { id: 'm13', t: 'maths.algebra', type: 'Missing Numbers', d: 1, prompt: '56 ÷ ? = 8. What is the missing number?', options: ['6', '7', '8', '9', '48'], answer: '7', clue: 'Which number times 8 makes 56?', steps: ['If 56 ÷ ? = 8, then 8 × ? = 56.', '8 × 7 = 56, so the missing number is 7.'] },
  { id: 'm14', t: 'maths.algebra', type: 'Equations', d: 2, prompt: 'If 2y − 5 = 17, what is y?', options: ['6', '11', '12', '22', '24'], answer: '11', clue: 'Undo the − 5 first by adding 5.', steps: ['Add 5 to both sides: 2y = 22.', 'Divide by 2: y = 11.', 'Check: 2 × 11 − 5 = 17 ✓'] },
  { id: 'm15', t: 'maths.measurement', type: 'Time', d: 1, prompt: 'How many minutes are there in 2¼ hours?', options: ['125', '135', '145', '215', '120'], answer: '135', clue: 'A quarter of an hour is 15 minutes.', steps: ['2 hours = 120 minutes.', '¼ hour = 15 minutes.', '120 + 15 = 135 minutes.'] },
  { id: 'm16', t: 'maths.measurement', type: 'Mass', d: 2, prompt: 'One parcel weighs 1.6 kg. Another weighs 750 g. What is their total weight?', options: ['2,350 g', '1,675 g', '2,250 g', '9,100 g', '2,450 g'], answer: '2,350 g', clue: 'Change kilograms into grams first.', steps: ['1.6 kg = 1,600 g.', '1,600 g + 750 g = 2,350 g.'] },
  { id: 'm17', t: 'maths.measurement', type: 'Time', d: 1, prompt: 'A bus leaves at 08:47 and arrives at 09:25. How long is the journey?', options: ['38 minutes', '42 minutes', '78 minutes', '48 minutes', '22 minutes'], answer: '38 minutes', clue: 'Count on to 09:00 first.', steps: ['08:47 to 09:00 is 13 minutes.', '09:00 to 09:25 is 25 minutes.', '13 + 25 = 38 minutes.'] },
  { id: 'm18', t: 'maths.geometry', type: 'Symmetry', d: 2, prompt: 'How many lines of symmetry does a regular hexagon have?', options: ['2', '3', '4', '6', '12'], answer: '6', clue: 'A regular shape has as many lines of symmetry as it has sides.', steps: ['A regular hexagon has 6 equal sides.', 'There are 3 lines through opposite corners and 3 through the middles of opposite sides.', '3 + 3 = 6.'] },
  { id: 'm19', t: 'maths.geometry', type: 'Coordinates', d: 2, prompt: 'Point A is at (3, 5). It moves 4 squares right and 2 squares down. Where is it now?', options: ['(7, 3)', '(7, 7)', '(1, 9)', '(5, 9)', '(3, 7)'], answer: '(7, 3)', clue: 'Right changes the first number; down changes the second.', steps: ['Right 4: x goes from 3 to 7.', 'Down 2: y goes from 5 to 3.', 'New position: (7, 3).'] },
  { id: 'm20', t: 'maths.geometry', type: 'Area & Perimeter', d: 3, prompt: 'A square has a perimeter of 24 cm. What is its area?', options: ['24 cm²', '36 cm²', '48 cm²', '144 cm²', '16 cm²'], answer: '36 cm²', clue: 'First find the length of one side.', steps: ['A square has 4 equal sides: 24 ÷ 4 = 6 cm.', 'Area = 6 × 6 = 36 cm².'] },
  { id: 'm21', t: 'maths.data', type: 'Tables & Charts', d: 2, prompt: 'In a class, 8 children walk to school, 5 cycle, 12 come by car and 3 by bus. If half of the car children walked instead, how many would walk?', options: ['14', '20', '6', '10', '18'], answer: '14', clue: 'Two steps: find half of the car children, then add.', steps: ['Half of 12 is 6.', '8 walkers + 6 = 14.'] },
  { id: 'm22', t: 'maths.data', type: 'Averages', d: 3, prompt: 'What is the mean of 4, 7, 9 and 12?', options: ['7', '8', '9', '32', '12'], answer: '8', clue: 'Add them all up, then share by how many numbers there are.', steps: ['4 + 7 + 9 + 12 = 32.', 'There are 4 numbers: 32 ÷ 4 = 8.'] },
  { id: 'm23', t: 'maths.data', type: 'Money Word Problems', d: 2, prompt: 'Cinema tickets cost £4.50 for adults and £2.75 for children. How much do 2 adults and 3 children pay?', options: ['£17.25', '£14.50', '£16.25', '£7.25', '£18.25'], answer: '£17.25', clue: 'Work out adults and children separately.', steps: ['Adults: 2 × £4.50 = £9.00.', 'Children: 3 × £2.75 = £8.25.', 'Total: £9.00 + £8.25 = £17.25.'] },
  { id: 'm24', t: 'maths.measurement', type: 'Length', d: 2, prompt: 'Which length is the same as 3.05 m?', options: ['35 cm', '305 cm', '350 cm', '3,050 cm', '30.5 cm'], answer: '305 cm', clue: '1 m = 100 cm.', steps: ['3.05 × 100 = 305.', 'So 3.05 m = 305 cm. (Careful: the 0 means no tenths.)'] },

  // ======================= ENGLISH: comprehension =======================
  { id: 'e01', t: 'english.comp-literal', type: 'Comprehension', d: 1, passage: 'passage-gale', prompt: 'How long had Grandpa Albert kept the lighthouse?', options: ['13 years', '31 years', '30 years', 'his whole life', '21 years'], answer: '31 years', clue: 'Look at the very first sentence.', steps: ['The first sentence says he kept it "for thirty-one years".', 'He repeats it at the end too: "Thirty-one years".'] },
  { id: 'e02', t: 'english.comp-literal', type: 'Comprehension', d: 1, passage: 'passage-gale', prompt: 'Why was the lighthouse beam weak?', options: ['The bulb had broken', 'Salt spray had crusted the glass', 'The power had failed', 'Fog surrounded the tower', 'Finn had switched it off'], answer: 'Salt spray had crusted the glass', clue: 'What did Albert say "at last"?', steps: ['Albert says: "Salt. The spray has crusted the glass."', 'So the salt from the sea spray was blocking the light.'] },
  { id: 'e03', t: 'english.comp-inference', type: 'Comprehension', d: 1, passage: 'passage-gale', prompt: 'How did Finn most likely feel when he asked about the lamp?', options: ['bored', 'worried', 'angry', 'sleepy', 'proud'], answer: 'worried', clue: 'Look at the word that describes HOW he asked.', steps: ['Finn asked "anxiously".', 'Anxious means worried or nervous, because he could see the boat struggling.'] },
  { id: 'e04', t: 'english.comp-vocab', type: 'Vocabulary in Context', d: 1, passage: 'passage-gale', prompt: 'In the passage, the word "furious" most nearly means…', options: ['very wild and violent', 'extremely cold', 'quite calm', 'very deep', 'surprisingly bright'], answer: 'very wild and violent', clue: 'Read the next sentence about the waves.', steps: ['The next sentence describes huge waves hurling themselves at the cliffs.', 'So "furious" here means very wild and violent.'] },
  { id: 'e05', t: 'english.comp-vocab', type: 'Figurative Language', d: 2, passage: 'passage-gale', prompt: '"The wind howled around the tower like a hungry wolf." This is an example of…', options: ['alliteration', 'a simile', 'onomatopoeia', 'a rhyme', 'a question'], answer: 'a simile', clue: 'Look for the word "like".', steps: ['A simile compares two things using "like" or "as".', 'The wind is compared to a hungry wolf using "like", so it is a simile.'] },
  { id: 'e06', t: 'english.comp-inference', type: 'Comprehension', d: 2, passage: 'passage-gale', prompt: 'Why was Albert "so glad of a helper"?', options: ['Finn had cleaned his boots', 'Finn helped make the beam bright enough to guide the boat', 'Finn had sailed the boat', 'Finn climbed the stairs faster', 'Finn mended the bulb'], answer: 'Finn helped make the beam bright enough to guide the boat', clue: 'What did they do "together"?', steps: ['"Together they scrubbed" the glass until the beam grew brighter.', 'The brighter beam guided the boat to safety, so Finn\'s help mattered.'] },
  { id: 'e07', t: 'english.comp-literal', type: 'Comprehension', d: 1, passage: 'passage-gale', prompt: 'What did the small boat do once the beam grew brighter?', options: ['It sank', 'It sailed away from the harbour', 'It turned and followed the light to safety', 'It sent a signal', 'It stopped moving'], answer: 'It turned and followed the light to safety', clue: 'Read the end of the second-to-last paragraph.', steps: ['The passage says the boat "turned, steadied, and began to follow the light towards safety".'] },
  { id: 'e08', t: 'english.comp-literal', type: 'Comprehension', d: 1, passage: 'passage-hedgehogs', prompt: 'When do hedgehogs usually look for food?', options: ['in the morning', 'at midday', 'at night', 'only in winter', 'after rain'], answer: 'at night', clue: 'Find the word "nocturnal".', steps: ['Paragraph 2 says they "come out at night to feed".'] },
  { id: 'e09', t: 'english.comp-vocab', type: 'Vocabulary in Context', d: 1, passage: 'passage-hedgehogs', prompt: 'The word "nocturnal" means…', options: ['active at night', 'living underground', 'eating insects', 'covered in spines', 'sleeping all winter'], answer: 'active at night', clue: 'The passage explains it straight after the word.', steps: ['The text says: "nocturnal, which means they sleep during the day and come out at night".'] },
  { id: 'e10', t: 'english.comp-literal', type: 'Comprehension', d: 1, passage: 'passage-hedgehogs', prompt: 'According to the passage, what are a hedgehog\'s spines?', options: ['small bones', 'stiff, hollow hairs', 'claws', 'dry leaves', 'pieces of shell'], answer: 'stiff, hollow hairs', clue: 'Look in the first paragraph.', steps: ['Paragraph 1: the spines "are actually stiff, hollow hairs".'] },
  { id: 'e11', t: 'english.comp-inference', type: 'Comprehension', d: 2, passage: 'passage-hedgehogs', prompt: 'Why might gardeners think of hedgehogs as "helpful visitors"?', options: ['They dig the soil', 'They eat creatures that can damage plants', 'They keep cats away', 'They build nests', 'They eat weeds'], answer: 'They eat creatures that can damage plants', clue: 'What do hedgehogs eat?', steps: ['Hedgehogs eat beetles and caterpillars.', 'These creatures can eat garden plants, so hedgehogs help the gardener.'] },
  { id: 'e12', t: 'english.comp-inference', type: 'Text Purpose', d: 2, passage: 'passage-hedgehogs', prompt: 'What is the main purpose of the last paragraph?', options: ['to describe what hedgehogs eat', 'to explain how hedgehogs hibernate', 'to tell readers how they can help hedgehogs', 'to describe a hedgehog\'s spines', 'to tell a story about a hedgehog'], answer: 'to tell readers how they can help hedgehogs', clue: 'Look for the words "You can help".', steps: ['The last paragraph says numbers have fallen and then: "You can help by…".', 'So it is telling readers how to help.'] },
  { id: 'e13', t: 'english.comp-vocab', type: 'Vocabulary in Context', d: 2, passage: 'passage-hedgehogs', prompt: 'In paragraph 3, "scarce" is closest in meaning to…', options: ['plentiful', 'frightening', 'hard to find', 'frozen', 'tasty'], answer: 'hard to find', clue: 'Why would hedgehogs need to save energy in winter?', steps: ['In winter there is less food around.', '"Scarce" means in short supply, or hard to find.'] },

  // ======================= ENGLISH: SPaG, vocabulary, cloze =======================
  { id: 'e14', t: 'english.spelling', type: 'Spelling', d: 1, prompt: 'Which word is spelt correctly?', options: ['recieve', 'beleive', 'necessary', 'seperate', 'definately'], answer: 'necessary', clue: 'Necessary has one collar (c) and two sleeves (s s).', steps: ['Correct spellings: receive, believe, separate, definitely.', '"necessary" is the only one spelt correctly.'] },
  { id: 'e15', t: 'english.spelling', type: 'Spelling', d: 2, prompt: 'Which word is spelt INCORRECTLY in this sentence? "The ancient castle was surrounded by a deep, mysterious mote."', options: ['ancient', 'castle', 'surrounded', 'mysterious', 'mote'], answer: 'mote', clue: 'Which word means the water around a castle?', steps: ['The water around a castle is a "moat".', '"mote" means a speck of dust, so it is the wrong word here.'] },
  { id: 'e16', t: 'english.punctuation', type: 'Apostrophes', d: 1, prompt: 'Which sentence is punctuated correctly?', options: ['The dogs bone was buried in the garden.', 'The dog\'s bone was buried in the garden.', 'The dogs\' bone was buried in the garden\'s.', 'The dog,s bone was buried in the garden.', 'The dog\'s bone, was buried in the garden.'], answer: 'The dog\'s bone was buried in the garden.', clue: 'The bone belongs to one dog.', steps: ['For one owner, add an apostrophe then s: dog\'s.', '"garden" does not own anything, so it needs no apostrophe, and no comma is needed.'] },
  { id: 'e17', t: 'english.punctuation', type: 'Speech Marks', d: 2, prompt: 'Which sentence uses inverted commas correctly?', options: ['"Where are you going? asked Mum."', '"Where are you going?" asked Mum.', '"Where are you going" asked Mum?', 'Where are you going? "asked Mum."', '"Where are you going?" "asked Mum."'], answer: '"Where are you going?" asked Mum.', clue: 'Only the words actually spoken go inside the inverted commas.', steps: ['The spoken words are: Where are you going?', 'The question mark belongs to the speech, so it goes inside.', '"asked Mum" is not spoken, so it stays outside.'] },
  { id: 'e18', t: 'english.grammar', type: 'Verb Tense', d: 1, prompt: 'Choose the word that best completes the sentence: "Yesterday, Ben and I ___ to the museum."', options: ['go', 'goes', 'went', 'going', 'gone'], answer: 'went', clue: '"Yesterday" tells you when it happened.', steps: ['Yesterday is in the past, so we need the past tense.', 'The past tense of go is "went".'] },
  { id: 'e19', t: 'english.grammar', type: 'Word Classes', d: 1, prompt: 'Which word in this sentence is an adverb? "The tired explorer walked slowly across the burning sand."', options: ['tired', 'explorer', 'walked', 'slowly', 'burning'], answer: 'slowly', clue: 'An adverb tells you HOW something is done.', steps: ['How did the explorer walk? Slowly.', '"slowly" describes the verb "walked", so it is an adverb.'] },
  { id: 'e20', t: 'english.grammar', type: 'Agreement', d: 2, prompt: 'Which sentence is written correctly?', options: ['Me and Sam was late.', 'Sam and me were late.', 'Sam and I were late.', 'Sam and I was late.', 'I and Sam was late.'], answer: 'Sam and I were late.', clue: 'Try the sentence without "Sam and".', steps: ['Without Sam: "I was late", not "me was late", so use "I".', 'Two people need "were", and we put the other person first: "Sam and I were late."'] },
  { id: 'e21', t: 'english.synonyms-antonyms', type: 'Synonyms', d: 1, prompt: 'Which word means most nearly the same as "enormous"?', options: ['tiny', 'gigantic', 'noisy', 'hungry', 'heavy'], answer: 'gigantic', clue: 'Enormous describes size.', steps: ['Enormous means extremely big.', 'Gigantic also means extremely big.'] },
  { id: 'e22', t: 'english.synonyms-antonyms', type: 'Antonyms', d: 1, prompt: 'Which word is most nearly OPPOSITE in meaning to "generous"?', options: ['kind', 'selfish', 'wealthy', 'grateful', 'honest'], answer: 'selfish', clue: 'A generous person shares. What is the opposite?', steps: ['Generous means happy to share or give.', 'Selfish means only thinking of yourself, the opposite.'] },
  { id: 'e23', t: 'english.synonyms-antonyms', type: 'Synonyms', d: 2, prompt: 'Which word means most nearly the same as "brave"?', options: ['fearful', 'courageous', 'careless', 'proud', 'rude'], answer: 'courageous', clue: 'Think of a hero facing danger.', steps: ['Brave means ready to face danger.', 'Courageous means the same thing.'] },
  { id: 'e24', t: 'english.cloze', type: 'Cloze', d: 1, prompt: 'Choose the word that best fits the gap: "The explorers were ___ after their long trek through the jungle, so they rested beside the river."', options: ['energetic', 'exhausted', 'excited', 'expensive', 'early'], answer: 'exhausted', clue: 'Why did they need to rest?', steps: ['They rested after a long trek, so they must have been very tired.', '"exhausted" means very tired.'] },
  { id: 'e25', t: 'english.cloze', type: 'Cloze', d: 2, prompt: 'Choose the word that best fits the gap: "Although it was raining heavily, the match ___ as planned."', options: ['cancelled', 'continued', 'stopping', 'postponed', 'delays'], answer: 'continued', clue: '"Although" means something surprising happens.', steps: ['"Although" signals a contrast: rain, but the match still happened.', '"continued" fits the meaning and the grammar (past tense).'] },
  { id: 'e26', t: 'english.cloze', type: 'Cloze', d: 1, prompt: 'Choose the correct word: "The children hung ___ coats on the hooks."', options: ['there', 'their', 'they\'re', 'thier', 'theyre'], answer: 'their', clue: 'The coats belong to the children.', steps: ['"their" shows that something belongs to them.', '"there" is a place and "they\'re" means "they are".'] },

  // ======================= VERBAL REASONING (21 types) =======================
  { id: 'v01', t: 'vr.insert-letter', type: 'Insert a Letter', d: 1, prompt: 'Find the ONE letter that ends the first word and starts the second word in both pairs: ca (?) op    mea (?) en', options: ['t', 'p', 'r', 'n', 'b'], answer: 't', clue: 'Try each letter in all four words.', steps: ['With t: ca-t = cat, t-op = top.', 'mea-t = meat, t-en = ten.', 'All four are real words, so the letter is t.'] },
  { id: 'v02', t: 'vr.insert-letter', type: 'Insert a Letter', d: 2, prompt: 'Find the ONE letter that ends the first word and starts the second word in both pairs: des (?) ite    pea (?) eep', options: ['k', 't', 's', 'l', 'n'], answer: 'k', clue: 'Something you sit at to do homework…', steps: ['With k: des-k = desk, k-ite = kite.', 'pea-k = peak, k-eep = keep.'] },
  { id: 'v03', t: 'vr.two-odd-ones', type: 'Two Odd Ones Out', d: 1, prompt: 'Which TWO words do not belong with the other three? oak, birch, daisy, willow, tulip', options: ['daisy, tulip', 'oak, willow', 'birch, daisy', 'oak, tulip', 'willow, birch'], answer: 'daisy, tulip', clue: 'Three of them are trees.', steps: ['Oak, birch and willow are trees.', 'Daisy and tulip are flowers, so they are the odd ones out.'] },
  { id: 'v04', t: 'vr.two-odd-ones', type: 'Two Odd Ones Out', d: 2, prompt: 'Which TWO words do not belong with the other three? violin, trumpet, cello, harp, flute', options: ['trumpet, flute', 'violin, cello', 'harp, flute', 'violin, trumpet', 'cello, harp'], answer: 'trumpet, flute', clue: 'How is each instrument played?', steps: ['Violin, cello and harp all have strings.', 'Trumpet and flute are blown, so they are the odd ones out.'] },
  { id: 'v05', t: 'vr.related-words', type: 'Related Words', d: 1, prompt: 'Which word goes best with: hammer, saw, drill?', options: ['spanner', 'nail', 'wood', 'shed', 'metal'], answer: 'spanner', clue: 'What group do hammer, saw and drill belong to?', steps: ['Hammer, saw and drill are all tools.', 'A spanner is also a tool. Nails and wood are what you use tools on.'] },
  { id: 'v06', t: 'vr.related-words', type: 'Related Words', d: 1, prompt: 'Which word goes best with: Mercury, Venus, Mars?', options: ['moon', 'Saturn', 'star', 'sun', 'comet'], answer: 'Saturn', clue: 'These are all names of…?', steps: ['Mercury, Venus and Mars are planets.', 'Saturn is also a planet. The Sun is a star, not a planet.'] },
  { id: 'v07', t: 'vr.closest-meaning', type: 'Closest Meaning', d: 1, prompt: 'Find two words, one from each group, that are closest in meaning: (quick, loud, happy) (glad, slow, quiet)', options: ['happy, glad', 'quick, slow', 'loud, quiet', 'happy, slow', 'loud, glad'], answer: 'happy, glad', clue: 'Careful: some pairs are opposites!', steps: ['quick/slow and loud/quiet are opposites.', 'happy and glad mean the same.'] },
  { id: 'v08', t: 'vr.closest-meaning', type: 'Closest Meaning', d: 2, prompt: 'Find two words, one from each group, that are closest in meaning: (shut, eat, help) (aid, open, cook)', options: ['help, aid', 'shut, open', 'eat, cook', 'help, cook', 'eat, aid'], answer: 'help, aid', clue: 'Find a pair that could swap in a sentence.', steps: ['To aid someone means to help them.', 'shut/open are opposites; eat/cook are linked but do not mean the same.'] },
  { id: 'v09', t: 'vr.hidden-word', type: 'Hidden Word', d: 1, prompt: 'A four-letter word is hidden across the end of one word and the start of the next: "The house at the corner is empty." Which word is it?', options: ['seat', 'sale', 'east', 'heat', 'star'], answer: 'seat', clue: 'Look at where "house" meets "at".', steps: ['hou-SE AT: the end of "house" and the word "at" make SEAT.'] },
  { id: 'v10', t: 'vr.hidden-word', type: 'Hidden Word', d: 2, prompt: 'A four-letter word is hidden across the end of one word and the start of the next: "The black cat entered quietly." Which word is it?', options: ['tent', 'cent', 'rent', 'tend', 'team'], answer: 'tent', clue: 'Look at where "cat" meets "entered".', steps: ['ca-T ENT-ered: the t from cat and "ent" from entered make TENT.'] },
  { id: 'v11', t: 'vr.missing-word', type: 'Missing Word', d: 1, prompt: 'Three letters are missing from the word in capitals. Which three-letter word completes it? "The children ran across the P___GROUND."', options: ['LAY', 'RAN', 'LAN', 'AND', 'ROW'], answer: 'LAY', clue: 'Where do children play at school?', steps: ['P + LAY + GROUND = PLAYGROUND.'] },
  { id: 'v12', t: 'vr.missing-word', type: 'Missing Word', d: 2, prompt: 'Three letters are missing from the word in capitals. Which three-letter word completes it? "We had a delicious STRAW___RY for pudding."', options: ['BER', 'BAR', 'RAW', 'HEM', 'BUR'], answer: 'BER', clue: 'A red summer fruit.', steps: ['STRAW + BER + RY = STRAWBERRY.'] },
  { id: 'v13', t: 'vr.letters-for-numbers', type: 'Letters for Numbers', d: 1, prompt: 'If P = 2, Q = 3, R = 4, S = 6 and T = 12, what is P × S? Give your answer as a letter.', options: ['P', 'Q', 'R', 'S', 'T'], keepOrder: true, answer: 'T', clue: 'Swap the letters for numbers first.', steps: ['P × S = 2 × 6 = 12.', '12 is T.'] },
  { id: 'v14', t: 'vr.letters-for-numbers', type: 'Letters for Numbers', d: 2, prompt: 'If P = 5, Q = 10, R = 3, S = 15 and T = 2, what is S ÷ R + Q − P? Give your answer as a letter.', options: ['P', 'Q', 'R', 'S', 'T'], keepOrder: true, answer: 'Q', clue: 'Do the division first.', steps: ['S ÷ R = 15 ÷ 3 = 5.', '5 + Q − P = 5 + 10 − 5 = 10.', '10 is Q.'] },
  { id: 'v15', t: 'vr.move-letter', type: 'Move a Letter', d: 2, prompt: 'Move ONE letter from the first word to the second word to make two new words: bread, ran. Which letter moves?', options: ['b', 'r', 'e', 'a', 'd'], answer: 'b', clue: 'Both new words must be real words. Do not change the order of the other letters.', steps: ['Take b from bread: read.', 'Add b to ran: bran.', 'Read and bran are both real words.'] },
  { id: 'v16', t: 'vr.move-letter', type: 'Move a Letter', d: 2, prompt: 'Move ONE letter from the first word to the second word to make two new words: stall, ear. Which letter moves?', options: ['s', 't', 'a', 'l', 'p'], answer: 's', clue: 'Which letter can come off the front of "stall"?', steps: ['Take s from stall: tall.', 'Add s to ear: ears (or sear).', 'No other letter leaves a real word behind.'] },
  { id: 'v17', t: 'vr.letter-series', type: 'Letter Series', d: 1, prompt: 'Find the next pair of letters in the series: AZ, BY, CX, DW, ?', options: ['EV', 'EU', 'FV', 'DV', 'EW'], answer: 'EV', clue: 'The first letter moves forwards; the second moves backwards.', steps: ['First letters: A, B, C, D, so next is E.', 'Second letters: Z, Y, X, W, so next is V.', 'Answer: EV.'] },
  { id: 'v18', t: 'vr.letter-series', type: 'Letter Series', d: 2, prompt: 'Find the next letter in the series: B, D, G, K, ?', options: ['O', 'P', 'Q', 'N', 'M'], answer: 'P', clue: 'Count the jumps. Are they all the same?', steps: ['B→D is +2, D→G is +3, G→K is +4.', 'The next jump is +5: K→P.'] },
  { id: 'v19', t: 'vr.word-connections', type: 'Word Connections', d: 1, prompt: 'Hand is to glove as foot is to…', options: ['shoe', 'toe', 'leg', 'walk', 'kick'], answer: 'shoe', clue: 'A glove is worn on a hand.', steps: ['A glove is worn on a hand.', 'A shoe is worn on a foot.'] },
  { id: 'v20', t: 'vr.word-connections', type: 'Word Connections', d: 1, prompt: 'Puppy is to dog as kitten is to…', options: ['mouse', 'cat', 'cub', 'milk', 'fur'], answer: 'cat', clue: 'A puppy is a baby dog.', steps: ['A puppy grows into a dog.', 'A kitten grows into a cat.'] },
  { id: 'v21', t: 'vr.number-series', type: 'Number Series', d: 2, prompt: 'Find the next number: 2, 5, 11, 23, ?', options: ['46', '47', '35', '45', '48'], answer: '47', clue: 'The gaps double each time (3, 6, 12…).', steps: ['Each number is doubled and then 1 is added: 2×2+1 = 5, 5×2+1 = 11, 11×2+1 = 23.', '23 × 2 + 1 = 47.'] },
  { id: 'v22', t: 'vr.number-series', type: 'Number Series', d: 1, prompt: 'Find the next number: 81, 72, 63, 54, ?', options: ['44', '45', '46', '36', '47'], answer: '45', clue: 'Subtract each number from the one before.', steps: ['The numbers go down by 9 each time.', '54 − 9 = 45.'] },
  { id: 'v23', t: 'vr.compound-words', type: 'Compound Words', d: 1, prompt: 'Find one word from each group that join together to make a new word: (kind, bird, sand) (pen, cage, nest)', options: ['birdcage', 'sandpen', 'kindnest', 'birdnest', 'sandcage'], answer: 'birdcage', clue: 'Where might a pet budgie live?', steps: ['bird + cage = birdcage, a real word.', '"bird\'s nest" is two words, so "birdnest" is not correct.'] },
  { id: 'v24', t: 'vr.compound-words', type: 'Compound Words', d: 2, prompt: 'Find one word from each group that join together to make a new word: (wish, pan, sun) (bone, lake, tire)', options: ['wishbone', 'panlake', 'suntire', 'sunbone', 'pantire'], answer: 'wishbone', clue: 'You pull it after a roast chicken dinner and make a wish!', steps: ['wish + bone = wishbone.', 'None of the other joins makes a real word.'] },
  { id: 'v25', t: 'vr.make-a-word', type: 'Make a Word', d: 3, stage: 3, prompt: 'The word in brackets is made from the outside words in the same way each time. Find the missing word: (cake [cat] pest) (suit [sun] barn) (doll [ ? ] fang)', options: ['dog', 'dig', 'log', 'fog', 'don'], answer: 'dog', clue: 'Which letters of "cake" and "pest" make "cat"?', steps: ['ca-ke gives "ca"; the 4th letter of pes-t gives "t": cat.', 'Same for su-it + bar-n: sun.', 'do-ll gives "do"; the 4th letter of fan-g gives "g": dog.'] },
  { id: 'v26', t: 'vr.make-a-word', type: 'Make a Word', d: 3, stage: 3, prompt: 'The word in brackets is made from the outside words in the same way each time. Find the missing word: (stop [pin] mint) (frog [gap] tape) (slip [ ? ] neat)', options: ['pea', 'pet', 'sea', 'nap', 'pat'], answer: 'pea', clue: 'Look at the LAST letter of the first word.', steps: ['Last letter of stop (p) + 2nd and 3rd letters of mint (in) = pin.', 'g + ap = gap.', 'Last letter of slip (p) + 2nd and 3rd letters of neat (ea) = pea.'] },
  { id: 'v27', t: 'vr.letter-connections', type: 'Letter Connections', d: 1, prompt: 'AB is to CD as PQ is to…', options: ['RS', 'QR', 'ST', 'RT', 'SR'], answer: 'RS', clue: 'How far does each letter move?', steps: ['A→C is +2 and B→D is +2.', 'P+2 = R and Q+2 = S: RS.'] },
  { id: 'v28', t: 'vr.letter-connections', type: 'Letter Connections', d: 2, prompt: 'BD is to CE as MO is to…', options: ['NP', 'NO', 'OQ', 'LN', 'MP'], answer: 'NP', clue: 'Each letter moves forward the same amount.', steps: ['B→C is +1 and D→E is +1.', 'M+1 = N and O+1 = P: NP.'] },
  { id: 'v29', t: 'vr.reading-information', type: 'Reading Information', d: 2, prompt: 'Amy, Ben, Cara and Dan ran a race. Ben finished before Cara. Dan finished after Cara. Amy finished before Ben. Who came third?', options: ['Amy', 'Ben', 'Cara', 'Dan', 'Cannot tell'], keepOrder: true, answer: 'Cara', clue: 'Write the names in a line as you read each fact.', steps: ['Ben is before Cara, and Dan is after Cara: Ben, Cara, Dan.', 'Amy is before Ben: Amy, Ben, Cara, Dan.', 'Third place is Cara.'] },
  { id: 'v30', t: 'vr.reading-information', type: 'Reading Information', d: 2, prompt: 'Jo, Raj, Mia and Tom each have one different pet: a cat, a dog, a rabbit or a fish. Raj has the dog. Jo does not have a cat or a fish. Mia does not have the fish. Who has the fish?', options: ['Jo', 'Raj', 'Mia', 'Tom', 'Cannot tell'], keepOrder: true, answer: 'Tom', clue: 'Draw a small grid of names and pets and cross off what is impossible.', steps: ['Raj has the dog.', 'Jo cannot have the cat, fish or dog, so Jo has the rabbit.', 'Mia cannot have the fish, so Mia has the cat.', 'That leaves the fish for Tom.'] },
  { id: 'v31', t: 'vr.opposite-meaning', type: 'Opposite Meaning', d: 1, prompt: 'Find two words, one from each group, that are most OPPOSITE in meaning: (ancient, large, quiet) (old, modern, huge)', options: ['ancient, modern', 'large, huge', 'ancient, old', 'quiet, modern', 'large, old'], answer: 'ancient, modern', clue: 'Watch out for pairs that mean the SAME.', steps: ['Ancient means very old; modern means new.', 'large/huge and ancient/old are similar, not opposite.'] },
  { id: 'v32', t: 'vr.opposite-meaning', type: 'Opposite Meaning', d: 2, prompt: 'Find two words, one from each group, that are most OPPOSITE in meaning: (shallow, narrow, rough) (wide, steep, long)', options: ['narrow, wide', 'shallow, steep', 'rough, long', 'narrow, long', 'shallow, wide'], answer: 'narrow, wide', clue: 'Think about a road: how could you describe its width?', steps: ['Narrow and wide both describe width, and are opposites.', 'The opposite of shallow would be deep, which is not there.'] },
  { id: 'v33', t: 'vr.complete-the-sum', type: 'Complete the Sum', d: 2, prompt: 'Find the number that completes the sum: 8 × 6 = 60 − ?', options: ['10', '12', '14', '48', '8'], answer: '12', clue: 'Work out 8 × 6 first.', steps: ['8 × 6 = 48.', '60 − ? = 48, so ? = 12.'] },
  { id: 'v34', t: 'vr.complete-the-sum', type: 'Complete the Sum', d: 2, prompt: 'Find the number that completes the sum: 45 ÷ 5 + 3 = 4 × ?', options: ['3', '4', '12', '9', '6'], answer: '3', clue: 'Left side first: division before addition.', steps: ['45 ÷ 5 = 9, and 9 + 3 = 12.', '4 × ? = 12, so ? = 3.'] },
  { id: 'v35', t: 'vr.related-numbers', type: 'Related Numbers', d: 2, prompt: 'Find the number that completes the last group in the same way: (3 [12] 4) (5 [30] 6) (7 [ ? ] 2)', options: ['9', '14', '72', '5', '16'], answer: '14', clue: 'What do you do to 3 and 4 to get 12?', steps: ['3 × 4 = 12 and 5 × 6 = 30: the middle number is the outside numbers multiplied.', '7 × 2 = 14.'] },
  { id: 'v36', t: 'vr.related-numbers', type: 'Related Numbers', d: 3, prompt: 'Find the number that completes the last group in the same way: (10 [6] 2) (15 [9] 3) (20 [ ? ] 4)', options: ['12', '16', '5', '24', '10'], answer: '12', clue: 'Try taking away double the right-hand number.', steps: ['10 − (2 × 2) = 6 and 15 − (3 × 2) = 9.', '20 − (4 × 2) = 12.'] },
  { id: 'v37', t: 'vr.word-number-codes', type: 'Word-Number Codes', d: 3, stage: 3, prompt: 'Three of these words have codes, listed in a random order: TEAM, MATE, RATE. Codes: 1234, 4312, 5312. What is the code for TEAR?', options: ['1235', '1253', '1325', '5321', '2135'], answer: '1235', clue: 'MATE and RATE both end in ATE. Which two codes end the same way?', steps: ['4312 and 5312 both end in 312, so A = 3, T = 1, E = 2 (ATE).', 'That leaves 1234 for TEAM, so M = 4, which makes MATE 4312 and RATE 5312, so R = 5.', 'TEAR = T E A R = 1 2 3 5.'] },
  { id: 'v38', t: 'vr.word-number-codes', type: 'Word-Number Codes', d: 3, stage: 3, prompt: 'Using the same code (TEAM = 1234, MATE = 4312, RATE = 5312), what is the code for TRAM?', options: ['1534', '1354', '1543', '4531', '1524'], answer: '1534', clue: 'Decode each letter separately: T, R, A, M.', steps: ['T = 1, R = 5, A = 3, M = 4.', 'TRAM = 1534.'] },
  { id: 'v39', t: 'vr.complete-the-word', type: 'Complete the Word', d: 1, prompt: 'Which letters complete the word so the sentence makes sense? "Please be q _ _ _ t in the library."', options: ['uie', 'uae', 'iet', 'uiz', 'ueu'], answer: 'uie', clue: 'How should you behave in a library?', steps: ['q + uie + t = quiet.', 'You should be quiet in a library.'] },
  { id: 'v40', t: 'vr.complete-the-word', type: 'Complete the Word', d: 2, prompt: 'Which letters complete the word so the sentence makes sense? "The k _ _ _ ht rode into battle on a white horse."', options: ['nig', 'now', 'nit', 'nee', 'nai'], answer: 'nig', clue: 'Someone in armour from long ago. The first letter is silent!', steps: ['k + nig + ht = knight.', 'A knight rode into battle on a horse.'] },
  { id: 'v41', t: 'vr.same-meaning', type: 'Same Meaning', d: 2, prompt: 'Which word goes equally well with both pairs of words? (skin of a tree, outer layer) (woof, yap)', options: ['bark', 'trunk', 'howl', 'peel', 'growl'], answer: 'bark', clue: 'One word, two very different meanings.', steps: ['The outside of a tree is its bark.', 'A dog\'s woof is also a bark.'] },
  { id: 'v42', t: 'vr.same-meaning', type: 'Same Meaning', d: 2, prompt: 'Which word goes equally well with both pairs of words? (not heavy, weightless) (lamp, brightness)', options: ['light', 'heavy', 'dim', 'lamp', 'small'], answer: 'light', clue: 'A feather is…?', steps: ['Something not heavy is light.', 'A lamp gives out light.'] },
];

export const STARTER_TEXT_QUESTIONS: Question[] = ITEMS.map(build);

/** Curated NVR items: fixed generator seeds chosen to give a balanced spread. Rendered by the SVG engine. */
export const STARTER_NVR_SEEDS: Array<{ key: string; seed: number; d: Difficulty }> = [
  { key: 'nvr.seq-rotate', seed: 1101, d: 1 },
  { key: 'nvr.seq-rotate', seed: 1102, d: 2 },
  { key: 'nvr.seq-count', seed: 1201, d: 1 },
  { key: 'nvr.seq-count', seed: 1202, d: 3 },
  { key: 'nvr.odd', seed: 1301, d: 1 },
  { key: 'nvr.odd', seed: 1302, d: 2 },
  { key: 'nvr.odd', seed: 1303, d: 3 },
  { key: 'nvr.analogy', seed: 1401, d: 1 },
  { key: 'nvr.analogy', seed: 1402, d: 3 },
  { key: 'nvr.matrix2', seed: 1501, d: 1 },
  { key: 'nvr.matrix3', seed: 1502, d: 2 },
  { key: 'nvr.reflect', seed: 1601, d: 1 },
  { key: 'nvr.rotate-odd', seed: 1602, d: 2 },
  { key: 'nvr.codes', seed: 1701, d: 2 },
  { key: 'nvr.cube', seed: 1801, d: 2 },
  { key: 'nvr.hidden', seed: 1901, d: 2 },
];
