/**
 * Minimal Web Speech API surface used by the hero voice search. Only the standard
 * `SpeechRecognition` / `webkitSpeechRecognition` event fields we consume are declared, so no
 * external dependency is needed. When the browser does not implement the API the button is not
 * rendered at all; typing remains the only input path and nothing fails silently.
 */
interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  [index: number]: SpeechRecognitionResult;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

interface SpeechWindow extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

/** Returns the browser constructor when available; safe to call during SSR. */
export function getSpeechRecognition(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const speech = window as SpeechWindow;
  return speech.SpeechRecognition ?? speech.webkitSpeechRecognition ?? null;
}

/** BCP-47 tag matching the active UI language so Persian speech is recognized as Persian. */
export function speechLanguage(language: 'fa' | 'en'): string {
  return language === 'fa' ? 'fa-IR' : 'en-US';
}

/** Extracts the latest transcript from a result event, preferring final results. */
export function readTranscript(event: SpeechRecognitionEventLike): string {
  let transcript = '';
  for (let index = event.resultIndex; index < event.results.length; index += 1) {
    const result = event.results[index];
    const alternative = result?.[0];
    if (alternative?.transcript) transcript += alternative.transcript;
  }
  return transcript.trim();
}
