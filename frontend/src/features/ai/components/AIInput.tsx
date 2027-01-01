// Compositeur de conversation : version « hero » encadrée sous les salutations
// avant la première requête, et version basse une fois la conversation lancée.
// Emojis, pièces jointes, dictée vocale et transcription sont partagés.

import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/utils/cn";
import { useVoiceDictation } from "../hooks/useVoiceDictation";
import type { AIAttachmentInput } from "../types/ai.types";
import { CloseIcon, EmojiIcon, MicIcon, PaperclipIcon, SendIcon, StopIcon } from "./waIcons";
import { VoiceWaveform } from "./VoiceWaveform";
// Worker PDF bundlé par Vite, chargé seulement si un PDF est joint.
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

const MAX_CHARS = 4000;
const MAX_FILES = 4;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_TEXT_CHARS = 15_000;
const TEXT_EXT = /\.(txt|md|csv|json|log)$/i;

function isImageAttachment(a: { kind: string; dataUrl?: string }): a is { kind: "image"; dataUrl: string } {
  return a.kind === "image" && Boolean(a.dataUrl);
}

interface Props {
  streaming: boolean;
  disabled?: boolean;
  error?: string | null;
  variant?: "docked" | "hero";
  /** Faux quand la transcription serveur n'est pas configurée (repli Chrome/Edge uniquement). */
  serverTranscription?: boolean;
  onSend: (text: string, attachments: AIAttachmentInput[]) => void;
  onStop: () => void;
  onDismissError?: () => void;
}

