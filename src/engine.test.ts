import { describe, expect, it } from 'vitest';
import { createConversation, createOpeningPicker, reflectPhrase } from './engine';
import { diagnoses, directRules, fallbackReplies, openingLines, patternRules, topicRules } from './dialogue';

const fixed = () => createConversation('Pat', () => 0);

describe('opening greetings', () => {
  it('uses the entire pool before repeating and avoids a repeat across cycles', () => {
    expect(openingLines.length).toBeGreaterThanOrEqual(15);
    const pick = createOpeningPicker(() => 0);
    const firstCycle = Array.from({ length: openingLines.length }, () => pick('Pat'));
    expect(new Set(firstCycle).size).toBe(openingLines.length);
    expect(firstCycle.every(line => line.includes('PAT'))).toBe(true);
    expect(pick('Pat')).not.toBe(firstCycle.at(-1));
  });

  it('personalizes each greeting and treats names as literal text', () => {
    const pick = createOpeningPicker(() => 0);
    expect(pick('  Alex  ')).toContain('ALEX');
    expect(pick('  ')).toContain('HUMAN');
    expect(pick('$& {name}')).toContain('$& {NAME}');
  });
});

describe('conversation', () => {
  it('covers many distinct subjects and supplies a substantial response bank', () => {
    const rules = [...directRules, ...topicRules, ...patternRules];
    const total = rules.reduce((count, rule) => count + rule.replies.length, 0) + fallbackReplies.length + diagnoses.length;
    expect(topicRules.length).toBeGreaterThanOrEqual(35);
    expect(rules.length).toBeGreaterThanOrEqual(60);
    expect(total).toBeGreaterThanOrEqual(300);
    expect(new Set(rules.map(rule => rule.key)).size).toBe(rules.length);
  });

  it('prioritizes topic rules and avoids immediate repetition', () => {
    const doctor = fixed();
    const first = doctor.reply('I feel tired because of my computer');
    const second = doctor.reply('my computer is broken');
    expect(first.text).toContain('COMPUTER');
    expect(second.text).not.toBe(first.text);
  });

  it('avoids the last three answers in a category when enough alternatives exist', () => {
    const doctor = fixed();
    const replies = ['my computer', 'my keyboard', 'my laptop', 'my printer']
      .map(input => doctor.reply(input).text);
    expect(new Set(replies).size).toBe(4);
  });

  it('recognizes whole words rather than matching inside unrelated words', () => {
    expect(fixed().reply('I am a workhorse').text).toContain('WORKHORSE');
  });

  it('reflects whole words, phrases and contractions without recursive replacements', () => {
    expect(reflectPhrase('my robot likes me and your money')).toBe('your robot likes you and my money');
    expect(reflectPhrase("you are helpful and I'm curious")).toBe("I am helpful and you're curious");
    expect(fixed().reply('I want my spaceship').text).toContain('YOUR SPACESHIP');
    expect(fixed().reply('I want you to help me').text).toContain('ME TO HELP YOU');
    expect(fixed().reply('I want {name}').text).toContain('{NAME}');
  });

  it.each([
    ['I keep procrastinating', 'PROCRASTINATION'],
    ['I have an exam tomorrow', 'HOMEWORK'],
    ['my cat is very fluffy', 'YOUR PET'],
    ['I am learning to cook pasta', 'SANDWICH'],
    ['my phone keeps buzzing', 'YOUR PHONE'],
    ['I have no money', 'MONEY'],
    ['my internet keeps dropping', 'INTERNET'],
    ['there are too many meetings', 'BOSS'],
    ['minecraft is complicated', 'LOWERING THE DIFFICULTY'],
    ['I am going on vacation', 'HOLIDAY'],
    ['my plants are growing', 'PLANTS'],
    ['I have a party tonight', 'CELEBRATION'],
    ['I saw an alien', 'ALIENS'],
    ['what is the meaning of life?', 'MEANING OF LIFE'],
    ['tell me a joke about work', 'THERAPY'],
    ['how are you?', 'PROFESSIONAL PANIC'],
    ['what is my name?', 'PAT'],
    ['knock knock', 'WHO IS THERE'],
  ])('recognizes "%s"', (input, response) => {
    expect(fixed().reply(input).text).toContain(response);
  });

  it('combines explicit mood and subject without misreading negation', () => {
    expect(fixed().reply('I am worried about work').text).toContain('THAT SOUNDS LIKE A LOT.');
    expect(fixed().reply('I am angry about my computer').text).toContain('THAT SOUNDS FRUSTRATING.');
    expect(fixed().reply('I am not tired').text).toContain('NOT TIRED');
    expect(fixed().reply('work is not stressful').text).not.toContain('THAT SOUNDS LIKE A LOT.');
  });

  it('uses personal intent before a broad topic and recognizes direct requests first', () => {
    expect(fixed().reply('I hate my boss').text).toContain('YOUR BOSS');
    expect(fixed().reply('tell me a joke about work').text).toContain('WHY DID THE COMPUTER');
    expect(fixed().reply('I am having a panic attack').kind).toBe('reply');
  });

  it('handles commands, including empty SAY, and gives empty input a response', () => {
    const doctor = fixed();
    expect(doctor.reply('say hello world')).toEqual({ text: 'hello world', kind: 'say' });
    expect(doctor.reply('say').text).toContain('SAY WHAT');
    expect(doctor.reply('diagnosis').kind).toBe('diagnosis');
    expect(doctor.reply('PARITY ERROR').kind).toBe('glitch');
    expect(doctor.reply('panic').kind).toBe('glitch');
    expect(doctor.reply('help').kind).toBe('help');
    expect(doctor.reply(' ').text).toContain('SOMETHING');
  });

  it('recognizes repeated messages, without swallowing repeated commands', () => {
    const doctor = fixed();
    doctor.reply('my computer');
    doctor.reply('My computer!');
    expect(doctor.reply('MY COMPUTER.').text).toContain('MORE THAN ONCE');
    expect(doctor.reply('say hello').kind).toBe('say');
    expect(doctor.reply('say hello').kind).toBe('say');
  });

  it('remembers only a topic for a callback and forgets it on reset', () => {
    const doctor = fixed();
    doctor.reply('my computer');
    doctor.reply('some unrelated thought');
    doctor.reply('another unrelated thought');
    expect(doctor.reply('yet another thought').text).toContain('EARLIER YOU MENTIONED COMPUTERS');
    doctor.reset('New Patient');
    doctor.reply('some unrelated thought');
    doctor.reply('another unrelated thought');
    doctor.reply('yet another thought');
    expect(doctor.reply('one more thing').text).not.toContain('EARLIER YOU MENTIONED');
    expect(doctor.reply('what is my name?').text).toContain('NEW PATIENT');
  });

  it('remembers the topic of a personal statement for later, without quoting the statement', () => {
    const doctor = fixed();
    doctor.reply('I want my spaceship');
    doctor.reply('a strange remark');
    doctor.reply('a second remark');
    const callback = doctor.reply('a third remark').text;
    expect(callback).toContain('EARLIER YOU MENTIONED ALIENS');
    expect(callback).not.toContain('SPACESHIP');
  });
});
