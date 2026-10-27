import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Kiosk } from "@/components/Kiosk";
import { DemoDataProvider } from "@/demo/DemoDataProvider";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import type {
  SpeechRecognitionErrorEventLike,
  SpeechRecognitionEventLike,
  SpeechRecognitionLike,
} from "@/kiosk/speechRecognition";

vi.mock("@/i18n/LanguageSelector", () => ({ LanguageSelector: () => null }));

class FakeSpeechRecognition implements SpeechRecognitionLike {
  static instances: FakeSpeechRecognition[] = [];
  continuous = false;
  interimResults = false;
  lang = "";
  maxAlternatives = 0;
  onend: (() => void) | null = null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null = null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null = null;
  onstart: (() => void) | null = null;
  abort = vi.fn();
  stop = vi.fn(() => this.onend?.());
  start = vi.fn(() => this.onstart?.());

  constructor() {
    FakeSpeechRecognition.instances.push(this);
  }

  emitTranscript(transcript: string) {
    this.onresult?.({
      resultIndex: 0,
      results: {
        0: {
          0: { confidence: 1, transcript },
          isFinal: true,
          length: 1,
        },
        length: 1,
      },
    });
  }

  emitError(error: SpeechRecognitionErrorEventLike["error"]) {
    this.onerror?.({ error });
  }
}

