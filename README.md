# Dr. Sbaitso: The Doctor Is In

A lovingly questionable computer psychologist in your browser. This unofficial, DOS-inspired comedy game pairs a deliberately shallow, rule-based conversation engine with a wonderfully crunchy synthetic voice.

**[Play the live game](https://gnufred.dev/dr-sbaitso/)**

Tell the doctor what's on your mind, or bring up dial-up modems, DOS, old computers, programming, or classic games. He will offer an opinion. His qualifications have not been independently verified.

## Run it locally

You need [Node.js 24 LTS or Node.js 26 or newer](https://nodejs.org/) and npm.

```bash
npm ci
npm run dev
```

Open the local address printed by Vite. The first run may take a little time to prepare the voice assets. Press **F2 Replay** to hear the opening greeting, or enter your name and start talking. Browsers require a click or keypress before audio can play.

To check and build the project:

```bash
npm test
npm run build
```

The production build is a static site in `dist/`. Serve that directory with any static web server; no backend or API keys are needed. The preparation step copies the speech data and source/license notices into `public/` before development or production builds.

### GitHub Pages

Pushes to `main` run the [GitHub Pages workflow](.github/workflows/pages.yml), which installs dependencies, tests, builds, and deploys the site. The workflow builds for the `/dr-sbaitso/` URL path. To reproduce that build locally, run:

```bash
npm run build -- --base=/dr-sbaitso/
```

If you host a fork under a different subpath, change the `--base` value in the workflow to match it. A normal `npm run build` remains suitable for hosting at a domain root.

## How to play

- Type a message and press **Enter**.
- `HELP` lists the basic commands.
- `SAY your message` makes the doctor repeat your words aloud.
- `DIAGNOSIS` requests a completely unqualified assessment.
- `PARITY ERROR` or `PANIC` gives the doctor a brief technical difficulty.
- Use **F1** for sound, **F2** to replay the last line, **F3** for help, and **F4** to start a new session.

## How it works

The game is a TypeScript and Vite application. The conversation engine matches hand-written rules and chooses from response banks; there is no LLM or network conversation service. It remembers a small amount of context while the page is open and tries to avoid recent repetitions. Starting a new session or refreshing clears the conversation.

Speech is generated on the device by [Spellophone](https://github.com/Spelling-Creator/spellophone), an eSpeak NG WebAssembly wrapper, then processed with Web Audio for a suitably retro sound. The app does not send conversation text to a server. The site host still receives ordinary requests for page assets.

The main pieces are:

- `src/engine.ts` — matching, session state, and response selection.
- `src/dialogue.ts` and `src/retro.ts` — editable topics, patterns, and lines.
- `src/audio.ts` — local speech synthesis and playback.
- `src/main.ts` and `src/style.css` — the terminal interface.
- `src/*.test.ts` — conversation and audio tests.

## License and credits

This project is distributed under the **GNU General Public License, version 3 or later** (`GPL-3.0-or-later`). See [LICENSE.md](LICENSE.md) for the full text. The application uses Spellophone and [eSpeak NG](https://github.com/espeak-ng/espeak-ng); see the in-game **Source & Licenses** link for their notices and source links.

This is a fan-made parody inspired by Creative Labs' Dr. Sbaitso and Sound Blaster era. It contains no original DOS program, speech binaries, or Creative Labs artwork, and is not affiliated with or endorsed by Creative Labs. The game is for entertainment, not medical advice.
