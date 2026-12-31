// Dictée vocale pour la conversation Classora AI.
// Priorité à la reconnaissance vocale du navigateur (Web Speech API, français,
// temps réel, aucun envoi audio). CrowLLM n'expose aucun modèle audio : le
// repli serveur est désactivé et les navigateurs incompatibles sont invités à
// utiliser Chrome ou Edge.
// Le texte reconnu remplit le compositeur puis est envoyé quand l'utilisateur
// arrête l'écoute : on peut décrire sa requête à l'oral et l'envoyer en vocal.

import { useCallback, useEffect, useRef, useState } from "react";
import { transcribeAudio } from "../services/aiService";

interface SpeechResultLike {
  isFinal: boolean;
  0?: { transcript?: string };
}
interface SpeechEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechResultLike>;
}
interface SpeechErrorEventLike {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechEventLike) => void) | null;
  onerror: ((e: SpeechErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function joinText(base: string, addition: string): string {
  const a = base.trim();
  const b = addition.trim().replace(/\s+/g, " ");
  if (!a) return b;
  if (!b) return a;
  return `${a} ${b}`;
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Lecture de l'enregistrement impossible."));
    reader.readAsDataURL(blob);
  });
}

const MAX_RECORDING_MS = 90_000;
const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
const SERVER_TRANSCRIPTION_UNAVAILABLE_MESSAGE =
  "Transcription serveur indisponible. Utilisez Chrome ou Edge pour dicter votre requête.";

export interface VoiceDictationOptions {
  /** Texte complet affiché dans le compositeur pendant l'écoute. */
  onTranscript: (text: string) => void;
  /** Texte final à envoyer quand l'utilisateur termine l'écoute. */
  onComplete: (text: string) => void;
  onError: (message: string) => void;
  /** Faux quand aucun fournisseur de transcription serveur n'est configuré. */
  serverTranscription?: boolean;
}

