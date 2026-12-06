import { api } from "@/services/api";

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type RecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isVoiceRecognitionSupported(): boolean {
  return getSpeechCtor() !== null;
}

export function startVoiceDictation(callbacks: {
  onTranscript: (text: string) => void;
  onError?: (reason: string) => void;
  onEnd?: () => void;
}): () => void {
  const Ctor = getSpeechCtor();
  if (!Ctor) {
    callbacks.onError?.("Voice dictation requires a Chromium or Safari speech-enabled browser.");
    callbacks.onEnd?.();
    return () => {};
  }

  const recognition = new Ctor();
  recognition.lang = "en-US";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const first = event.results?.[0]?.[0]?.transcript;
    if (first) {
      callbacks.onTranscript(first);
    }
  };
  recognition.onerror = (event) => {
    callbacks.onError?.(event.error || "Speech recognition error");
  };
  recognition.onend = () => {
    callbacks.onEnd?.();
  };

  recognition.start();
  return () => {
    try {
      recognition.stop();
    } catch {
      // ignore already stopped
    }
  };
}

export async function speakBriefing(workspaceId: string, text: string): Promise<void> {
  const cleanText = text.replace(/[*_`#]/g, "");
  try {
    const res = await api.synthesizeSpeech(workspaceId, cleanText);
    if (res.mode === "gemini_tts" && res.audio_base64 && res.mime_type) {
      const audio = new Audio(`data:${res.mime_type};base64,${res.audio_base64}`);
      await audio.play();
      return;
    }
  } catch {
    // Fallback cleanly to browser speechSynthesis
  }

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.02;
    window.speechSynthesis.speak(utterance);
  }
}
