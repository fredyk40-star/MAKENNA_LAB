import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class MockUtterance {
  lang = "";
  voice: unknown = null;
  rate = 1;
  pitch = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;

  constructor(readonly text: string) {}
}

describe("shared speech engine", () => {
  let engine: typeof import("@/lib/speech/engine");
  let synthesis: {
    paused: boolean;
    speaking: boolean;
    pending: boolean;
    getVoices: ReturnType<typeof vi.fn>;
    addEventListener: ReturnType<typeof vi.fn>;
    removeEventListener: ReturnType<typeof vi.fn>;
    resume: ReturnType<typeof vi.fn>;
    cancel: ReturnType<typeof vi.fn>;
    speak: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    vi.resetModules();
    vi.useFakeTimers();
    synthesis = {
      paused: false,
      speaking: false,
      pending: false,
      getVoices: vi.fn(() => [
        { name: "Local English", lang: "en-GB", localService: true, default: true },
      ]),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      resume: vi.fn(() => {
        synthesis.paused = false;
      }),
      cancel: vi.fn(() => {
        synthesis.speaking = false;
      }),
      speak: vi.fn((utterance: MockUtterance) => {
        synthesis.speaking = true;
        utterances.push(utterance);
      }),
    };
    const utterances: MockUtterance[] = [];
    vi.stubGlobal("window", {
      speechSynthesis: synthesis,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
    });
    vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
    engine = await import("@/lib/speech/engine");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("starts the first utterance synchronously without cancelling an idle synthesizer", () => {
    expect(engine.speak("Read this question", { id: "quiz-question" })).toBe(true);

    expect(synthesis.cancel).not.toHaveBeenCalled();
    expect(synthesis.speak).toHaveBeenCalledTimes(1);
    const utterance = synthesis.speak.mock.calls[0]?.[0] as MockUtterance;
    expect(utterance.text).toBe("Read this question");
    expect(utterance.voice).toMatchObject({ name: "Local English", localService: true });
  });

  it("waits until after cancel before speaking a replacement utterance", () => {
    engine.speak("First question", { id: "first" });
    engine.speak("Second question", { id: "second" });

    expect(synthesis.cancel).toHaveBeenCalledTimes(1);
    expect(synthesis.speak).toHaveBeenCalledTimes(1);
    vi.runOnlyPendingTimers();
    expect(synthesis.speak).toHaveBeenCalledTimes(2);
  });

  it("resumes a paused device speech queue before speaking", () => {
    synthesis.paused = true;

    engine.speak("Read this question");

    expect(synthesis.resume).toHaveBeenCalledOnce();
    expect(synthesis.speak).toHaveBeenCalledOnce();
  });

  it("does not speak when only network voices are installed", () => {
    synthesis.getVoices.mockReturnValue([
      { name: "Cloud voice", lang: "en-GB", localService: false },
    ]);

    expect(engine.speak("Keep this question on-device")).toBe(false);
    expect(synthesis.speak).not.toHaveBeenCalled();
    expect(synthesis.cancel).not.toHaveBeenCalled();
  });

  it("reports device playback errors without exposing browser details in the UI contract", () => {
    const onError = vi.fn();
    engine.speak("Read this question", { onError });
    const utterance = synthesis.speak.mock.calls[0]?.[0] as MockUtterance;

    utterance.onerror?.({ error: "synthesis-failed" });

    expect(onError).toHaveBeenCalledWith("synthesis-failed");
    expect(engine.getSpeechSnapshot().speakingId).toBeNull();
  });

  it("clears a stuck speaking state when the browser never starts playback", () => {
    const onError = vi.fn();
    engine.speak("Read this question", { onError });

    vi.advanceTimersByTime(8_000);

    expect(onError).toHaveBeenCalledWith("start_timeout");
    expect(engine.getSpeechSnapshot().speakingId).toBeNull();
  });
});
