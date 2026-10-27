import { useEffect, useRef, useState } from "react";

export type ReadAloudState = "idle" | "speaking" | "paused";
export type ReadAloudError = "control" | "error" | "unavailable";

function normalizeLanguage(language: string) {
  return language.replaceAll("_", "-").toLowerCase();
}

function findCompatibleVoice(voices: SpeechSynthesisVoice[], language: string) {
  const normalizedLanguage = normalizeLanguage(language);
  const exact = voices.find((voice) => normalizeLanguage(voice.lang) === normalizedLanguage);
  if (exact) return exact;
  const baseLanguage = normalizedLanguage.split("-")[0];
  return voices.find((voice) => normalizeLanguage(voice.lang).split("-")[0] === baseLanguage);
}

function detachUtterance(utterance: SpeechSynthesisUtterance) {
  utterance.onend = null;
  utterance.onerror = null;
  utterance.onpause = null;
  utterance.onresume = null;
  utterance.onstart = null;
}

export function useReadAloud(language: "en" | "es") {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [state, setState] = useState<ReadAloudState>("idle");
  const [error, setError] = useState<ReadAloudError | null>(null);
  const [usingDefaultVoice, setUsingDefaultVoice] = useState(false);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const languageRef = useRef(language);

  useEffect(() => {
    const synthesis = window.speechSynthesis;
    const available = Boolean(synthesis && window.SpeechSynthesisUtterance);
    setSupported(available);
    if (!available) return;

    const updateVoices = () => {
      voicesRef.current = synthesis.getVoices();
    };
    updateVoices();
    synthesis.addEventListener("voiceschanged", updateVoices);
    return () => synthesis.removeEventListener("voiceschanged", updateVoices);
  }, []);

  useEffect(() => {
    if (languageRef.current === language) return;
    languageRef.current = language;
    const utterance = utteranceRef.current;
    utteranceRef.current = null;
    if (utterance) detachUtterance(utterance);
    window.speechSynthesis?.cancel();
    setState("idle");
    setError(null);
    setUsingDefaultVoice(false);
  }, [language]);

  useEffect(
    () => () => {
      const utterance = utteranceRef.current;
      utteranceRef.current = null;
      if (utterance) detachUtterance(utterance);
      window.speechSynthesis?.cancel();
    },
    [],
  );

  function stop() {
    const utterance = utteranceRef.current;
    utteranceRef.current = null;
    if (utterance) detachUtterance(utterance);
    try {
      window.speechSynthesis?.cancel();
      setError(null);
    } catch {
      setError("control");
    }
    setState("idle");
    setUsingDefaultVoice(false);
  }

  function start(text: string) {
    const synthesis = window.speechSynthesis;
    if (!synthesis || !window.SpeechSynthesisUtterance) {
      setSupported(false);
      setError("unavailable");
      setState("idle");
      return;
    }

    stop();
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      const requestedLanguage = languageRef.current === "en" ? "en-US" : "es-ES";
      const voices = voicesRef.current.length > 0 ? voicesRef.current : synthesis.getVoices();
      const voice = findCompatibleVoice(voices, requestedLanguage);
      utterance.lang = requestedLanguage;
      if (voice) utterance.voice = voice;
      setUsingDefaultVoice(!voice);
      utterance.onstart = () => {
        if (utteranceRef.current === utterance) setState("speaking");
      };
      utterance.onpause = () => {
        if (utteranceRef.current === utterance) setState("paused");
      };
      utterance.onresume = () => {
        if (utteranceRef.current === utterance) setState("speaking");
      };
      utterance.onend = () => {
        if (utteranceRef.current !== utterance) return;
        utteranceRef.current = null;
        setState("idle");
      };
      utterance.onerror = () => {
        if (utteranceRef.current !== utterance) return;
        utteranceRef.current = null;
        detachUtterance(utterance);
        setError("error");
        setState("idle");
      };
      utteranceRef.current = utterance;
      setError(null);
      setState("speaking");
      synthesis.speak(utterance);
    } catch {
      utteranceRef.current = null;
      setError("error");
      setState("idle");
    }
  }

  function pause() {
    if (state !== "speaking") return;
    try {
      window.speechSynthesis.pause();
      setState("paused");
    } catch {
      setError("control");
    }
  }

  function resume() {
    if (state !== "paused") return;
    try {
      window.speechSynthesis.resume();
      setState("speaking");
    } catch {
      setError("control");
    }
  }

  return {
    error,
    pause,
    resume,
    start,
    state,
    stop,
    supported,
    usingDefaultVoice,
  };
}
