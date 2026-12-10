import './style.css';
import { createConversation, createOpeningPicker } from './engine';
import { RobotVoice } from './audio';

const element = <T extends HTMLElement>(id: string): T => {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing element: ${id}`);
  return found as T;
};
const log = element<HTMLDivElement>('terminal-log');
const form = element<HTMLFormElement>('input-form');
const input = element<HTMLInputElement>('user-input');
const status = element<HTMLElement>('status-text');
const doctorStatus = element<HTMLElement>('doctor-status');
const sound = element<HTMLButtonElement>('sound-button');
const replay = element<HTMLButtonElement>('replay-button');
const help = element<HTMLButtonElement>('help-button');
const reset = element<HTMLButtonElement>('reset-button');
const voice = new RobotVoice();
const pickOpening = createOpeningPicker();
let conversation = createConversation();
let enteringName = true;
let patientName = 'HUMAN';
let glitchTimer: number | undefined;

function addMessage(who: 'doctor' | 'user' | 'system', text: string) {
  const row = document.createElement('div');
  row.className = `message message-${who}`;
  const label = document.createElement('span');
  label.className = 'message-label';
  label.textContent = who === 'doctor' ? 'DR. SBAITSO' : who === 'user' ? patientName.toUpperCase() : 'SYSTEM';
  const body = document.createElement('span');
  body.className = 'message-text';
  body.textContent = who === 'user' ? text.toUpperCase() : text;
  row.append(label, body);
  log.append(row);
  log.scrollTop = log.scrollHeight;
}
function audioFailed() {
  status.textContent = 'SPEECH UNAVAILABLE. TEXT MODE ACTIVE.';
  doctorStatus.textContent = 'TEXT MODE';
}
function unlockAudio() {
  if (!voice.isMuted) void voice.unlock().catch(audioFailed);
}
function speak(text: string) {
  void voice.speak(text).catch(audioFailed);
}
function doctor(text: string, vocal = true) {
  addMessage('doctor', text);
  if (vocal) speak(text);
  else voice.remember(text);
}
function begin() {
  voice.stop();
  window.clearTimeout(glitchTimer);
  document.body.classList.remove('glitching');
  enteringName = true;
  patientName = 'HUMAN';
  conversation = createConversation();
  log.replaceChildren();
  input.value = '';
  input.placeholder = 'TYPE YOUR NAME...';
  input.setAttribute('aria-label', 'Your name');
  doctorStatus.textContent = 'AWAITING PATIENT';
  status.textContent = 'READY. PRESS REPLAY TO HEAR THE GREETING.';
  doctor('HELLO. I AM DR. SBAITSO, YOUR PERSONAL COMPUTER PSYCHOLOGIST. WHAT IS YOUR NAME?', false);
  input.focus();
}
function processMessage(value: string) {
  const text = value.trim();
  if (!text) return;
  input.value = '';
  if (enteringName) {
    patientName = text.slice(0, 40);
    addMessage('user', patientName);
    conversation = createConversation(patientName);
    enteringName = false;
    input.placeholder = 'TELL ME ABOUT YOUR PROBLEMS...';
    input.setAttribute('aria-label', 'Your message');
    doctorStatus.textContent = 'IN SESSION';
    doctor(pickOpening(patientName));
    return;
  }
  addMessage('user', text);
  const result = conversation.reply(text);
  doctor(result.text);
  if (result.kind === 'glitch') {
    document.body.classList.remove('glitching');
    void document.body.offsetWidth;
    document.body.classList.add('glitching');
    doctorStatus.textContent = 'PARITY ERROR';
    window.clearTimeout(glitchTimer);
    glitchTimer = window.setTimeout(() => {
      document.body.classList.remove('glitching');
      doctorStatus.textContent = 'IN SESSION';
    }, 3500);
  }
}
form.addEventListener('submit', event => {
  event.preventDefault();
  unlockAudio();
  processMessage(input.value);
  input.focus();
});
sound.addEventListener('click', () => {
  voice.setMuted(!voice.isMuted);
  sound.setAttribute('aria-pressed', String(!voice.isMuted));
  sound.innerHTML = `<span class="key">F1</span> SOUND: ${voice.isMuted ? 'OFF' : 'ON'}`;
  status.textContent = voice.isMuted ? 'SOUND OFF.' : 'SOUND ON.';
  if (!voice.isMuted) unlockAudio();
  input.focus();
});
replay.addEventListener('click', () => { unlockAudio(); void voice.replay().catch(audioFailed); input.focus(); });
help.addEventListener('click', () => {
  unlockAudio();
  if (enteringName) doctor('FIRST, TYPE YOUR NAME AND PRESS ENTER. THEN TELL ME WHAT IS ON YOUR MIND.');
  else doctor(conversation.reply('help').text);
  input.focus();
});
reset.addEventListener('click', () => { unlockAudio(); begin(); });
document.addEventListener('keydown', event => {
  const buttons: Record<string, HTMLButtonElement> = { F1: sound, F2: replay, F3: help, F4: reset };
  const button = buttons[event.key];
  if (button) { event.preventDefault(); button.click(); }
});
begin();
