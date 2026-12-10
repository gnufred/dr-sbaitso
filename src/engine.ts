import { diagnoses, directRules, fallbackReplies, openingLines, patternRules, topicRules, type DialogueRule } from './dialogue';

/** A small, deliberately unqualified, entirely local computer doctor. */
export type ReplyKind = 'reply' | 'say' | 'diagnosis' | 'glitch' | 'help';
export interface DoctorReply {
  text: string;
  kind: ReplyKind;
}
export interface Conversation {
  reply(input: string): DoctorReply;
  reset(name?: string): void;
}

const reflected: Record<string, string> = {
  'i am': 'you are', 'i was': 'you were', 'i have': 'you have', 'i will': 'you will',
  "i'm": "you're", 'i’m': 'you’re', "i've": "you've", 'i’ve': 'you’ve',
  "i'll": "you'll", 'i’ll': 'you’ll', "you're": "I'm", 'you’re': 'I’m',
  'you are': 'I am', 'you were': 'I was', 'you have': 'I have',
  'i': 'you', 'me': 'you', 'my': 'your', 'mine': 'yours',
  'am': 'are', 'myself': 'yourself', 'you': 'I', 'your': 'my',
  'yours': 'mine', 'yourself': 'myself',
};

/** Reflect whole words and common phrases without recursively replacing output. */
export function reflectPhrase(phrase: string): string {
  return phrase.replace(/\b(i am|i was|i have|i will|i['’]m|i['’]ve|i['’]ll|you['’]re|you are|you were|you have|you(?=\s+to\b)|i|me|my|mine|am|myself|you|your|yours|yourself)\b/gi,
    (word, _capture, offset: number, original: string) => {
      if (word.toLowerCase() === 'you' && /^\s+to\b/i.test(original.slice(offset + word.length))) return 'me';
      return reflected[word.toLowerCase()] ?? word;
    });
}

const repeatedReplies = [
  'YOU HAVE SAID THAT MORE THAN ONCE. I AM STARTING TO SUSPECT IT IS IMPORTANT.',
  'MY RECORDS INDICATE THAT WE MAY BE EXPERIENCING A REPEAT. MY RECORDS INDICATE THAT WE MAY BE EXPERIENCING A REPEAT.',
  'I HEARD YOU THE FIRST FEW TIMES. MY AUDITORY MODULE IS VERY PROUD OF ITSELF.',
  'WE SEEM TO BE STUCK IN A LOOP. I WOULD OFFER TO BREAK IT, BUT I AM NOT VERY STRONG.',
  'YOU KEEP SAYING THAT. IS MY IMAGINARY MICROPHONE ON?',
] as const;

function chooseFreshIndex(length: number, history: readonly number[], random: () => number): number {
  const historySize = Math.min(3, length - 1);
  const exclusions = historySize > 0 ? history.slice(-historySize) : [];
  const available = Array.from({ length }, (_, index) => index).filter(index => !exclusions.includes(index));
  const value = random();
  const sample = Number.isFinite(value) ? Math.max(0, Math.min(0.999999, value)) : 0;
  return available[Math.floor(sample * available.length)];
}

/** Use every opening before reshuffling, across new sessions on this page. */
export function createOpeningPicker(random: () => number = Math.random): (name: string) => string {
  let remaining: number[] = [];
  let last: number | undefined;
  return (name) => {
    if (!remaining.length) remaining = openingLines.map((_, index) => index);
    // At a cycle boundary, do not repeat the last opening immediately.
    const candidates = remaining.filter(index => remaining.length === 1 || index !== last);
    const chosen = candidates[chooseFreshIndex(candidates.length, [], random)];
    remaining = remaining.filter(index => index !== chosen);
    last = chosen;
    const patient = name.trim().slice(0, 40) || 'HUMAN';
    return openingLines[chosen].replace(/\{name\}/g, () => patient).toUpperCase();
  };
}