class FakeSpeechUtterance {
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

const speechSynthesisDescriptor = Object.getOwnPropertyDescriptor(window, "speechSynthesis");
const utteranceDescriptor = Object.getOwnPropertyDescriptor(window, "SpeechSynthesisUtterance");

function installReadAloud() {
  const spanishVoice = {
    default: true,
    lang: "es-ES",
    localService: true,
    name: "Spanish",
    voiceURI: "Spanish",
  } as SpeechSynthesisVoice;
  const synthesis = {
    addEventListener: vi.fn(),
    cancel: vi.fn(),
    getVoices: vi.fn(() => [spanishVoice]),
    pause: vi.fn(),
    removeEventListener: vi.fn(),
    resume: vi.fn(),
    speak: vi.fn((utterance: FakeSpeechUtterance) =>
      utterance.onstart?.({} as SpeechSynthesisEvent),
    ),
  };
  Object.defineProperty(window, "speechSynthesis", { configurable: true, value: synthesis });
  Object.defineProperty(window, "SpeechSynthesisUtterance", {
    configurable: true,
    value: FakeSpeechUtterance,
  });
  return synthesis;
}

function installSpeechRecognition(permission: PermissionState = "prompt") {
  FakeSpeechRecognition.instances = [];
  window.SpeechRecognition = FakeSpeechRecognition;
  Object.defineProperty(navigator, "permissions", {
    configurable: true,
    value: { query: vi.fn().mockResolvedValue({ state: permission }) },
  });
}

afterEach(() => {
  delete window.SpeechRecognition;
  delete window.webkitSpeechRecognition;
  Reflect.deleteProperty(navigator, "permissions");
  FakeSpeechRecognition.instances = [];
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

function renderKiosk() {
  return render(
    <LocaleProvider locale="es">
      <DemoDataProvider>
        <Kiosk />
      </DemoDataProvider>
    </LocaleProvider>,
  );
}

async function completeIdentity(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Nombre de ejemplo"), "Persona ficticia");
  await user.type(screen.getByLabelText("Fecha de nacimiento"), "1980-01-01");
  await user.type(screen.getByLabelText("Teléfono"), "5550101");
  await user.type(screen.getByLabelText("Motivo de visita (corto)"), "Visita ficticia");
  await user.click(screen.getByRole("button", { name: "Continuar" }));
}

describe("Kiosk", () => {
  it("reads only static instructions and exposes pause, resume, and stop controls", async () => {
    const synthesis = installReadAloud();
    const user = userEvent.setup();
    renderKiosk();
    fireEvent.change(screen.getByLabelText("Nombre de ejemplo"), {
      target: { value: "Nombre que no debe leerse" },
    });

    await user.click(screen.getByRole("button", { name: "Leer instrucciones" }));

    const utterance = synthesis.speak.mock.calls[0]?.[0];
    expect(utterance?.lang).toBe("es-ES");
    expect(utterance?.text).not.toContain("Nombre que no debe leerse");
    await user.click(screen.getByRole("button", { name: "Pausar lectura" }));
    expect(synthesis.pause).toHaveBeenCalledOnce();
    await user.click(screen.getByRole("button", { name: "Reanudar lectura" }));
    expect(synthesis.resume).toHaveBeenCalledOnce();
    await user.click(screen.getByRole("button", { name: "Detener lectura" }));
    expect(synthesis.cancel).toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Leer instrucciones" })).toHaveFocus(),
    );
  });

  it("stops read aloud before dictation and disables it while listening", async () => {
    const synthesis = installReadAloud();
    installSpeechRecognition();
    const user = userEvent.setup();
    renderKiosk();
    fireEvent.change(screen.getByLabelText("Nombre de ejemplo"), {
      target: { value: "Persona ficticia" },
    });
    fireEvent.change(screen.getByLabelText("Fecha de nacimiento"), {
      target: { value: "1980-01-01" },
    });
    fireEvent.change(screen.getByLabelText("Teléfono"), { target: { value: "5550101" } });
    fireEvent.change(screen.getByLabelText("Motivo de visita (corto)"), {
      target: { value: "Visita ficticia" },
    });
    await user.click(screen.getByRole("button", { name: "Continuar" }));
    await user.click(screen.getByRole("button", { name: "Leer instrucciones" }));
    const cancelCount = synthesis.cancel.mock.calls.length;

    await user.click(screen.getByRole("button", { name: "Usar captura de voz" }));
    expect(synthesis.cancel.mock.calls.length).toBeGreaterThan(cancelCount);
    await user.click(screen.getByRole("checkbox", { name: /Entiendo este aviso/ }));
    await user.click(screen.getByRole("button", { name: "Aceptar y activar micrófono" }));
    await waitFor(() => expect(FakeSpeechRecognition.instances).toHaveLength(1));

    expect(screen.getByRole("button", { name: "Leer instrucciones" })).toBeDisabled();
    expect(
      screen.getByText("Micrófono activo. Detenga la captura cuando termine de hablar."),
    ).toBeVisible();
  });

  it("focuses validation errors and announces each new step", async () => {
    const user = userEvent.setup();
    renderKiosk();
    const name = screen.getByLabelText("Nombre de ejemplo");

    await user.click(screen.getByRole("button", { name: "Continuar" }));
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute("aria-invalid", "true");

    await completeIdentity(user);
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Describa el escenario de ejemplo." }),
      ).toHaveFocus(),
    );
    expect(screen.getByText("Paso 2 de 4: Síntomas")).toHaveAttribute("role", "status");

    await user.click(screen.getByRole("button", { name: "Continuar" }));
    expect(screen.getByLabelText("Descripción de síntomas")).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Fiebre" }));
    await user.click(screen.getByRole("button", { name: "Continuar" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: /dolor/ })).toHaveFocus());

    await user.click(screen.getByRole("button", { name: "Continuar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "0 de 10" })).toHaveFocus());
    expect(screen.getByRole("alert")).toHaveTextContent("Este campo es obligatorio.");
  }, 10_000);

  it("clears an in-progress kiosk session with observable feedback", async () => {
    const user = userEvent.setup();
    renderKiosk();
    const name = screen.getByLabelText("Nombre de ejemplo");
    await user.type(name, "Persona temporal");

    await user.click(screen.getByRole("button", { name: "Cancelar y borrar sesión" }));

    expect(name).toHaveValue("");
    expect(
      screen.getByText("Sesión del kiosco borrada. No se guardó información."),
    ).toHaveAttribute("role", "status");
  });

  it("keeps voice capture unavailable without blocking typed input", async () => {
    const user = userEvent.setup();
    renderKiosk();

    await completeIdentity(user);

    expect(
      screen.getByText(
        "La captura de voz no está disponible en este navegador. Puede continuar escribiendo.",
      ),
    ).toHaveAttribute("role", "status");
    expect(screen.getByLabelText("Descripción de síntomas")).toBeEnabled();
  });

  it("requires consent and lets the user review a simulated transcription", async () => {
    installSpeechRecognition();
    const user = userEvent.setup();
    renderKiosk();
    await completeIdentity(user);

    await user.click(screen.getByRole("button", { name: "Usar captura de voz" }));
    expect(FakeSpeechRecognition.instances).toHaveLength(0);
    const confirm = screen.getByRole("button", { name: "Aceptar y activar micrófono" });
    expect(confirm).toBeDisabled();

    await user.click(
      screen.getByRole("checkbox", {
        name: /Entiendo este aviso y acepto activar el micrófono/,
      }),
    );
    await user.click(confirm);

    await waitFor(() => expect(FakeSpeechRecognition.instances).toHaveLength(1));
    const recognition = FakeSpeechRecognition.instances[0];
    expect(recognition?.lang).toBe("es-ES");
    expect(recognition?.start).toHaveBeenCalledOnce();
    expect(screen.getByText(/Micrófono activo/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Detener captura" })).toHaveFocus();

    act(() => recognition?.emitTranscript("dolor de cabeza ficticio"));
    const draft = screen.getByLabelText("Transcripción para revisar");
    expect(draft).toHaveValue("dolor de cabeza ficticio");
    expect(draft).toHaveAttribute("readonly");
    expect(
      screen.queryByRole("button", { name: "Añadir a la descripción" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Detener captura" }));
    expect(draft).not.toHaveAttribute("readonly");
    expect(draft).toHaveFocus();
    await user.clear(draft);
    await user.type(draft, "mareo de ejemplo corregido");
    await user.click(screen.getByRole("button", { name: "Añadir a la descripción" }));

    expect(screen.getByLabelText("Descripción de síntomas")).toHaveValue(
      "mareo de ejemplo corregido",
    );
    expect(screen.queryByLabelText("Transcripción para revisar")).not.toBeInTheDocument();
    expect(recognition?.stop).toHaveBeenCalledOnce();
    expect(recognition?.abort).not.toHaveBeenCalled();
    expect(
      screen.getByText("La transcripción revisada se añadió a la descripción."),
    ).toHaveAttribute("role", "status");
  });

  it("reports a denied microphone permission without starting recognition", async () => {
    installSpeechRecognition("denied");
    const user = userEvent.setup();
    renderKiosk();
    await completeIdentity(user);

    await user.click(screen.getByRole("button", { name: "Usar captura de voz" }));
    await user.click(screen.getByRole("checkbox", { name: /Entiendo este aviso/ }));
    await user.click(screen.getByRole("button", { name: "Aceptar y activar micrófono" }));

    expect(await screen.findByText(/El permiso del micrófono está bloqueado/)).toBeInTheDocument();
    expect(screen.getByText("El navegador bloqueó el acceso al micrófono.")).toBeInTheDocument();
    expect(FakeSpeechRecognition.instances).toHaveLength(0);
  });

  it("aborts active recognition when the kiosk is abandoned", async () => {
    installSpeechRecognition();
    const user = userEvent.setup();
    const view = renderKiosk();
    await completeIdentity(user);
    await user.click(screen.getByRole("button", { name: "Usar captura de voz" }));
    await user.click(screen.getByRole("checkbox", { name: /Entiendo este aviso/ }));
    await user.click(screen.getByRole("button", { name: "Aceptar y activar micrófono" }));
    await waitFor(() => expect(FakeSpeechRecognition.instances).toHaveLength(1));
    const recognition = FakeSpeechRecognition.instances[0];

    view.unmount();

    expect(recognition?.abort).toHaveBeenCalledOnce();
    expect(recognition?.onresult).toBeNull();
  });

  it("aborts voice capture before opening the emergency dialog", async () => {
    installSpeechRecognition();
    const user = userEvent.setup();
    renderKiosk();
    await completeIdentity(user);
    await user.click(screen.getByRole("button", { name: "Usar captura de voz" }));
    await user.click(screen.getByRole("checkbox", { name: /Entiendo este aviso/ }));
    await user.click(screen.getByRole("button", { name: "Aceptar y activar micrófono" }));
    await waitFor(() => expect(FakeSpeechRecognition.instances).toHaveLength(1));
    const recognition = FakeSpeechRecognition.instances[0];

    await user.click(screen.getByRole("button", { name: "¿Necesita ayuda urgente?" }));

    expect(recognition?.abort).toHaveBeenCalledOnce();
    expect(
      screen.getByRole("dialog", { name: "Instrucciones de ayuda en la demo" }),
    ).toBeInTheDocument();
  });

  it("recovers atomically from recognition errors and allows a retry", async () => {
    installSpeechRecognition();
    const user = userEvent.setup();
    renderKiosk();
    await completeIdentity(user);
    await user.click(screen.getByRole("button", { name: "Usar captura de voz" }));
    await user.click(screen.getByRole("checkbox", { name: /Entiendo este aviso/ }));
    await user.click(screen.getByRole("button", { name: "Aceptar y activar micrófono" }));
    await waitFor(() => expect(FakeSpeechRecognition.instances).toHaveLength(1));

    act(() => FakeSpeechRecognition.instances[0]?.emitError("no-speech"));

    expect(screen.getByText(/No se detectó voz/)).toHaveAttribute("role", "alert");
    expect(screen.getByRole("button", { name: "Usar captura de voz" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Usar captura de voz" }));
    await waitFor(() => expect(FakeSpeechRecognition.instances).toHaveLength(2));
  });

  it("uses the recognition fallback when the Permissions API is unavailable", async () => {
    installSpeechRecognition();
    Reflect.deleteProperty(navigator, "permissions");
    const user = userEvent.setup();
    renderKiosk();
    await completeIdentity(user);
    await user.click(screen.getByRole("button", { name: "Usar captura de voz" }));
    await user.click(screen.getByRole("checkbox", { name: /Entiendo este aviso/ }));
    await user.click(screen.getByRole("button", { name: "Aceptar y activar micrófono" }));

    await waitFor(() => expect(FakeSpeechRecognition.instances).toHaveLength(1));
    expect(FakeSpeechRecognition.instances[0]?.start).toHaveBeenCalledOnce();
  });

  it("shows written and selected symptoms separately without persisting free text", async () => {
    const user = userEvent.setup();
    renderKiosk();
    await completeIdentity(user);
    await user.type(screen.getByLabelText("Descripción de síntomas"), "Texto efímero único");
    await user.click(screen.getByRole("button", { name: "Fiebre" }));
    await user.click(screen.getByRole("button", { name: "Continuar" }));
    await user.click(screen.getByRole("button", { name: "4 de 10" }));
    await user.click(screen.getByRole("button", { name: "Continuar" }));

    expect(screen.getByText("Descripción escrita").nextElementSibling).toHaveTextContent(
      "Texto efímero único",
    );
    expect(screen.getByText("Síntomas seleccionados").nextElementSibling).toHaveTextContent(
      "Fiebre",
    );

    await user.click(screen.getByRole("button", { name: "Crear paciente sintético" }));
    await waitFor(() => expect(window.localStorage.length).toBeGreaterThan(0));
    expect(JSON.stringify(window.localStorage)).not.toContain("Texto efímero único");
  });
});
