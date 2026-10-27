import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useReadAloud } from "./useReadAloud";

class FakeUtterance {
  text: string;
  lang = "";
  voice: SpeechSynthesisVoice | null = null;
  onend: ((event: SpeechSynthesisEvent) => void) | null = null;
  onerror: ((event: SpeechSynthesisErrorEvent) => void) | null = null;
  onpause: ((event: SpeechSynthesisEvent) => void) | null = null;
  onresume: ((event: SpeechSynthesisEvent) => void) | null = null;
  onstart: ((event: SpeechSynthesisEvent) => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

function voice(lang: string, name: string) {
  return { default: false, lang, localService: true, name, voiceURI: name } as SpeechSynthesisVoice;
}

class FakeSynthesis {
  voices: SpeechSynthesisVoice[];
  listeners = new Set<EventListener>();
  speak = vi.fn((utterance: FakeUtterance) => utterance.onstart?.({} as SpeechSynthesisEvent));
  pause = vi.fn();
  resume = vi.fn();
  cancel = vi.fn();

  constructor(voices: SpeechSynthesisVoice[]) {
    this.voices = voices;
  }

  getVoices = vi.fn(() => this.voices);
  addEventListener = vi.fn((_type: string, listener: EventListenerOrEventListenerObject) => {
    if (typeof listener === "function") this.listeners.add(listener);
  });
  removeEventListener = vi.fn((_type: string, listener: EventListenerOrEventListenerObject) => {
    if (typeof listener === "function") this.listeners.delete(listener);
  });

  emitVoicesChanged() {
    for (const listener of this.listeners) listener(new Event("voiceschanged"));
  }
}

const speechSynthesisDescriptor = Object.getOwnPropertyDescriptor(window, "speechSynthesis");
const utteranceDescriptor = Object.getOwnPropertyDescriptor(window, "SpeechSynthesisUtterance");

function installSpeechSynthesis(voices: SpeechSynthesisVoice[]) {
  const synthesis = new FakeSynthesis(voices);
  Object.defineProperty(window, "speechSynthesis", {
    configurable: true,
    value: synthesis,
  });
  Object.defineProperty(window, "SpeechSynthesisUtterance", {
    configurable: true,
    value: FakeUtterance,
  });
  return synthesis;
}

afterEach(() => {
  if (speechSynthesisDescriptor) {
    Object.defineProperty(window, "speechSynthesis", speechSynthesisDescriptor);
  } else {
    Reflect.deleteProperty(window, "speechSynthesis");
  }
  if (utteranceDescriptor) {
    Object.defineProperty(window, "SpeechSynthesisUtterance", utteranceDescriptor);
  } else {
    Reflect.deleteProperty(window, "SpeechSynthesisUtterance");
  }
});

describe("useReadAloud", () => {
  it("selects a compatible voice and supports pause, resume, and stop", () => {
    const spanishVoice = voice("es_ES", "Spanish");
    const synthesis = installSpeechSynthesis([voice("en-US", "English"), spanishVoice]);
    const { result } = renderHook(() => useReadAloud("es"));

    act(() => result.current.start("Instrucciones ficticias"));

    const utterance = synthesis.speak.mock.calls[0]?.[0];
    expect(utterance?.text).toBe("Instrucciones ficticias");
    expect(utterance?.lang).toBe("es-ES");
    expect(utterance?.voice).toBe(spanishVoice);
    expect(result.current.state).toBe("speaking");
    expect(result.current.usingDefaultVoice).toBe(false);

    act(() => result.current.pause());
    expect(synthesis.pause).toHaveBeenCalledOnce();
    expect(result.current.state).toBe("paused");

    act(() => result.current.resume());
    expect(synthesis.resume).toHaveBeenCalledOnce();
    expect(result.current.state).toBe("speaking");

    act(() => result.current.stop());
    expect(synthesis.cancel).toHaveBeenCalled();
    expect(result.current.state).toBe("idle");
  });

  it("uses the browser default voice with an observable fallback", () => {
    const synthesis = installSpeechSynthesis([voice("fr-FR", "French")]);
    const { result } = renderHook(() => useReadAloud("en"));

    act(() => result.current.start("Demo instructions"));

    const utterance = synthesis.speak.mock.calls[0]?.[0];
    expect(utterance?.lang).toBe("en-US");
    expect(utterance?.voice).toBeNull();
    expect(result.current.usingDefaultVoice).toBe(true);
  });

  it("refreshes asynchronously loaded voices and cancels on language change", () => {
    const synthesis = installSpeechSynthesis([]);
    const { result, rerender } = renderHook(
      ({ language }: { language: "en" | "es" }) => useReadAloud(language),
      { initialProps: { language: "es" as "en" | "es" } },
    );
    synthesis.voices = [voice("es-MX", "Spanish Mexico")];
    act(() => synthesis.emitVoicesChanged());
    act(() => result.current.start("Texto"));
    expect(synthesis.speak.mock.calls[0]?.[0].voice?.lang).toBe("es-MX");

    rerender({ language: "en" });

    expect(synthesis.cancel).toHaveBeenCalled();
    expect(result.current.state).toBe("idle");
  });

  it("reports unsupported and failed synthesis safely", () => {
    Reflect.deleteProperty(window, "speechSynthesis");
    Reflect.deleteProperty(window, "SpeechSynthesisUtterance");
    const unsupported = renderHook(() => useReadAloud("es"));
    act(() => unsupported.result.current.start("Texto"));
    expect(unsupported.result.current.error).toBe("unavailable");
    unsupported.unmount();

    const synthesis = installSpeechSynthesis([]);
    synthesis.speak.mockImplementationOnce(() => {
      throw new Error("blocked");
    });
    const failed = renderHook(() => useReadAloud("es"));
    act(() => failed.result.current.start("Texto"));
    expect(failed.result.current.error).toBe("error");
    expect(failed.result.current.state).toBe("idle");
  });

  it("handles asynchronous utterance errors and permits a retry", () => {
    const synthesis = installSpeechSynthesis([voice("es-ES", "Spanish")]);
    const { result } = renderHook(() => useReadAloud("es"));
    act(() => result.current.start("Texto"));
    const failedUtterance = synthesis.speak.mock.calls[0]?.[0];

    act(() => failedUtterance?.onerror?.({} as SpeechSynthesisErrorEvent));

    expect(result.current.error).toBe("error");
    expect(result.current.state).toBe("idle");
    act(() => result.current.start("Nuevo texto"));
    expect(synthesis.speak).toHaveBeenCalledTimes(2);
    expect(result.current.state).toBe("speaking");
  });

  it("detaches the active utterance and cancels on unmount", () => {
    const synthesis = installSpeechSynthesis([voice("es-ES", "Spanish")]);
    const view = renderHook(() => useReadAloud("es"));
    act(() => view.result.current.start("Texto"));
    const utterance = synthesis.speak.mock.calls[0]?.[0];

    view.unmount();

    expect(synthesis.cancel).toHaveBeenCalled();
    expect(utterance?.onend).toBeNull();
    expect(utterance?.onerror).toBeNull();
  });
});
