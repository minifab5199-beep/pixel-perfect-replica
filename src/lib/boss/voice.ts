import { create } from "zustand";

import { doWork, parseWork } from "@/lib/browser/commands";

import { answer } from "./ayra";
import { nowIso, uid } from "./fmt";
import { play } from "./sound";
import { useBoss } from "./store";

export type Mouth = "closed" | "small" | "ee" | "ah" | "oh" | "oo";
type AyraState = {
  mode: "idle" | "listening" | "thinking" | "speaking";
  mouth: Mouth;
  heard: string;
  problem: string;
};

export const useAyra = create<AyraState>()(() => ({
  mode: "idle",
  mouth: "closed",
  heard: "",
  problem: "",
}));

/** The part of the browser's speech recognition this app uses; TypeScript ships no types for it. */
type Recognition = {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

let recognition: Recognition | null = null;
let ticker = 0;
let thinking = 0;
let turn = 0;

type Frame = { at: number; char: number; mouth: Mouth };

const VOWEL: Record<string, Mouth> = { a: "ah", e: "ee", i: "ee", y: "ee", o: "oh", u: "oo" };

/**
 * Turns a sentence into the mouth shapes of someone saying it: vowels open the mouth and last
 * longer, m, b and p close the lips, other consonants pass quickly, and punctuation is a pause.
 */
export function lipsFor(text: string): { frames: Frame[]; total: number } {
  const frames: Frame[] = [];
  let at = 0;
  const add = (char: number, mouth: Mouth, ms: number, most: number) => {
    const last = frames[frames.length - 1];
    // The same shape twice in a row is one longer movement, not two.
    if (last && last.mouth === mouth) {
      const held = at - last.at;
      at += Math.max(0, Math.min(ms, most - held));
      return;
    }
    frames.push({ at, char, mouth });
    at += ms;
  };
  const low = text.toLowerCase();
  for (let i = 0; i < low.length; i += 1) {
    const c = low.charAt(i);
    const next = low.charAt(i + 1);
    const ends = !/[a-z]/.test(next);
    if (/[.!?\n]/.test(c)) add(i, "closed", 340, 420);
    else if (/[,;:\u2014-]/.test(c)) add(i, "closed", 190, 260);
    else if (/\d/.test(c)) add(i, "ee", 170, 400);
    else if (VOWEL[c]) {
      // A final "e" after a consonant is silent: "phase", "close".
      const silent =
        c === "e" &&
        ends &&
        i > 1 &&
        /[a-z]/.test(low.charAt(i - 1)) &&
        !VOWEL[low.charAt(i - 1)] &&
        /[a-z]/.test(low.charAt(i - 2));
      if (!silent) add(i, VOWEL[c] ?? "ah", ends ? 125 : 105, 175);
    } else if (/[mbp]/.test(c)) add(i, "closed", 75, 95);
    else if (c === "w") add(i, "oo", 70, 90);
    else if (/[a-z]/.test(c)) add(i, "small", c === "h" ? 35 : 55, 85);
  }
  return { frames, total: at };
}

export function hush() {
  window.clearInterval(ticker);
  window.clearTimeout(thinking);
  turn += 1;
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  useAyra.setState({ mode: "idle", mouth: "closed" });
}

/** Moves AYRA's lips through the words as they are said, and speaks them aloud when her voice is on. */
export function speak(text: string) {
  hush();
  const { frames, total } = lipsFor(text);
  // Where in the mouth shapes she is, and how far she may go before the voice reaches the next word.
  let from = 0;
  let since = performance.now();
  let limit = Infinity;
  let aloud = false;
  let i = 0;
  const done = () => {
    window.clearInterval(ticker);
    useAyra.setState({ mode: "idle", mouth: "closed" });
  };
  const startOf = (char: number) => frames.find((f) => f.char >= char)?.at ?? total;
  useAyra.setState({ mode: "speaking" });
  if (useBoss.getState().prefs.voice && "speechSynthesis" in window) {
    const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
    const voice =
      voices.find((v) => /female|samantha|zira|heera|aria|jenny|neerja/i.test(v.name)) ??
      voices.find((v) => v.lang === "en-IN") ??
      voices[0];
    if (voice) {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.pitch = 1.08;
      u.onboundary = (e) => {
        // Each spoken word pulls the lips to that word, so they never run ahead of the voice.
        const gap = text.slice(e.charIndex).search(/\s/);
        from = startOf(e.charIndex);
        since = performance.now();
        limit = gap < 0 ? total : startOf(e.charIndex + gap + 1);
        i = 0;
      };
      u.onend = done;
      u.onerror = () => {
        aloud = false;
        limit = Infinity;
      };
      aloud = true;
      window.speechSynthesis.speak(u);
    }
  }
  ticker = window.setInterval(() => {
    const passed = performance.now() - since;
    const t = Math.min(from + passed, limit - 1);
    if (from + passed > total + (aloud ? 5000 : 120)) {
      done();
      return;
    }
    while ((frames[i + 1]?.at ?? Infinity) <= t) i += 1;
    const frame = frames[i];
    const waiting = t >= total || (aloud && from + passed > limit + 60);
    const mouth = !frame || frame.at > t || waiting ? "closed" : frame.mouth;
    if (useAyra.getState().mouth !== mouth) useAyra.setState({ mouth });
  }, 30);
}

/** One sentence from the Boss: AYRA carries it out, replies, and may point at a page. */
export function tellAyra(text: string, open?: (view: string) => void) {
  const said = text.trim();
  if (!said) return;
  hush();
  const partner = useBoss.getState().talkTo;
  const mine = turn;
  const add = (who: "boss" | "ayra", line: string, view?: string) =>
    useBoss.getState().quiet((s) => {
      s.chat.push({
        id: uid(),
        who,
        text: line,
        at: nowIso(),
        with: partner,
        ...(view ? { view } : {}),
      });
      s.chat = s.chat.slice(-200);
    });
  add("boss", said);
  useAyra.setState({ mode: "thinking", heard: "", problem: "" });
  thinking = window.setTimeout(async () => {
    const work = parseWork(said);
    const { reply, view } = work ? await doWork(work, partner) : answer(said, partner);
    add("ayra", reply, view);
    // The Boss moved on while she worked: keep the reply, but don't talk over him.
    if (mine !== turn) return;
    play("good");
    speak(reply);
    if (view) open?.(view);
  }, 420);
}

export function stopListening() {
  recognition?.stop();
}

export function listen(open?: (view: string) => void) {
  const w = window as unknown as Record<string, (new () => Recognition) | undefined>;
  const Ctor = w["SpeechRecognition"] ?? w["webkitSpeechRecognition"];
  hush();
  if (!Ctor) {
    useAyra.setState({
      problem: "This browser can't listen. Try Chrome or Edge, or type instead.",
    });
    return;
  }
  let finalText = "";
  let failed = false;
  recognition?.abort();
  const r = new Ctor();
  recognition = r;
  r.lang = "en-IN";
  r.interimResults = true;
  r.onresult = (e) => {
    finalText = Array.from(e.results)
      .map((x) => x[0]?.transcript ?? "")
      .join(" ");
    useAyra.setState({ heard: finalText });
  };
  r.onerror = (e) => {
    failed = true;
    const blocked = e.error === "not-allowed" || e.error === "service-not-allowed";
    useAyra.setState({
      problem: blocked
        ? "The microphone is blocked. Allow it in your browser, or open the panel in its own tab."
        : e.error === "no-speech"
          ? "I didn't hear anything. Tap the microphone and try again."
          : "I couldn't listen just now. Try again, or type instead.",
    });
  };
  r.onend = () => {
    if (recognition === r) recognition = null;
    useAyra.setState({ mode: "idle", heard: "" });
    if (!failed && finalText) tellAyra(finalText, open);
  };
  useAyra.setState({ mode: "listening", heard: "", problem: "" });
  try {
    r.start();
  } catch {
    useAyra.setState({
      mode: "idle",
      problem: "I couldn't start listening. Try again, or type instead.",
    });
  }
}