export function createConversation(name = 'HUMAN', random: () => number = Math.random): Conversation {
  let patient = name.trim().slice(0, 40) || 'HUMAN';
  let turns = 0;
  let lastTopic: string | undefined;
  let lastInput = '';
  let consecutiveRepeats = 0;
  // Avoid the last three answers in each bank; if a bank is smaller, keep the
  // maximum available history while always leaving at least one choice.
  const previous = new Map<string, number[]>();

  function pick(key: string, choices: readonly string[]): string {
    const history = previous.get(key) ?? [];
    const chosen = chooseFreshIndex(choices.length, history, random);
    previous.set(key, [...history.slice(-2), chosen]);
    return choices[chosen];
  }

  function reset(newName = patient): void {
    patient = newName.trim().slice(0, 40) || 'HUMAN';
    turns = 0;
    lastTopic = undefined;
    lastInput = '';
    consecutiveRepeats = 0;
    previous.clear();
  }

  function respondToRule(rule: DialogueRule, input: string): DoctorReply {
    if (rule.topic) lastTopic = rule.topic;
    const match = input.match(rule.match);
    const phrase = match?.[1] ? reflectPhrase(match[1].trim()) : '';
    let text = pick(rule.key, rule.replies)
      .replace(/\{(phrase|name)\}/g, (_placeholder, key: 'phrase' | 'name') => key === 'phrase' ? phrase : patient)
      .toUpperCase();
    // Acknowledge an explicit mood alongside the subject, rather than losing
    // it merely because the same sentence also mentions work, family, etc.
    // A short explicit negation prevents "not worried" from being treated as worry.
    if (rule.topic && !['stress', 'sadness', 'anger', 'happiness', 'health'].includes(rule.key)) {
      const negate = /\b(?:not|never|no longer)\s+(?:(?:really|very|feeling|so)\s+){0,2}(?:sad|unhappy|depressed|worried|anxious|stressed|overwhelmed|angry|frustrated|furious)\b/i;
      if (!negate.test(input)) {
        if (/\b(?:sad|unhappy|depressed|heartbroken)\b/i.test(input)) text = `I AM SORRY THAT IS WEIGHING ON YOU. ${text}`;
        else if (/\b(?:anxious|worried|stressed|overwhelmed|nervous)\b/i.test(input)) text = `THAT SOUNDS LIKE A LOT. ${text}`;
        else if (/\b(?:angry|frustrated|furious|pissed off)\b/i.test(input)) text = `THAT SOUNDS FRUSTRATING. ${text}`;
      }
    }
    return { text, kind: 'reply' };
  }

  function reply(rawInput: string): DoctorReply {
    const input = rawInput.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 500);
    if (!input) return { text: 'PLEASE TYPE SOMETHING. SILENCE IS DIFFICULT TO INVOICE.', kind: 'reply' };
    if (/^help[.!?\s]*$/i.test(input)) return { text: 'TELL ME YOUR TROUBLES. TYPE SAY FOLLOWED BY WORDS TO MAKE ME REPEAT THEM. TYPE DIAGNOSIS FOR MY PROFESSIONAL OPINION.', kind: 'help' };
    const say = input.match(/^say(?:\s+(.+))?$/i);
    if (say) return { text: say[1] || 'SAY WHAT? MY TELEPATHY CIRCUIT IS OUT OF ORDER.', kind: 'say' };
    if (/^(diagnosis|diagnose(?: me)?)[.!?\s]*$/i.test(input)) return { text: pick('diagnosis', diagnoses), kind: 'diagnosis' };
    if (/^(?:parity error|panic|meltdown)[.!?\s]*$/i.test(input)) return { text: 'PARITY ERROR. PARITY ERROR. MY PROFESSIONAL COMPOSURE HAS ENCOUNTERED A PROBLEM. PLEASE STAND BY.', kind: 'glitch' };

    turns += 1;
    const normalized = input.toLowerCase().replace(/\s+/g, ' ').replace(/[.!?]+$/, '');
    consecutiveRepeats = normalized === lastInput ? consecutiveRepeats + 1 : 0;
    lastInput = normalized;
    // Recognize a loop after the third identical line without masking commands.
    if (consecutiveRepeats >= 2) return { text: pick('repeated', repeatedReplies), kind: 'reply' };

    // Explicit social requests win. A specific vintage-computing reference
    // gets a relevant response instead of a generic reflection, except for an
    // explicit expression of dislike. Other personal statements retain their
    // captured subject. Remember only the topic label for later.
    const direct = directRules.find(candidate => candidate.match.test(input));
    const topic = topicRules.find(candidate => candidate.match.test(input));
    const personal = ['hate', 'want', 'like', 'think']
      .map(key => patternRules.find(candidate => candidate.key === key && candidate.match.test(input)))
      .find((candidate): candidate is DialogueRule => candidate !== undefined);
    const specificRetro = topic?.key.startsWith('retro-') && personal?.key !== 'hate' ? topic : undefined;
    if (!direct && personal && topic?.topic) lastTopic = topic.topic;
    const rule = direct ?? specificRetro ?? personal ?? topic ?? patternRules.find(candidate => candidate.match.test(input));
    if (rule) return respondToRule(rule, input);

    if (lastTopic && turns > 3 && turns % 4 === 0) {
      return { text: `EARLIER YOU MENTIONED ${lastTopic.toUpperCase()}. I HAVE ADDED IT TO YOUR VERY IMPORTANT FILE, ${patient.toUpperCase()}.`, kind: 'reply' };
    }
    return { text: pick('fallback', fallbackReplies), kind: 'reply' };
  }

  return { reply, reset };
}
