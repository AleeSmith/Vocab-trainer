"use client";

// «Rəy bildir» düyməsi və forması. Düymə səhifənin axınındadır, ona görə cavab düymələrinin üstünü örtmür
import React, { useId, useRef, useState } from "react";
import Button from "@/components/Button";
import { HINTS, KINDS, MAX_TEXT, MIN_TEXT, textLength, type Kind } from "@/lib/feedback";
import { sendFeedback } from "./send";

// Eyni rəy sistemi ilə göndərilən xüsusi formalar (admin paneldə «Rəylər»ə düşür)
const FORMS = {
  contact: {
    title: "Əlaqə saxla",
    hint: "Kurs mərkəzinizin adı, tələbə sayı və əlaqə nömrəniz",
    thanks: "Təşəkkür edirik! Sizinlə əlaqə saxlayacağıq.",
    prefix: "Kurs mərkəzi: ",
  },
  teacher: {
    title: "Müəllim olmaq istəyirəm",
    hint: "Harada dərs deyirsiniz və neçə tələbəniz var?",
    thanks: "Müraciətiniz göndərildi. Admin təsdiqləyəndən sonra müəllim paneli görünəcək.",
    prefix: "Müəllim müraciəti: ",
  },
};

export default function FeedbackButton({ form }: { form?: keyof typeof FORMS }) {
  const special = form ? FORMS[form] : null;
  const title = special?.title ?? "Rəy bildir";
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [kind, setKind] = useState<Kind>(special ? "other" : "problem");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const open = () => {
    setSent(false);
    setError("");
    dialog.current?.showModal();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || textLength(text) < MIN_TEXT) return;
    setBusy(true);
    setError("");
    const result = await sendFeedback(kind, (special?.prefix ?? "") + text);
    setBusy(false);
    // Xəta olsa, yazılan mətn qalır və yenidən göndərmək olur
    if (result.error) return setError(result.error);
    setText("");
    setSent(true);
  };

  return (
    <>
      <Button variant="secondary" size={special ? "md" : "sm"} aria-haspopup="dialog" onClick={open}>
        {special ? title : "💬 Rəy bildir"}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={`${id}-title`}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md rounded-3xl border border-neutral-800 bg-neutral-950 text-left text-neutral-100 backdrop:bg-black/70"
      >
        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 id={`${id}-title`} className="font-semibold">{title}</h2>
            <button type="button" aria-label="Bağla" onClick={() => dialog.current?.close()} className="cursor-pointer px-2 text-neutral-400">✕</button>
          </div>
          {sent ? (
            <div className="space-y-3">
              <p role="status" className="notice">{special?.thanks ?? "Təşəkkür edirik! Rəyiniz bizə çatdı."}</p>
              <Button variant="secondary" autoFocus onClick={() => dialog.current?.close()}>Bağla</Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              {!special && <fieldset className="flex flex-wrap gap-4 text-sm">
                <legend className="mb-1 text-neutral-500">Növ</legend>
                {KINDS.map(([value, label]) => (
                  <label key={value} className="flex cursor-pointer items-center gap-1.5">
                    <input type="radio" name={`${id}-kind`} value={value} checked={kind === value} onChange={() => setKind(value)} />
                    {label}
                  </label>
                ))}
              </fieldset>}
              <div className="space-y-1">
                <label htmlFor={`${id}-text`} className="block text-sm">{special?.hint ?? HINTS[kind]}</label>
                <textarea
                  id={`${id}-text`}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={5}
                  maxLength={MAX_TEXT - (special?.prefix.length ?? 0)}
                  required
                  aria-describedby={`${id}-count ${id}-note`}
                  className="input py-2"
                />
                <p id={`${id}-count`} className="text-right text-xs text-neutral-500">
                  {textLength(text) < MIN_TEXT && `Ən azı ${MIN_TEXT} simvol · `}
                  {MAX_TEXT - (special?.prefix.length ?? 0) - text.length} simvol qalıb
                </p>
              </div>
              {error && <p role="alert" className="text-sm text-amber-300">{error}</p>}
              <Button type="submit" loading={busy} disabled={textLength(text) < MIN_TEXT}>Göndər</Button>
              <p id={`${id}-note`} className="text-xs text-neutral-500">
                {special
                  ? "Mesajı yalnız sayt administratoru görür. Parol yazmayın."
                  : "Mesajla birlikdə səhifənin ünvanı və cihazın növü göndərilir. Parol və şəxsi məlumat yazmayın."}
              </p>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