function readAsDataUrl(file: Blob): Promise<string> {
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

const EMOJIS = ["😊", "👍", "🙏", "👏", "🎉", "📚", "✍️", "💡", "✅", "❌", "📝", "🔍", "📊", "📅", "💬", "❤️", "🙌", "🤔", "✨", "📌", "🎓", "🧠", "⏰", "🙂"];

export function AIInput({
  streaming,
  disabled,
  error,
  variant = "docked",
  serverTranscription = true,
  onSend,
  onStop,
  onDismissError,
}: Props) {
  const hero = variant === "hero";
  const [value, setValue] = useState("");
  const [attachments, setAttachments] = useState<AIAttachmentInput[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const emojiRef = useRef<HTMLDivElement>(null);

  const voice = useVoiceDictation({
    onTranscript: (text) => setValue(text),
    onComplete: (text) => {
      setValue(text);
      ref.current?.focus();
      const end = text.length;
      window.requestAnimationFrame(() => ref.current?.setSelectionRange(end, end));
    },
    onError: (message) => setVoiceError(message),
    serverTranscription,
  });
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const listening = voice.listening;
  const transcribing = voice.transcribing;
  const audioLevels = voice.audioLevels;

  useEffect(() => {
    const el = ref.current;
    if (!el || listening) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, hero ? 220 : 150)}px`;
  }, [value, listening, hero]);

  useEffect(() => {
    if (!emojiOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!emojiRef.current?.contains(e.target as Node)) setEmojiOpen(false);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setEmojiOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [emojiOpen]);

  useEffect(() => {
    if (streaming && (voiceRef.current.listening || voiceRef.current.transcribing)) {
      voiceRef.current.cancel();
    }
  }, [streaming]);

  const submit = () => {
    const text = value.trim();
    if ((!text && !attachments.length) || streaming || disabled || text.length > MAX_CHARS) return;
    if (voiceRef.current.listening || voiceRef.current.transcribing) voiceRef.current.cancel();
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
    if (listening || transcribing) {
      voice.stop();
      return;
    }
    if (disabled || streaming) return;
    setVoiceError(null);
    void voice.start(value);
  };

  const tooLong = value.length > MAX_CHARS;
  const canSend = (Boolean(value.trim()) || attachments.length > 0) && !tooLong && !disabled && !streaming && !reading;

  const emojiButton = (
    <div ref={emojiRef} className="relative">
      <button
        type="button"
        onClick={() => setEmojiOpen((v) => !v)}
        disabled={disabled}
        aria-label="Ajouter un emoji"
        aria-expanded={emojiOpen}
        title="Emoji"
        className="grid size-9 shrink-0 place-items-center rounded-full text-neutral-500 transition hover:bg-lime-soft hover:text-forest disabled:opacity-40"
      >
        <EmojiIcon />
      </button>
      {emojiOpen && (
        <div className="popover-enter absolute bottom-11 left-0 z-30 w-64 rounded-xl bg-white p-2 shadow-soft ring-1 ring-forest/10">
          <div className="grid grid-cols-8 gap-0.5">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => { setValue((prev) => `${prev}${emoji}`.slice(0, MAX_CHARS + 200)); setEmojiOpen(false); ref.current?.focus(); }}
                className="grid size-7 place-items-center rounded-md text-[18px] transition hover:bg-lime-soft"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const paperclipButton = (
    <>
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
        className="grid size-9 shrink-0 place-items-center rounded-full text-neutral-500 transition hover:bg-lime-soft hover:text-forest disabled:cursor-not-allowed disabled:opacity-40"
      >
        <PaperclipIcon />
      </button>
    </>
  );

  const micButton = ((!value.trim() && !attachments.length) || listening || transcribing) && (
    <button
      type="button"
      onClick={toggleListening}
      disabled={disabled || streaming}
      aria-label={listening ? "Terminer l'enregistrement vocal" : transcribing ? "Transcription en cours" : "Enregistrer un vocal"}
      title={
        listening
          ? "Terminer l'enregistrement vocal"
          : transcribing
            ? "Transcription en cours…"
            : "Enregistrer votre requête à voix haute"
      }
      aria-pressed={listening}
      className={cn(
        "size-8 shrink-0 p-1 rounded-full border border-neutral-300 bg-white/60 transition-all duration-200",
        listening ? "text-danger" : transcribing ? "text-forest" : "text-neutral-500 hover:text-forest",
      )}
    >
      {listening ? <StopIcon className="size-5" /> : <MicIcon className="size-5" />}
    </button>
  );

  const actionButton = streaming ? (
    <button
      type="button"
      onClick={onStop}
      aria-label="Arrêter la génération"
      title="Arrêter la génération"
      className="grid size-11 shrink-0 place-items-center rounded-full bg-forest text-lime shadow-sm transition hover:bg-forest-600"
    >
      <StopIcon />
    </button>
  ) : canSend ? (
    <button
      type="button"
      onClick={submit}
      aria-label="Envoyer le message"
      title="Envoyer"
      className="grid size-11 shrink-0 place-items-center rounded-full bg-forest text-lime shadow-sm transition hover:bg-forest-600"
    >
      <SendIcon className="ml-0.5" />
    </button>
  ) : null;

  return (
    <div
      className={
        hero
          ? "mx-auto w-full max-w-[760px]"
          : "shrink-0 border-t border-neutral-200 bg-white px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:px-4 sm:pt-2.5 sm:pb-[calc(0.625rem+env(safe-area-inset-bottom))]"
      }
    >
      <div className={cn("mx-auto w-full", hero ? "max-w-none" : "max-w-[1000px]")}>
        {(error || fileError || voiceError) && (
          <div role="alert" className="mx-auto mb-2 flex max-w-[560px] items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-danger">
            <Icon name="error" className="shrink-0 text-[16px]" />
            <span className="flex-1">{error ?? fileError ?? voiceError}</span>
            <button
              type="button"
              onClick={() => { setFileError(null); setVoiceError(null); onDismissError?.(); }}
              aria-label="Fermer l'alerte"
              className="grid size-6 shrink-0 place-items-center rounded-full hover:bg-red-100"
            >
              <CloseIcon className="size-4" />
            </button>
          </div>
        )}

        {attachments.length > 0 && (
          <ul className="mb-2 flex flex-wrap gap-2 px-1.5" aria-label="Pièces jointes">
            {attachments.map((a, i) => (
              <li key={`${a.name}-${i}`} className="inline-flex max-w-[260px] items-center gap-2 rounded-lg bg-lime-soft px-2 py-1 text-xs font-medium text-forest">
                {isImageAttachment(a) ? (
                  <img src={a.dataUrl} alt="" className="size-8 shrink-0 rounded-md object-cover" />
                ) : (
                  <span className="grid size-8 shrink-0 place-items-center rounded-md bg-lime text-[10px] font-bold uppercase text-forest">
                    {a.name.split(".").pop()?.slice(0, 4) ?? "txt"}
                  </span>
                )}
                <span className="min-w-0 truncate">{a.name}</span>
                <button
                  type="button"
                  onClick={() => removeAttachment(i)}
                  aria-label={`Retirer ${a.name}`}
                  className="grid size-6 shrink-0 place-items-center rounded-full text-forest/60 transition hover:bg-white/70 hover:text-forest"
                >
                  <CloseIcon className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}


        {hero ? (
          <div className="rounded-3xl border border-forest/10 bg-white p-3 shadow-[0_2px_16px_rgba(15,61,30,0.08)] transition focus-within:border-forest/30 focus-within:shadow-[0_4px_24px_rgba(15,61,30,0.12)] sm:p-4">
            <div className="relative">
              <label htmlFor="classora-ai-input" className="sr-only">Votre première requête à Classora IA</label>
              <textarea
                id="classora-ai-input"
                ref={ref}
                rows={2}
                value={value}
                disabled={disabled}
                maxLength={MAX_CHARS + 200}
                onChange={(e) => { setValue(e.target.value); }}
                onKeyDown={onKeyDown}
                placeholder={transcribing ? "Transcription en cours…" : listening ? "Parlez votre requête…" : "Comment puis-je vous aider aujourd'hui ?"}
                className={cn(
                  "wa-input no-scrollbar w-full min-h-[84px] max-h-[220px] resize-none bg-transparent px-3 pt-2 text-[16.5px] leading-relaxed text-ink placeholder:text-neutral-400 focus:outline-none",
                  disabled && "opacity-60",
                  listening && "pointer-events-none text-transparent caret-transparent placeholder:text-transparent",
                )}
              />
              {listening && (
                <div className="pointer-events-none absolute inset-0 flex items-center px-1">
                  <VoiceWaveform levels={audioLevels} active className="h-14" />
                </div>
              )}
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 px-1 pb-1">
              <div className="flex items-center gap-0.5">
                {emojiButton}
                {paperclipButton}
              </div>
              <div className="flex items-center gap-1.5">
                {micButton}
                {actionButton}
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex h-full items-end rounded-3xl border border-forest/10 bg-white px-2 pb-2 pt-2 shadow-[0_4px_24px_rgba(15,61,30,0.1)] transition focus-within:border-forest/30 focus-within:shadow-[0_8px_32px_rgba(15,61,30,0.14)] sm:px-3">
            <div className="relative flex min-h-[44px] flex-1 items-end gap-0.5">
              {emojiButton}
              {paperclipButton}
              <div className="relative min-w-0 flex-1 self-center">
                <label htmlFor="classora-ai-input" className="sr-only">Votre message à Classora IA</label>
                <textarea
                  id="classora-ai-input"
                  ref={ref}
                  rows={1}
                  value={value}
                  disabled={disabled}
                  maxLength={MAX_CHARS + 200}
                  onChange={(e) => { setValue(e.target.value); }}
                  onKeyDown={onKeyDown}
                  placeholder={transcribing ? "Transcription en cours…" : listening ? "Parlez votre requête…" : "Écrivez votre message…"}
                className={cn(
                  "wa-input no-scrollbar min-h-[34px] max-h-[150px] w-full resize-none bg-transparent px-1 py-1.5 text-[15px] leading-[1.4] text-ink placeholder:text-neutral-400 focus:outline-none",
                  disabled && "opacity-60",
                  listening && "pointer-events-none text-transparent caret-transparent placeholder:text-transparent",
                )}
                />
                {listening && (
                  <div className="pointer-events-none absolute inset-0 flex items-center">
                    <VoiceWaveform levels={audioLevels} active className="h-7" />
                  </div>
                )}
              </div>
              {micButton}
              <div className="shrink-0 self-center">{actionButton}</div>
            </div>
          </div>
        )}

        {(reading || tooLong) && (
          <p className="mt-1 px-2 text-right text-[11px] text-neutral-500">
            {reading && "Lecture du fichier…"}
            {tooLong && <span className="font-semibold text-danger">{value.length} / {MAX_CHARS}</span>}
          </p>
        )}
      </div>
    </div>
  );
}
