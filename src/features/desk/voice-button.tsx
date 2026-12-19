"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/** Indian English understands most Hinglish, and writes it in Latin letters. */
const LANGUAGE = "en-IN";

/**
 * Speak instead of typing. The browser turns speech into text, which lands in
 * the box for the user to check before anything is saved. Hidden in browsers
 * that can't do it.
 */
export function VoiceButton({
  onStart,
  onWords,
  onProblem,
}: {
  onStart: () => void;
  /** All the words heard so far in this go. */
  onWords: (words: string) => void;
  onProblem: (problem: string) => void;
}) {
  const isSupported = useSyncExternalStore(
    noChanges,
    () => Boolean(recognitionClass()),
    () => false,
  );
  const [isListening, setIsListening] = useState(false);
  const recognition = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => () => recognition.current?.abort(), []);

  if (!isSupported) return null;

  function start() {
    const Recognition = recognitionClass();
    if (!Recognition) return;
    const listener = new Recognition();
    listener.lang = LANGUAGE;
    listener.interimResults = true;
    listener.continuous = false;
    listener.onresult = (event) => {
      const words = Array.from(event.results, (result) => result[0].transcript)
        .join("")
        .trim();
      onWords(words);
    };
    listener.onerror = (event) => {
      if (
        event.error === "not-allowed" ||
        event.error === "service-not-allowed"
      ) {
        onProblem(
          "The microphone is blocked. Allow it for LIFE OS, then try again.",
        );
      } else if (event.error === "no-speech") {
        onProblem("I didn't hear anything. Tap the microphone and speak.");
      } else if (event.error !== "aborted") {
        onProblem("Voice didn't work this time. You can type instead.");
      }
    };
    listener.onend = () => setIsListening(false);
    recognition.current = listener;
    onStart();
    listener.start();
    setIsListening(true);
  }

  return (
    <button
      type="button"
      aria-label={isListening ? "Stop listening" : "Speak instead of typing"}
      aria-pressed={isListening}
      onClick={() => (isListening ? recognition.current?.stop() : start())}
      className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink transition-colors hover:bg-ink/10 aria-pressed:bg-berry aria-pressed:text-white aria-pressed:motion-safe:animate-pulse"
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="size-6 fill-none stroke-current stroke-2"
      >
        <path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3" />
      </svg>
    </button>
  );
}

/** The small part of the Web Speech API that we use. */
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: (event: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
  start(): void;
  stop(): void;
  abort(): void;
}

const noChanges = () => () => {};

type RecognitionClass = new () => SpeechRecognitionLike;

function recognitionClass(): RecognitionClass | undefined {
  const scope = window as unknown as Record<
    string,
    RecognitionClass | undefined
  >;
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}
