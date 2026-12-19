import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeVoiceQuery } from '../utils/transliterate';

export type VoiceLang = 'hi-IN' | 'en-IN';

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResult {
  readonly length: number;
  readonly isFinal: boolean;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  readonly error: string;
}

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function useVoiceSearch(onTranscript: (text: string) => void) {
  const [supported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState<VoiceLang>('hi-IN');
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const callbackRef = useRef(onTranscript);
  callbackRef.current = onTranscript;

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore already stopped
    }
    setListening(false);
  }, []);

  const start = useCallback(
    (overrideLang?: VoiceLang) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setError('आपके ब्राउज़र में बोलकर सर्च उपलब्ध नहीं है। कृपया टाइप करके खोजें।');
        return;
      }

      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore
        }
      }

      setError(null);
      setInterimText('');
      const chosenLang = overrideLang ?? lang;
      if (overrideLang) setLang(overrideLang);

      const recognition = new Ctor();
      recognition.lang = chosenLang;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setListening(true);
      };

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript ?? '';
          if (event.results[i].isFinal) {
            finalText += piece;
          } else {
            interim += piece;
          }
        }
        if (interim) {
          setInterimText(interim);
        }
        if (finalText) {
          const normalized = normalizeVoiceQuery(finalText);
          setInterimText(normalized);
          callbackRef.current(normalized);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        setListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setError('माइक्रोफ़ोन की अनुमति बंद है। ब्राउज़र सेटिंग में माइक्रोफ़ोन चालू करें।');
        } else if (event.error === 'no-speech') {
          setError('आवाज़ सुनाई नहीं दी। कृपया फिर से बोलें।');
        } else if (event.error === 'aborted') {
          setError(null);
        } else {
          setError('बोलकर सर्च में दिक्कत आई। कृपया दोबारा कोशिश करें।');
        }
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        setListening(false);
        setError('माइक्रोफ़ोन शुरू नहीं हो सका।');
      }
    },
    [lang]
  );

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { supported, listening, lang, setLang, interimText, error, start, stop, clearError };
}
