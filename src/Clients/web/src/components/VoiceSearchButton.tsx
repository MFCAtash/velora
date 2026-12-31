import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useI18n } from '../i18n/useI18n';
import {
  getSpeechRecognition,
  readTranscript,
  speechLanguage,
  type SpeechRecognitionLike,
} from '../search/voiceSearch';

/**
 * Optional voice input for the hero search. Renders only when the browser exposes the Web
 * Speech API; otherwise it returns null so the form stays exactly as before. Audio is handled by
 * the browser's speech service (not VELORA); VELORA only receives the resulting text transcript
 * and never stores audio. On error/permission denial the control resets quietly.
 */
export function VoiceSearchButton({ onTranscript }: { onTranscript: (text: string) => void }) {
  const { t, language } = useI18n();
  // Browser capability is constant for the page lifetime; useSyncExternalStore keeps SSR markup
  // (unsupported) hydration-safe while revealing the control on capable clients without an
  // effect-driven state update.
  const supported = useSyncExternalStore(
    () => () => {},
    () => getSpeechRecognition() !== null,
    () => false,
  );
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(
    () => () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    },
    [],
  );

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
    setListening(false);
  }, []);

  const start = useCallback(() => {
    const Recognition = getSpeechRecognition();
    if (!Recognition) return;
    if (listening) {
      stop();
      return;
    }

    try {
      const recognition = new Recognition();
      recognition.lang = speechLanguage(language);
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;
      recognition.onresult = (event) => {
        const transcript = readTranscript(event);
        if (transcript) onTranscript(transcript);
      };
      recognition.onerror = () => setListening(false);
      recognition.onend = () => setListening(false);
      recognitionRef.current = recognition;
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }, [language, listening, onTranscript, stop]);

  if (!supported) return null;

  return (
    <button
      type="button"
      className={listening ? 'hero-search-voice is-listening' : 'hero-search-voice'}
      onClick={start}
      aria-label={listening ? t('hero.search.voice.listening') : t('hero.search.voice.start')}
      aria-pressed={listening}
      title={listening ? t('hero.search.voice.listening') : t('hero.search.voice.start')}
    >
      <span aria-hidden="true">◉</span>
    </button>
  );
}
