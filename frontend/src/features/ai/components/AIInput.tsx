// Composer façon ChatGPT : pièces jointes (images + fichiers), dictée
// vocale (Web Speech API) et lecture des réponses, flèche d'envoi ↑.
// PDF/Word sont extraits en texte dans le navigateur (chargement paresseux),
// les images partent en data URL vers le modèle vision côté serveur.

import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/utils/cn";
import type { AIAttachmentInput } from "../types/ai.types";
// Worker PDF bundlé par Vite, chargé seulement si un PDF est joint.
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

const MAX_CHARS = 4000;
const MAX_FILES = 4;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_TEXT_CHARS = 15_000;
const TEXT_EXT = /\.(txt|md|csv|json|log)$/i;

interface Props {
  streaming: boolean;
  disabled?: boolean;
  error?: string | null;
  speakOn?: boolean;
  onToggleSpeak?: () => void;
  onSend: (text: string, attachments: AIAttachmentInput[]) => void;
  onStop: () => void;
  onDismissError?: () => void;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Lecture du fichier impossible."));
    reader.readAsDataURL(file);
  });
}

async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages: string[] = [];
  for (let p = 1; p <= Math.min(doc.numPages, 20); p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    pages.push(content.items.map((it) => ("str" in it ? it.str : "")).join(" "));
    if (pages.join("\n").length > MAX_TEXT_CHARS) break;
  }
  return pages.join("\n").slice(0, MAX_TEXT_CHARS);
}

async function toAttachment(file: File): Promise<AIAttachmentInput> {
  const name = file.name;
  if (file.type.startsWith("image/")) {
    if (file.size > MAX_IMAGE_BYTES) throw new Error(`« ${name} » dépasse 4 Mo.`);
    return { name, kind: "image", dataUrl: await readAsDataUrl(file) };
  }
  if (file.type === "application/pdf" || /\.pdf$/i.test(name)) {
    const text = await extractPdfText(file);
    if (!text.trim()) throw new Error(`« ${name} » ne contient aucun texte extractible (PDF scanné ?).`);
    return { name, kind: "text", text };
  }
  if (/\.docx$/i.test(name) || file.type.includes("wordprocessingml")) {
    const mammoth = (await import("mammoth")) as unknown as {
      extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
    };
    const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    if (!value.trim()) throw new Error(`« ${name} » ne contient aucun texte extractible.`);
    return { name, kind: "text", text: value.slice(0, MAX_TEXT_CHARS) };
  }
  if (file.type.startsWith("text/") || TEXT_EXT.test(name)) {
    return { name, kind: "text", text: (await file.text()).slice(0, MAX_TEXT_CHARS) };
  }
  throw new Error(`« ${name} » : format non pris en charge (images, PDF, Word .docx, fichiers texte).`);
}

/* Icônes inline (la police de glyphes du projet est un sous-ensemble figé). */
const PaperclipIcon = (
  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
  </svg>
);
const MicIcon = (
  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="2" width="6" height="12" rx="3" />
    <path d="M5 10a7 7 0 0 0 14 0M12 19v3" />
  </svg>
);
const SpeakerIcon = (
  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor" stroke="none" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
  </svg>
);

type SpeechRecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function AIInput({ streaming, disabled, error, speakOn = false, onToggleSpeak, onSend, onStop, onDismissError }: Props) {
  const [value, setValue] = useState("");
  const [attachments, setAttachments] = useState<AIAttachmentInput[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [listening, setListening] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<InstanceType<SpeechRecognitionCtor> | null>(null);
  const baseValueRef = useRef("");
  const speechSupported = typeof window !== "undefined" && getRecognitionCtor() !== null;

  useEffect(() => {
    const el = ref.current;
    if (!el || listening) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value, listening]);

  useEffect(() => () => { recognitionRef.current?.abort(); }, []);

  const submit = () => {
    const text = value.trim();
    if ((!text && !attachments.length) || streaming || disabled || text.length > MAX_CHARS) return;
    setValue("");
    const joined = attachments;
    setAttachments([]);
    onSend(text, joined);
    ref.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  const onFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    setFileError(null);
    setReading(true);
    try {
      const room = MAX_FILES - attachments.length;
      const converted: AIAttachmentInput[] = [];
      for (const file of files.slice(0, Math.max(room, 0))) {
        try {
          converted.push(await toAttachment(file));
        } catch (e) {
          setFileError(e instanceof Error ? e.message : "Fichier illisible.");
        }
      }
      if (files.length > room) setFileError((prev) => prev ?? `Maximum ${MAX_FILES} pièces jointes par message.`);
      setAttachments((prev) => [...prev, ...converted].slice(0, MAX_FILES));
    } finally {
      setReading(false);
    }
  };

  const removeAttachment = (index: number) => setAttachments((prev) => prev.filter((_, i) => i !== index));

  const toggleListening = () => {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    baseValueRef.current = value.trim() ? `${value.trim()} ` : "";
    const rec = new Ctor();
    rec.lang = "fr-FR";
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      let interim = "";
      let finals = "";
      for (let i = 0; i < e.results.length; i++) {
        const result = e.results[i] as ArrayLike<{ transcript: string }> & { isFinal?: boolean };
        const text = result[0]?.transcript ?? "";
        if (result.isFinal) finals += text;
        else interim += text;
      }
      setValue((baseValueRef.current + finals + interim).slice(0, MAX_CHARS + 200));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const tooLong = value.length > MAX_CHARS;
  const canSend = (Boolean(value.trim()) || attachments.length > 0) && !tooLong && !disabled && !streaming && !reading;

  return (
    <div className="mx-auto w-full max-w-3xl">
      {error && (
        <div role="alert" className="mb-2 flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-danger">
          <Icon name="error" className="shrink-0 text-[16px]" />
          <span className="flex-1">{error}</span>
          {onDismissError && (
            <button type="button" onClick={onDismissError} aria-label="Fermer l'erreur" className="rounded-full p-1 hover:bg-danger/10">
              <Icon name="close" className="text-[15px]" />
            </button>
          )}
        </div>
      )}
      {fileError && (
        <div role="alert" className="mb-2 flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-danger">
          <Icon name="error" className="shrink-0 text-[16px]" />
          <span className="flex-1">{fileError}</span>
          <button type="button" onClick={() => setFileError(null)} aria-label="Fermer" className="rounded-full p-1 hover:bg-danger/10">
            <Icon name="close" className="text-[15px]" />
          </button>
        </div>
      )}
      <div
        className={cn(
          "rounded-[26px] border border-neutral-200 bg-white px-2.5 pb-2 pt-2.5 shadow-[0_2px_18px_rgba(10,50,25,0.07)] transition focus-within:border-neutral-300",
          disabled && "opacity-60",
        )}
      >
        {attachments.length > 0 && (
          <ul className="mb-2 flex flex-wrap gap-2 px-1.5" aria-label="Pièces jointes">
            {attachments.map((a, i) => (
              <li key={`${a.name}-${i}`} className="inline-flex max-w-[260px] items-center gap-2 rounded-2xl bg-mist py-1 pl-1 pr-1.5 text-xs font-medium text-neutral-700">
                {a.kind === "image" && a.dataUrl ? (
                  <img src={a.dataUrl} alt="" className="size-8 shrink-0 rounded-xl object-cover" />
                ) : (
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-lime-soft text-[10px] font-bold uppercase text-forest">
                    {a.name.split(".").pop()?.slice(0, 4) ?? "txt"}
                  </span>
                )}
                <span className="min-w-0 truncate">{a.name}</span>
                <button
                  type="button"
                  onClick={() => removeAttachment(i)}
                  aria-label={`Retirer ${a.name}`}
                  className="grid size-6 shrink-0 place-items-center rounded-full text-neutral-400 transition hover:bg-white hover:text-ink"
                >
                  <Icon name="close" className="text-[14px]" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <label htmlFor="classora-ai-input" className="sr-only">Votre message à Classora AI</label>
        <textarea
          id="classora-ai-input"
          ref={ref}
          rows={1}
          value={value}
          disabled={disabled}
          maxLength={MAX_CHARS + 200}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={listening ? "Écoute en cours… parlez maintenant" : "Message à Classora AI…"}
          className="max-h-[200px] min-h-10 w-full resize-none bg-transparent px-2.5 py-1.5 text-[15px] leading-relaxed text-ink placeholder:text-neutral-400 focus:outline-none"
        />
        <div className="flex items-center gap-1 px-1.5">
          <input
            ref={fileRef}
            type="file"
            multiple
            accept="image/*,.pdf,.docx,.txt,.md,.csv,.json,.log"
            className="hidden"
            onChange={onFiles}
            aria-label="Joindre des fichiers"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={disabled || reading || attachments.length >= MAX_FILES}
            aria-label="Joindre une image ou un fichier"
            title="Joindre une image ou un fichier (PDF, Word, texte)"
            className="grid size-9 place-items-center rounded-full text-neutral-500 transition hover:bg-mist hover:text-forest disabled:cursor-not-allowed disabled:opacity-40"
          >
            {PaperclipIcon}
          </button>
          <button
            type="button"
            onClick={toggleListening}
            disabled={disabled || !speechSupported || streaming}
            aria-label={listening ? "Arrêter la dictée vocale" : "Dicter votre message à la voix"}
            title={speechSupported ? (listening ? "Arrêter la dictée" : "Dictée vocale") : "Dictée vocale non prise en charge par ce navigateur"}
            aria-pressed={listening}
            className={cn(
              "grid size-9 place-items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-40",
              listening ? "animate-pulse bg-red-50 text-danger" : "text-neutral-500 hover:bg-mist hover:text-forest",
            )}
          >
            {MicIcon}
          </button>
          {onToggleSpeak && (
            <button
              type="button"
              onClick={onToggleSpeak}
              aria-label={speakOn ? "Désactiver la lecture vocale des réponses" : "Lire les réponses à voix haute"}
              title={speakOn ? "Lecture vocale activée" : "Lire les réponses à voix haute"}
              aria-pressed={speakOn}
              className={cn(
                "grid size-9 place-items-center rounded-full transition",
                speakOn ? "bg-forest text-white hover:bg-forest-600" : "text-neutral-500 hover:bg-mist hover:text-forest",
              )}
            >
              {SpeakerIcon}
            </button>
          )}
          {reading && <span className="ml-1 text-[11px] font-medium text-neutral-400">Lecture du fichier…</span>}
          {tooLong && <span className="ml-1 text-[11px] font-medium text-danger">{value.length} / {MAX_CHARS}</span>}
          <span className="flex-1" />
          {streaming ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Arrêter la génération"
              title="Arrêter la génération"
              className="grid size-9 place-items-center rounded-full border border-neutral-300 bg-white text-ink transition hover:bg-mist"
            >
              <svg viewBox="0 0 24 24" className="size-3.5" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2.5" fill="currentColor" /></svg>
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={!canSend}
              aria-label="Envoyer le message"
              title="Envoyer"
              className={cn(
                "grid size-9 place-items-center rounded-full transition",
                canSend ? "bg-forest text-white hover:bg-forest-600" : "cursor-not-allowed bg-neutral-100 text-neutral-300",
              )}
            >
              <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            </button>
          )}
        </div>
      </div>
      <p className="mt-2 text-center text-[11px] text-neutral-400">
        Classora AI peut se tromper · vérifiez les informations importantes.
      </p>
    </div>
  );
}
