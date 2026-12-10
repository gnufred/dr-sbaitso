import { afterEach, describe, expect, it, vi } from 'vitest';

// Exercise the real synthesizer while substituting the browser's audio device.
vi.mock('@spelling-creator/spellophone/browser', async () => {
  const node = await import('@spelling-creator/spellophone/node');
  return { createEspeak: () => node.createEspeak(), toFloat32: node.toFloat32 };
});

class FakeNode {
  connect<T>(next: T): T { return next; }
  disconnect() {}
}
class FakeSource extends FakeNode {
  buffer: { samples: Float32Array } | null = null;
  onended: (() => void) | null = null;
  started = false;
  stopped = false;
  start() { this.started = true; }
  stop() { this.stopped = true; }
}
class FakeAudioContext {
  static current: FakeAudioContext;
  state = 'running';
  destination = new FakeNode();
  sources: FakeSource[] = [];
  constructor() { FakeAudioContext.current = this; }
  resume() { return Promise.resolve(); }
  createBuffer(_channels: number, length: number, sampleRate: number) {
    const buffer = { samples: new Float32Array(length), sampleRate, copyToChannel(samples: Float32Array) { this.samples.set(samples); } };
    return buffer;
  }
  createBufferSource() { const source = new FakeSource(); this.sources.push(source); return source; }
  createBiquadFilter() { return Object.assign(new FakeNode(), { type: '', frequency: { value: 0 } }); }
  createGain() { return Object.assign(new FakeNode(), { gain: { value: 0 } }); }
}

afterEach(() => vi.unstubAllGlobals());

describe('RobotVoice', () => {
  it('starts a non-silent speech buffer and respects mute', async () => {
    vi.stubGlobal('window', { AudioContext: FakeAudioContext });
    vi.stubGlobal('document', { baseURI: 'https://example.test/' });
    const { RobotVoice } = await import('./audio');
    const voice = new RobotVoice();
    await voice.unlock();
    voice.remember('Hello. I am a very serious doctor.');
    await voice.replay();
    const context = FakeAudioContext.current;
    expect(context.sources).toHaveLength(1);
    expect(context.sources[0].started).toBe(true);
    const samples = context.sources[0].buffer!.samples;
    expect(samples.length).toBeGreaterThan(22050);
    expect(samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0)).toBeGreaterThan(0.1);
    voice.setMuted(true);
    expect(context.sources[0].stopped).toBe(true);
    await voice.speak('This must not play.');
    expect(context.sources).toHaveLength(1);
  });
});
