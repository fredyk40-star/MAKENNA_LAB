"use client";

type SoundName = "success" | "notify" | "error" | "tap";

type Tone = {
  freq: number;
  duration: number;
  delay: number;
  endFreq?: number;
  gain?: number;
  type?: OscillatorType;
};

let audioContext: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (audioContext) return audioContext;
  const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  try {
    audioContext = new AudioCtor();
  } catch {
    audioContext = null;
  }
  return audioContext;
}

const TONES: Record<SoundName, Tone[]> = {
  success: [
    { freq: 523.25, duration: 0.12, delay: 0 },
    { freq: 659.25, duration: 0.12, delay: 0.12 },
    { freq: 783.99, duration: 0.18, delay: 0.24 },
  ],
  notify: [
    { freq: 880, duration: 0.12, delay: 0 },
    { freq: 659.25, duration: 0.16, delay: 0.14 },
  ],
  error: [
    { freq: 220, duration: 0.18, delay: 0 },
    { freq: 196, duration: 0.22, delay: 0.18 },
  ],
  // Soft, bubbly "pop" for kid-friendly button taps.
  tap: [{ freq: 720, endFreq: 420, duration: 0.07, delay: 0, gain: 0.1, type: "sine" }],
};

export function playSound(name: SoundName): void {
  const context = getContext();
  if (!context) return;
  if (context.state === "suspended") {
    void context.resume().catch(() => undefined);
  }
  const now = context.currentTime;
  for (const tone of TONES[name]) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = tone.type ?? "sine";
    oscillator.frequency.setValueAtTime(tone.freq, now + tone.delay);
    const start = now + tone.delay;
    const end = start + tone.duration;
    if (tone.endFreq && tone.endFreq > 0) {
      oscillator.frequency.exponentialRampToValueAtTime(tone.endFreq, end);
    }
    const peak = tone.gain ?? 0.18;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(end + 0.05);
  }
}
