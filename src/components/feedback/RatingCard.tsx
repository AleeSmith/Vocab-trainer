"use client";

// Məşqdən sonra qısa sual: «Məşq necə keçdi?»
import React, { useRef, useState } from "react";
import Button from "@/components/Button";
import { MAX_TEXT, rememberAsked } from "@/lib/feedback";
import { addFeedbackText, sendFeedback } from "./send";

export default function RatingCard({ onClose }: { onClose: () => void }) {
  const [rating, setRating] = useState<1 | -1 | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const saved = useRef<Promise<{ id?: string; error?: string }> | null>(null);

  const close = () => {
    rememberAsked();
    onClose();
  };

  // 👍 / 👎 dərhal yazılır
  const rate = async (value: 1 | -1) => {
    setRating(value);
    setError("");
    rememberAsked();
    saved.current = sendFeedback("rating", "", value);
    const result = await saved.current;
    if (result.error) setError(result.error);
  };

  // Mətn yeni rəy yaratmır, həmin qiymətə əlavə olunur
  const addText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || busy || rating === null) return;
    setBusy(true);
    setError("");
    let first = await saved.current;
    if (!first?.id) {
      saved.current = sendFeedback("rating", "", rating); // ilk yazı alınmamışdı
      first = await saved.current;
    }
    const result = first.id ? await addFeedbackText(first.id, text) : first;
    setBusy(false);
    if (result.error) return setError(result.error);
    setDone(true);
  };

  return (
    <section aria-label="Məşq haqqında sual" className="card mx-4 mt-4 max-w-md space-y-3 self-center sm:mx-auto sm:w-full">
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold">Məşq necə keçdi?</p>
        <button type="button" aria-label="Bağla" onClick={close} className="cursor-pointer px-2 text-neutral-400">✕</button>
      </div>
      <div className="flex gap-2">
        {([[1, "👍", "Yaxşı keçdi"], [-1, "👎", "Pis keçdi"]] as const).map(([value, icon, label]) => (
          <Button key={value} variant={rating === value ? "primary" : "secondary"} size="lg" aria-label={label}
            aria-pressed={rating === value} disabled={rating !== null} onClick={() => rate(value)}>
            {icon}
          </Button>
        ))}
      </div>
      {rating === -1 && !done && (
        <form onSubmit={addText} className="space-y-2">
          <label className="block text-sm">
            Nə mane oldu? <span className="text-neutral-500">(istəyə bağlı)</span>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={MAX_TEXT} autoFocus className="input mt-1 py-2" />
          </label>
          <Button type="submit" size="sm" loading={busy} disabled={!text.trim()}>Göndər</Button>
        </form>
      )}
      {(rating === 1 || done) && !error && <p role="status" className="text-sm text-neutral-500">Təşəkkür edirik!</p>}
      {error && <p role="alert" className="text-sm text-amber-300">{error}</p>}
    </section>
  );
}
