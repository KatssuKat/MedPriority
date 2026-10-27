import { useEffect, useRef, useState } from "react";
import {
  createSpeechRecognition,
  getMicrophonePermission,
  type MicrophonePermission,
  type SpeechRecognitionErrorCode,
  type SpeechRecognitionLike,
  supportsSpeechRecognition,
} from "@/kiosk/speechRecognition";

export type VoiceCaptureState = "idle" | "requesting" | "listening" | "stopping";
export type VoiceCaptureError =
  | "audioCapture"
  | "control"
  | "languageUnsupported"
  | "network"
  | "noSpeech"
  | "permissionDenied"
  | "start"
  | "unavailable";

function detachRecognition(recognition: SpeechRecognitionLike) {
  recognition.onstart = null;
  recognition.onresult = null;
  recognition.onerror = null;
  recognition.onend = null;
}

function abortRecognition(recognition: SpeechRecognitionLike) {
  detachRecognition(recognition);
  try {
    recognition.abort();
  } catch {
    // Cleanup must remain best-effort across browser implementations.
  }
}

function mapRecognitionError(error: SpeechRecognitionErrorCode): VoiceCaptureError | null {
  switch (error) {
    case "aborted":
      return null;
    case "audio-capture":
      return "audioCapture";
    case "language-not-supported":
      return "languageUnsupported";
    case "network":
      return "network";
    case "no-speech":
      return "noSpeech";
    case "not-allowed":
    case "service-not-allowed":
      return "permissionDenied";
    default:
      return "start";
  }
}

export function useVoiceCapture(language: string) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [permission, setPermission] = useState<MicrophonePermission>("unknown");
  const [state, setState] = useState<VoiceCaptureState>("idle");
  const [error, setError] = useState<VoiceCaptureError | null>(null);
  const [transcript, setTranscript] = useState("");
  const [draftAvailable, setDraftAvailable] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const requestRef = useRef(0);
  const languageRef = useRef(language);

  useEffect(() => {
    setSupported(supportsSpeechRecognition(window));
  }, []);

  useEffect(() => {
    if (languageRef.current === language) return;
    languageRef.current = language;
    if (!recognitionRef.current) return;

    setState("stopping");
    try {
      recognitionRef.current.stop();
    } catch {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      abortRecognition(recognition);
      setError("control");
      setState("idle");
    }
  }, [language]);

  useEffect(
    () => () => {
      requestRef.current += 1;
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      if (!recognition) return;
      abortRecognition(recognition);
    },
    [],
  );

  async function start() {
    if (recognitionRef.current || state === "requesting") return;
    if (!supportsSpeechRecognition(window)) {
      setSupported(false);
      setError("unavailable");
      return;
    }

    const request = ++requestRef.current;
    setError(null);
    setTranscript("");
    setDraftAvailable(false);
    setState("requesting");
    const currentPermission = await getMicrophonePermission();
    if (request !== requestRef.current) return;
    setPermission(currentPermission);

    if (currentPermission === "denied") {
      setError("permissionDenied");
      setState("idle");
      return;
    }

    let recognition: SpeechRecognitionLike | null;
    try {
      recognition = createSpeechRecognition();
    } catch {
      setError("start");
      setState("idle");
      return;
    }
    if (!recognition) {
      setSupported(false);
      setError("unavailable");
      setState("idle");
      return;
    }

    recognition.lang = languageRef.current === "en" ? "en-US" : "es-ES";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => {
      setPermission("granted");
      setState("listening");
    };
    recognition.onresult = (event) => {
      let nextTranscript = "";
      for (let index = 0; index < event.results.length; index += 1) {
        nextTranscript += event.results[index]?.[0]?.transcript ?? "";
      }
      setTranscript(nextTranscript.trimStart());
      setDraftAvailable(true);
      setError(null);
    };
    recognition.onerror = (event) => {
      const nextError = mapRecognitionError(event.error);
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
        abortRecognition(recognition);
      }
      if (nextError === "permissionDenied") setPermission("denied");
      setError(nextError);
      setState("idle");
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) recognitionRef.current = null;
      setState("idle");
    };
    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      detachRecognition(recognition);
      setError("start");
      setState("idle");
    }
  }

  function stop() {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    setState("stopping");
    try {
      recognition.stop();
    } catch {
      recognitionRef.current = null;
      abortRecognition(recognition);
      setError("control");
      setState("idle");
    }
  }

  function clear() {
    requestRef.current += 1;
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      abortRecognition(recognition);
    }
    setTranscript("");
    setDraftAvailable(false);
    setError(null);
    setPermission("unknown");
    setState("idle");
  }

  return {
    clear,
    draftAvailable,
    error,
    permission,
    setTranscript,
    start,
    state,
    stop,
    supported,
    transcript,
  };
}
