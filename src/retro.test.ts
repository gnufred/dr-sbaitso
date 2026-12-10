import { describe, expect, it } from 'vitest';
import { createConversation } from './engine';
import { retroRules } from './retro';

const retroTopics: ReadonlyArray<readonly [string, string]> = [
  ['I miss my Sound Blaster card', 'retro-sound-card'],
  ['I had an IRQ 5 conflict', 'retro-sound-card'],
  ['editing autoexec.bat', 'retro-dos-boot'],
  ['I needed more conventional memory', 'retro-dos-memory'],
  ['I had an Amiga 500', 'retro-amiga'],
  ['the Commodore 64 was amazing', 'retro-commodore'],
  ['load "*",8,1', 'retro-commodore'],
  ['my old ZX Spectrum', 'retro-spectrum'],
  ['an Atari ST', 'retro-atari'],
  ['I used HyperCard', 'retro-old-mac'],
  ['I used an Amstrad CPC', 'retro-other-machines'],
  ['waiting for a cassette to load', 'retro-cassette'],
  ['I found an old floppy disk', 'retro-floppy'],
  ['my old 3.5 inch disk drive', 'retro-floppy'],
  ['I had an Iomega zip drive', 'retro-optical'],
  ['the dial-up modem was noisy', 'retro-dialup'],
  ['I used a BBS on DOS', 'retro-bbs'],
  ['I spent years on IRC', 'retro-chat'],
  ['my Geocities page had a guestbook', 'retro-web'],
  ['downloading files with FTP', 'retro-file-transfer'],
  ['that shareware demo was fun', 'retro-shareware'],
  ['where is the code wheel?', 'retro-copy-protection'],
  ['I loved Monkey Island', 'retro-adventures'],
  ['I played Doom in MS-DOS', 'retro-games'],
  ['we had a LAN party', 'retro-lan'],
  ['my 486 had a turbo button', 'retro-hardware'],
  ['I forgot the BIOS password', 'retro-bios'],
  ['that CRT was heavy', 'retro-crt'],
  ['I had a dot matrix printer', 'retro-printer'],
  ['I learned the 6502', 'retro-cpus'],
  ['I remember int 21h', 'retro-assembly'],
  ['I wrote qbasic', 'retro-basic'],
  ['I wrote BASIC', 'retro-basic-uppercase'],
  ['I learned Pascal', 'retro-pascal'],
  ['I coded in C++', 'retro-c'],
  ['I used FORTRAN', 'retro-languages'],
  ['I wrote a Perl script', 'retro-perl'],
  ['binary search is interesting', 'retro-algorithms'],
  ['what do you think about Grace Hopper?', 'retro-history'],
  ['I miss the demoscene', 'retro-demoscene'],
  ['my makefile was broken', 'retro-tools'],
  ['I used CVS for source control', 'retro-vcs'],
  ['I installed Slackware', 'retro-unix'],
  ['I ran OS/2 Warp', 'retro-os'],
  ['I worried about Y2K', 'retro-year2000'],
  ['I use DOSBox', 'retro-emulation'],
  ['I miss MS-DOS', 'retro-dos'],
  ['I used Windows 95', 'retro-windows'],
];

describe('retro computing conversation', () => {
  it('has a deep pool of themed replies', () => {
    expect(retroRules.length).toBeGreaterThanOrEqual(35);
    expect(retroRules.reduce((sum, rule) => sum + rule.replies.length, 0)).toBeGreaterThanOrEqual(180);
  });

  it.each(retroTopics)('recognizes "%s" as %s and uses that response bank', (input, expectedKey) => {
    const rule = retroRules.find(candidate => candidate.match.test(input));
    expect(rule?.key).toBe(expectedKey);
    const reply = createConversation('Pat', () => 0).reply(input);
    expect(rule?.replies.some(line => reply.text.endsWith(line))).toBe(true);
  });

  it('prioritizes specific computing references over generic personal statements and computer topics', () => {
    const examples: ReadonlyArray<readonly [string, string]> = [
      ['I like my Sound Blaster', 'retro-sound-card'],
      ['I think Doom is fun', 'retro-games'],
      ['I like QBasic', 'retro-basic'],
      ['I miss my old BBS in DOS', 'retro-bbs'],
    ];
    for (const [input, key] of examples) {
      const bank = retroRules.find(rule => rule.key === key)!;
      expect(bank.replies).toContain(createConversation('Pat', () => 0).reply(input).text);
    }
  });

  it('avoids several recent answers in the same nostalgic subject', () => {
    const doctor = createConversation('Pat', () => 0);
    const replies = ['my modem', 'dial-up was slow', 'my 56k modem', 'I hear the busy signal']
      .map(input => doctor.reply(input).text);
    expect(new Set(replies).size).toBe(4);
  });

  it('keeps literal speech commands and avoids obvious false matches', () => {
    expect(createConversation('Pat', () => 0).reply('say I miss DOS'))
      .toEqual({ kind: 'say', text: 'I miss DOS' });
    expect(retroRules.find(rule => rule.match.test('I am learning basic math'))).toBeUndefined();
    expect(retroRules.find(rule => rule.match.test('I rated it 3.5'))).toBeUndefined();
    expect(retroRules.find(rule => rule.match.test('my friend likes cooking'))).toBeUndefined();
    expect(createConversation('Pat', () => 0).reply("I don't like DOS").text).toContain('DOS THAT BOTHERS YOU');
  });
});
