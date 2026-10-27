export type SpeechRecognitionErrorCode =
  | "aborted"
  | "audio-capture"
  | "bad-grammar"
  | "language-not-supported"
  | "network"
  | "no-speech"
  | "not-allowed"
  | "service-not-allowed";

export interface SpeechRecognitionAlternativeLike {
  readonly confidence: number;
  readonly transcript: string;
}

export interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    readonly [index: number]: SpeechRecognitionResultLike;
  };
}

export interface SpeechRecognitionErrorEventLike {
  readonly error: SpeechRecognitionErrorCode;
  readonly message?: string;
}

export interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onstart: (() => void) | null;
  abort(): void;
  start(): void;
  stop(): void;
}

export interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionLike;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export type MicrophonePermission = PermissionState | "unknown";

export function createSpeechRecognition(target: Window = window): SpeechRecognitionLike | null {
  const Recognition = target.SpeechRecognition ?? target.webkitSpeechRecognition;
  return Recognition ? new Recognition() : null;
}

export function supportsSpeechRecognition(target?: Window): boolean {
  if (!target) return false;
  return Boolean(target.SpeechRecognition ?? target.webkitSpeechRecognition);
}

export async function getMicrophonePermission(
  target: Navigator = navigator,
): Promise<MicrophonePermission> {
  if (!target.permissions) return "unknown";

  try {
    const result = await target.permissions.query({ name: "microphone" as PermissionName });
    return result.state;
  } catch {
    // Safari and some embedded browsers expose Permissions but reject microphone queries.
    return "unknown";
  }
}
