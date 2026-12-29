import { classmates, teachers, type TeacherId, type Voice } from "./cast";
import type { Speaker } from "./types";

const STORAGE_KEY = "skillset.sound";
const listeners = new Set<() => void>();

export const soundPreference = {
  get: () => localStorage.getItem(STORAGE_KEY) === "on",
  getOnServer: () => false,
  set: (on: boolean) => {
    localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
    listeners.forEach((notify) => notify());
  },
  subscribe: (notify: () => void) => {
    listeners.add(notify);
    return () => listeners.delete(notify);
  },
};

const voiceOf = (who: Exclude<Speaker, "you">, teacher: TeacherId): Voice =>
  who === "teacher" ? teachers[teacher].voice : classmates[who].voice;

export const canSpeak = () => "speechSynthesis" in window;

/** Long enough to finish reading, short enough to feel like a conversation. */
export const readingTime = (text: string) => Math.max(1500, text.split(/\s+/).length * 210);

/** Reads a line aloud with the browser's own voice. Returns a function that stops it. */
export const speak = (who: Exclude<Speaker, "you">, teacher: TeacherId, text: string, onDone: () => void) => {
  const utterance = new SpeechSynthesisUtterance(text);
  Object.assign(utterance, voiceOf(who, teacher));

  let timer = 0;
  const after = (delay: number) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(onDone, delay);
  };
  utterance.onend = () => after(450);
  // Browsers refuse to speak before the first click, and some have no voices at all.
  // The line then stays up for as long as it takes to read.
  utterance.onerror = () => after(readingTime(text));
  after(5000 + text.length * 120);
  window.speechSynthesis.speak(utterance);

  return () => {
    utterance.onend = null;
    utterance.onerror = null;
    window.clearTimeout(timer);
    window.speechSynthesis.cancel();
  };
};

/** A school bell: two metallic partials hammered quickly. */
export const ringBell = () => {
  const audio = new AudioContext();
  const now = audio.currentTime;
  const out = audio.createGain();
  out.gain.value = 0.12;
  out.connect(audio.destination);

  for (let hit = 0; hit < 14; hit += 1) {
    for (const frequency of [1480, 2215, 3730]) {
      const at = now + hit * 0.075;
      const tone = audio.createOscillator();
      const envelope = audio.createGain();
      tone.frequency.value = frequency;
      envelope.gain.setValueAtTime(0.5, at);
      envelope.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
      tone.connect(envelope).connect(out);
      tone.start(at);
      tone.stop(at + 0.32);
    }
  }

  window.setTimeout(() => void audio.close(), 2000);
};
