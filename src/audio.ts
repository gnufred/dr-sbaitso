import { createEspeak, toFloat32 } from '@spelling-creator/spellophone/browser';
import wasmUrl from '@spelling-creator/spellophone/wasm/espeak-ng.wasm?url';

type Synthesizer = Awaited<ReturnType<typeof createEspeak>>;

/** A local, deliberately low-fidelity voice. Text interaction remains independent. */
export class RobotVoice {
  private context: AudioContext | null = null;
  private engine: Promise<Synthesizer> | null = null;
  private source: AudioBufferSourceNode | null = null;
  private lastText = '';
  private generation = 0;
  private muted = false;
  private failed = false;

  get isMuted(): boolean {
    return this.muted;
  }

  /** False after voice initialization fails; the rest of the game can still run. */
  get available(): boolean {
    return !this.failed;
  }

  /** Call directly in a click/key handler, before awaiting anything else. */
  async unlock(): Promise<void> {
    if (!this.context) {
      const AudioContextConstructor = window.AudioContext ||
        (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextConstructor) {
        this.failed = true;
        throw new Error('Web Audio is unavailable');
      }
      this.context = new AudioContextConstructor();
    }

    // Invoke resume synchronously while the browser still recognizes the gesture.
    const resumed = this.context.state === 'suspended' ? this.context.resume() : Promise.resolve();
    if (!this.engine) {
      const dataUrl = new URL('espeak-ng-data/', document.baseURI).href;
      this.engine = createEspeak({
        dataUrl,
        // Vite's dependency pre-bundling moves the Emscripten glue, so its
        // inferred relative URL can point at an HTML fallback in development.
        // Importing the asset explicitly works in both dev and built sites.
        wasmUrl,
        fallback: () => import('@spelling-creator/spellophone/wasm2js'),
      }).then((engine) => {
        engine.setVoice('en-us');
        this.failed = false;
        return engine;
      }).catch((error: unknown) => {
        this.failed = true;
        this.engine = null; // A later click can retry after a transient fetch failure.
        throw error;
      });
    }
    await Promise.all([resumed, this.engine]);
  }

  /** Keep a line available to replay even if it was displayed before audio was unlocked. */
  remember(text: string): void {
    this.lastText = text;
  }

  /** Replaces any current line rather than queuing an endlessly talking doctor. */
  async speak(text: string): Promise<void> {
    this.lastText = text;
    this.stop();
    if (!text.trim() || this.muted) return;
    const generation = this.generation;
    await this.unlock();
    if (generation !== this.generation || this.muted || !this.context || !this.engine) return;

    const engine = await this.engine;
    const result = engine.synthesize(text, { rate: 155, pitch: 32, range: 8, volume: 95 });
    if (!result.samples.length || generation !== this.generation) return;

    // Hold each pair of samples and quantize to 8 bits for a crunchy DAC character.
    const samples = toFloat32(result.samples);
    for (let i = 0; i < samples.length; i += 2) {
      const sample = Math.round(samples[i] * 127) / 127;
      samples[i] = sample;
      if (i + 1 < samples.length) samples[i + 1] = sample;
    }
    const buffer = this.context.createBuffer(1, samples.length, result.sampleRate);
    buffer.copyToChannel(samples, 0);
    const source = this.context.createBufferSource();
    const highpass = this.context.createBiquadFilter();
    const lowpass = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    highpass.type = 'highpass';
    highpass.frequency.value = 180;
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 3400;
    gain.gain.value = 0.8;
    source.buffer = buffer;
    source.connect(highpass).connect(lowpass).connect(gain).connect(this.context.destination);
    source.onended = () => {
      source.disconnect();
      highpass.disconnect();
      lowpass.disconnect();
      gain.disconnect();
      if (this.source === source) this.source = null;
    };
    this.source = source;
    source.start();
  }

  async replay(): Promise<void> {
    if (this.lastText) await this.speak(this.lastText);
  }

  stop(): void {
    this.generation += 1;
    if (this.source) {
      this.source.stop();
      this.source = null;
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stop();
  }
}
