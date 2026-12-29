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

export function AIInput({ streaming, disabled, error, variant = "docked", onSend, onStop, onDismissError }: Props) {
  const hero = variant === "hero";
  const [value, setValue] = useState("");
  const [attachments, setAttachments] = useState<AIAttachmentInput[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceReady, setVoiceReady] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const emojiRef = useRef<HTMLDivElement>(null);

  const voice = useVoiceDictation({
    onTranscript: (text) => setValue(text),
    onComplete: (text) => {
      // On garde le texte dans le compositeur pour que l'utilisateur vérifie
      // la transcription avant de l'envoyer à l'IA.
      setValue(text);
      setVoiceReady(true);
      ref.current?.focus();
      const end = text.length;
      window.requestAnimationFrame(() => ref.current?.setSelectionRange(end, end));
    },
    onError: (message) => setVoiceError(message),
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
  }, [value, listening]);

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
    setVoiceReady(false);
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
    setVoiceReady(false);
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
                onClick={() => { setValue((prev) => `${prev}${emoji}`.slice(0, MAX_CHARS + 200)); setVoiceReady(false); setEmojiOpen(false); ref.current?.focus(); }}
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
      aria-label={listening ? "Terminer l'enregistrement" : transcribing ? "Transcription en cours" : "Enregistrer un vocal"}
      title={
        listening
          ? "Terminer l'enregistrement vocal et vérifier la transcription"
          : transcribing
            ? "Transcription en cours…"
            : "Maintenez pour enregistrer votre requête à voix haute"
      }
      aria-pressed={listening}
      className={cn(
        "size-10 shrink-0 place-items-center rounded-none transition-all duration-200",
        "bg-forest text-lime hover:bg-forest-600",
        listening
          ? "bg-danger text-white animate-pulse shadow-[0_0_0_4px_rgba(239,68,68,0.4)]"
          : transcribing
            ? "bg-forest text-white opacity-80"
            : "",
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

        {(listening || transcribing) && (
          <div className="mb-2 rounded-xl border border-forest/15 bg-lime-pale px-3.5 py-3" role="status" aria-live="polite">
            <div className="flex items-center gap-2">
              <span className={cn("size-2.5 shrink-0 rounded-full", transcribing ? "animate-pulse bg-leaf" : "animate-pulse bg-danger")} />
              <span className="text-[12px] font-bold uppercase tracking-wide text-forest">
                {transcribing ? "Transcription en cours…" : "Transcription en direct"}
              </span>
              <span className="flex-1" />
              <button
                type="button"
                onClick={voice.stop}
                disabled={transcribing}
                className="rounded-full bg-forest px-3 py-1 text-[11px] font-semibold text-lime transition hover:bg-forest-600 disabled:opacity-50"
              >
                Terminer
              </button>
              <button
                type="button"
                onClick={() => { voice.cancel(); setVoiceReady(false); }}
                className="rounded-full px-2.5 py-1 text-[11px] font-medium text-forest/70 transition hover:bg-lime-soft hover:text-forest"
              >
                Annuler
              </button>
            </div>
            {listening && (
              <div className="mt-3 mb-2">
                <p className="text-[10px] uppercase tracking-wider text-forest/60 mb-1.5">
                  Niveau audio
                </p>
                <VoiceWaveform levels={audioLevels} active={listening} />
              </div>
            )}
            <p className="mt-2 max-h-32 min-h-[24px] overflow-y-auto whitespace-pre-wrap text-[15px] leading-relaxed text-ink">
              {voice.liveText.trim() ||
                (transcribing
                  ? "Conversion de votre message vocal en texte…"
                  : "Parlez maintenant : votre requête s'écrit ici en temps réel…")}
            </p>
            <p className="mt-1.5 text-[11px] text-forest/70">
              Touchez « Terminer », vérifiez ou corrigez le texte, puis envoyez votre requête.
            </p>
          </div>
        )}

        {voiceReady && !listening && !transcribing && value.trim() && (
          <div className="mb-2 flex items-center gap-2 rounded-lg border border-forest/10 bg-lime-pale px-3 py-2 text-xs font-medium text-forest" role="status">
            <Icon name="check" className="shrink-0 text-[16px] text-forest" />
            <span className="flex-1">Transcription prête · vérifiez le texte puis envoyez</span>
            <button type="button" onClick={() => setVoiceReady(false)} className="rounded-full px-2 py-0.5 text-forest/70 hover:bg-lime-soft hover:text-forest">
              Masquer
            </button>
          </div>
        )}

        {hero ? (
          <div className="rounded-3xl border border-forest/15 bg-white p-4 shadow-card transition focus-within:border-forest/40 sm:p-5">
            <label htmlFor="classora-ai-input" className="sr-only">Votre première requête à Classora IA</label>
            <textarea
              id="classora-ai-input"
              ref={ref}
              rows={2}
              value={value}
              disabled={disabled}
              maxLength={MAX_CHARS + 200}
              onChange={(e) => { setValue(e.target.value); setVoiceReady(false); }}
              onKeyDown={onKeyDown}
              placeholder={transcribing ? "Transcription en cours…" : listening ? "Parlez votre requête…" : "Comment puis-je vous aider aujourd'hui ?"}
              className={cn(
                "wa-input w-full min-h-[84px] max-h-[220px] resize-none bg-transparent px-1 pt-1 text-[17px] leading-relaxed text-ink placeholder:text-neutral-400 focus:outline-none",
                disabled && "opacity-60",
              )}
            />
            <div className="mt-2 flex items-center justify-between gap-2">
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
          <div className="flex items-end gap-2">
            <div className="relative flex min-h-[46px] flex-1 items-end gap-0.5 rounded-2xl border border-neutral-200 bg-mist px-1.5 py-1 shadow-[0_1px_2px_rgba(15,61,30,0.06)]">
              {emojiButton}
              {paperclipButton}
              <label htmlFor="classora-ai-input" className="sr-only">Votre message à Classora IA</label>
              <textarea
                id="classora-ai-input"
                ref={ref}
                rows={1}
                value={value}
                disabled={disabled}
                maxLength={MAX_CHARS + 200}
                onChange={(e) => { setValue(e.target.value); setVoiceReady(false); }}
                onKeyDown={onKeyDown}
                placeholder={transcribing ? "Transcription en cours…" : listening ? "Parlez votre requête…" : "Message"}
                className={cn(
                  "wa-input min-h-[34px] max-h-[150px] w-full flex-1 resize-none self-center bg-transparent px-1 py-1.5 text-[15px] leading-[1.4] text-ink placeholder:text-neutral-400 focus:outline-none",
                  disabled && "opacity-60",
                )}
              />
              {micButton}
            </div>
            {actionButton}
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