export function useVoiceDictation({
  onTranscript,
  onComplete,
  onError,
  serverTranscription = true,
}: VoiceDictationOptions) {
  const callbacksRef = useRef({ onTranscript, onComplete, onError, serverTranscription });
  callbacksRef.current = { onTranscript, onComplete, onError, serverTranscription };

  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [liveText, setLiveText] = useState("");
  const [mode, setMode] = useState<"browser" | "server" | null>(null);
  /** Niveaux audio normalisés (0-1) pour le visualiseur de forme d'onde. */
  const [audioLevels, setAudioLevels] = useState<number[]>(new Array(20).fill(0));

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRef = useRef<{ recorder: MediaRecorder; stream: MediaStream; timer: number } | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationRef = useRef<number | null>(null);
  const baseRef = useRef("");
  const finalRef = useRef("");
  const interimRef = useRef("");
  const shouldListenRef = useRef(false);
  const finalizedRef = useRef(false);
  const transcribingRef = useRef(false);
  const restartingRef = useRef<number | null>(null);
  const fallbackRef = useRef(false);

  const emitTranscript = useCallback(() => {
    const text = joinText(baseRef.current, joinText(finalRef.current, interimRef.current));
    setLiveText(text);
    callbacksRef.current.onTranscript(text);
  }, []);

  const cleanup = useCallback(() => {
    shouldListenRef.current = false;
    if (restartingRef.current !== null) {
      window.clearTimeout(restartingRef.current);
      restartingRef.current = null;
    }
    if (animationRef.current !== null) {
      window.cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    const analyser = analyserRef.current;
    analyserRef.current = null;
    if (analyser) {
      try { analyser.disconnect(); } catch { /* déjà déconnecté */ }
    }
    const audioCtx = audioCtxRef.current;
    audioCtxRef.current = null;
    if (audioCtx && audioCtx.state !== "closed") {
      try { audioCtx.close(); } catch { /* déjà fermé */ }
    }
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try { rec.abort(); } catch { /* déjà arrêté */ }
    }
    const media = mediaRef.current;
    mediaRef.current = null;
    if (media) {
      window.clearTimeout(media.timer);
      if (media.recorder.state !== "inactive") {
        try { media.recorder.stop(); } catch { /* déjà arrêté */ }
      }
      media.stream.getTracks().forEach((t) => t.stop());
    }
    setAudioLevels(new Array(20).fill(0));
  }, []);

  const finalize = useCallback(() => {
    if (finalizedRef.current) return;
    finalizedRef.current = true;
    shouldListenRef.current = false;
    const text = joinText(baseRef.current, joinText(finalRef.current, interimRef.current));
    setLiveText("");
    setListening(false);
    setTranscribing(false);
    transcribingRef.current = false;
    setMode(null);
    if (text) {
      callbacksRef.current.onComplete(text);
    } else {
      callbacksRef.current.onTranscript(baseRef.current);
      callbacksRef.current.onError("Aucune parole détectée. Parlez plus près du micro puis réessayez.");
    }
  }, []);

  const fail = useCallback((message: string) => {
    cleanup();
    finalizedRef.current = true;
    setListening(false);
    setTranscribing(false);
    transcribingRef.current = false;
    setLiveText("");
    setMode(null);
    callbacksRef.current.onError(message);
  }, [cleanup]);

  const stop = useCallback(() => {
    if (!shouldListenRef.current || finalizedRef.current || transcribingRef.current) return;
    shouldListenRef.current = false;
    const rec = recognitionRef.current;
    if (rec) {
      try { rec.stop(); } catch { /* déjà arrêté */ }
      recognitionRef.current = null;
    }
    const media = mediaRef.current;
    if (media && media.recorder.state !== "inactive") {
      try { media.recorder.stop(); } catch { /* déjà arrêté */ }
      return; // onstop finalise après transcription
    }
    finalize();
  }, [finalize]);

  const startServerRecorder = useCallback(async () => {
    if (callbacksRef.current.serverTranscription === false) {
      fail(SERVER_TRANSCRIPTION_UNAVAILABLE_MESSAGE);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      fail("Dictée vocale non prise en charge par ce navigateur. Utilisez Chrome ou Edge.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      fail("Micro inaccessible : autorisez l'accès au microphone dans votre navigateur, puis réessayez.");
      return;
    }
    if (!shouldListenRef.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    const mimeCandidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));
    let recorder: MediaRecorder;
    try {
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      fail("Enregistrement vocal impossible sur ce navigateur. Utilisez Chrome ou Edge.");
      return;
    }
    const chunks: Blob[] = [];
    const timer = window.setTimeout(() => stop(), MAX_RECORDING_MS);
    mediaRef.current = { recorder, stream, timer };
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = async () => {
      window.clearTimeout(timer);
      stream.getTracks().forEach((t) => t.stop());
      mediaRef.current = null;
      if (finalizedRef.current) return;
      const mime = (recorder.mimeType || "audio/webm").split(";")[0] || "audio/webm";
      const blob = new Blob(chunks, { type: mime });
      if (!blob.size) {
        finalize();
        return;
      }
      if (blob.size > MAX_AUDIO_BYTES) {
        fail("Enregistrement trop long (90 s maximum). Réessayez avec une requête plus courte.");
        return;
      }
      transcribingRef.current = true;
      setTranscribing(true);
      try {
        const dataUrl = await readAsDataUrl(blob);
        const text = await transcribeAudio(dataUrl);
        if (finalizedRef.current) return;
        finalRef.current = text.trim();
        finalize();
      } catch (e) {
        if (finalizedRef.current) return;
        const raw = e instanceof Error ? e.message : "";
        const message = /404|introuvable|requête invalide|non configuré/i.test(raw)
          ? "Transcription serveur indisponible. Utilisez Chrome ou Edge pour dicter votre requête."
          : raw || "Transcription vocale impossible. Réessayez.";
        fail(message);
      }
    };
    // Visualiseur de forme d'onde : analyser les niveaux audio du MediaStream.
    const win = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const AudioContextCtor = win.AudioContext ?? win.webkitAudioContext;
    if (AudioContextCtor) {
      try {
        const audioCtx = new AudioContextCtor();
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.7;
        source.connect(analyser);
        analyserRef.current = analyser;

        const binCount = analyser.frequencyBinCount;
        const barCount = 20;
        const blockSize = Math.max(1, Math.floor(binCount / barCount));

        const tick = () => {
          if (!analyserRef.current || !shouldListenRef.current) return;
          const data = new Uint8Array(binCount);
          analyserRef.current.getByteFrequencyData(data);
          const levels: number[] = [];
          for (let i = 0; i < barCount; i++) {
            const block = data.slice(i * blockSize, (i + 1) * blockSize);
            let max = 0;
            for (let j = 0; j < block.length; j++) {
              if (block[j] > max) max = block[j];
            }
            levels.push(max / 255);
          }
          setAudioLevels(levels);
          animationRef.current = window.requestAnimationFrame(tick);
        };
        animationRef.current = window.requestAnimationFrame(tick);
      } catch {
        // L'analyse audio est optionnelle : si elle échoue, on enregistre quand même.
      }
    }

    recorder.start();
    setListening(true);
    setMode("server");
    setTranscribing(false);
  }, [fail, finalize, stop]);

  const startBrowserRecognition = useCallback((rec: SpeechRecognitionLike) => {
    recognitionRef.current = rec;
    rec.lang = "fr-FR";
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      if (finalizedRef.current) return;
      // event.results est cumulatif : on reconstruit l'état complet à chaque
      // événement (idempotent, évite les doublons selon les navigateurs).
      let finalText = "";
      let interim = "";
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result?.[0]?.transcript ?? "";
        if (result?.isFinal) finalText = joinText(finalText, transcript);
        else interim = joinText(interim, transcript);
      }
      finalRef.current = finalText;
      interimRef.current = interim;
      emitTranscript();
    };

    rec.onerror = (event) => {
      const code = event.error;
      if (code === "network") {
        if (callbacksRef.current.serverTranscription === false) {
          fail(SERVER_TRANSCRIPTION_UNAVAILABLE_MESSAGE);
          return;
        }
        // Service vocal du navigateur momentanément injoignable : repli Whisper serveur.
        const current = recognitionRef.current;
        if (current) {
          current.onresult = null;
          current.onerror = null;
          current.onend = null;
          try { current.abort(); } catch { /* ignore */ }
          recognitionRef.current = null;
        }
        fallbackRef.current = true;
        finalRef.current = "";
        interimRef.current = "";
        emitTranscript();
        void startServerRecorder();
        return;
      }
      const message =
        code === "not-allowed" || code === "service-not-allowed" || code === "audio-capture"
          ? "Micro inaccessible : autorisez l'accès au microphone dans votre navigateur, puis réessayez."
          : code === "no-speech"
            ? "Aucune parole détectée. Parlez plus près du micro puis réessayez."
            : "Reconnaissance vocale interrompue. Réessayez.";
      fail(message);
    };

    rec.onend = () => {
      if (finalizedRef.current || fallbackRef.current) return;
      // Chrome coupe parfois après une pause : on relance tant que l'utilisateur écoute.
      if (shouldListenRef.current) {
        restartingRef.current = window.setTimeout(() => {
          restartingRef.current = null;
          if (shouldListenRef.current && recognitionRef.current === rec) {
            try { rec.start(); } catch { finalize(); }
          }
        }, 220);
      }
    };

    try {
      rec.start();
      setListening(true);
      setMode("browser");
      setTranscribing(false);
    } catch {
      recognitionRef.current = null;
      void startServerRecorder();
    }
  }, [emitTranscript, fail, finalize, startServerRecorder]);

  const start = useCallback(async (baseText: string) => {
    cleanup();
    baseRef.current = baseText;
    finalRef.current = "";
    interimRef.current = "";
    finalizedRef.current = false;
    transcribingRef.current = false;
    fallbackRef.current = false;
    shouldListenRef.current = true;
    setLiveText(baseText);
    setMode(null);

    const Ctor = getSpeechRecognitionCtor();
    if (Ctor) {
      try {
        startBrowserRecognition(new Ctor());
        return;
      } catch {
        /* repli sur la transcription serveur */
      }
    }
    await startServerRecorder();
  }, [cleanup, startBrowserRecognition, startServerRecorder]);

  const cancel = useCallback(() => {
    const wasActive = shouldListenRef.current || transcribingRef.current;
    cleanup();
    finalizedRef.current = true;
    setListening(false);
    setTranscribing(false);
    transcribingRef.current = false;
    setLiveText("");
    setMode(null);
    if (wasActive) callbacksRef.current.onTranscript(baseRef.current);
  }, [cleanup]);

  useEffect(() => () => {
    cleanup();
    finalizedRef.current = true;
  }, [cleanup]);

  return { listening, transcribing, liveText, mode, audioLevels, start, stop, cancel };
}
