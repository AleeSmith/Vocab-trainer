"use client";

import React, { useEffect, useMemo, useState } from "react";
import wordsData from "@/app/data/words.json";

type WordItem = {
  id: number;
  deck: string;
  en: string;
  az: string;
  options: string[];
};

type MistakeStreaks = Record<number, number>; // word.id -> ardıcıl doğru cavab sayı

const PLAYER_ID_KEY = "vocab_player_id";
const NICKNAME_KEY = "vocab_nickname";
const LEARNED_KEY = "vocab_learned_ids";
const MISTAKES_KEY = "vocab_mistake_streaks";
const MISTAKES_DECK = "__MISTAKES__";
const CLEAR_STREAK_TARGET = 2; // Səhv siyahısından çıxmaq üçün ardıcıl doğru sayı

export default function HomePage() {
  const allWords = wordsData as WordItem[];

  const decks = useMemo(() => {
    const unique = Array.from(new Set(allWords.map((w) => w.deck)));
    return ["All", ...unique];
  }, [allWords]);

  const [playerId, setPlayerId] = useState<string>("");
  const [nickname, setNickname] = useState<string>("");
  const [nameInput, setNameInput] = useState<string>("");
  const [isEditingName, setIsEditingName] = useState<boolean>(false);

  const [selectedDeck, setSelectedDeck] = useState<string>("All");
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [learnedIds, setLearnedIds] = useState<number[]>([]);
  const [mistakeStreaks, setMistakeStreaks] = useState<MistakeStreaks>({});
  // «Səhv etdiklərim» dəstəsi: cavab zamanı siyahı sürüşməsin deyə ayrıca saxlanılır
  const [mistakeQueue, setMistakeQueue] = useState<number[]>([]);
  const [mistakeNotice, setMistakeNotice] = useState<string>("");
  const [sessionScore, setSessionScore] = useState<number>(0);
  const [logStatus, setLogStatus] = useState<string>("");

  // Təkrar girişdə istifadəçini və yadda saxlanılan proqresi bərpa et
  useEffect(() => {
    let existingId = localStorage.getItem(PLAYER_ID_KEY);
    if (!existingId) {
      existingId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `player-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(PLAYER_ID_KEY, existingId);
    }
    setPlayerId(existingId);

    const savedNick = localStorage.getItem(NICKNAME_KEY) || "";
    setNickname(savedNick);
    setNameInput(savedNick);

    try {
      const rawLearned = localStorage.getItem(LEARNED_KEY);
      if (rawLearned) {
        const parsed = JSON.parse(rawLearned);
        if (Array.isArray(parsed)) {
          setLearnedIds(parsed.map(Number));
        }
      }
    } catch {
      // LocalStorage parse xətasını ötür
    }

    try {
      const rawMistakes = localStorage.getItem(MISTAKES_KEY);
      if (rawMistakes) {
        const parsed = JSON.parse(rawMistakes);
        if (parsed && typeof parsed === "object") {
          const cleaned: MistakeStreaks = {};
          for (const [key, val] of Object.entries(parsed)) {
            const numId = Number(key);
            const numStreak = Number(val);
            if (!Number.isNaN(numId) && !Number.isNaN(numStreak)) {
              cleaned[numId] = numStreak;
            }
          }
          setMistakeStreaks(cleaned);
        }
      }
    } catch {
      // LocalStorage parse xətasını ötür
    }
  }, []);

  const mistakeIds = useMemo(
    () => Object.keys(mistakeStreaks).map(Number),
    [mistakeStreaks]
  );

  const filteredWords = useMemo(() => {
    if (selectedDeck === "All") return allWords;
    if (selectedDeck === MISTAKES_DECK) {
      return allWords.filter((w) => mistakeQueue.includes(w.id));
    }
    return allWords.filter((w) => w.deck === selectedDeck);
  }, [allWords, selectedDeck, mistakeQueue]);

  const currentWord =
    filteredWords[currentIndex] || filteredWords[0] || undefined;

  const saveMistakeStreaks = (next: MistakeStreaks) => {
    setMistakeStreaks(next);
    try {
      localStorage.setItem(MISTAKES_KEY, JSON.stringify(next));
    } catch {
      // Storage kvotası xətasını ötür
    }
  };

  const handleSaveNickname = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim();
    if (!cleaned) return;
    localStorage.setItem(NICKNAME_KEY, cleaned);
    setNickname(cleaned);
    setIsEditingName(false);
  };

  const handleDeckChange = (newDeck: string) => {
    setSelectedDeck(newDeck);
    if (newDeck === MISTAKES_DECK) setMistakeQueue(mistakeIds);
    setCurrentIndex(0);
    setSelectedOption(null);
    setLogStatus("");
    setMistakeNotice("");
  };

  const handleSpeak = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  };

  const handleSelectOption = async (option: string) => {
    if (!currentWord || selectedOption !== null) return;

    setSelectedOption(option);
    setMistakeNotice("");
    const isCorrect = option === currentWord.az;
    const wasInMistakes = Object.prototype.hasOwnProperty.call(
      mistakeStreaks,
      currentWord.id
    );

    if (isCorrect) {
      setSessionScore((prev) => prev + 1);
      if (!learnedIds.includes(currentWord.id)) {
        const updated = [...learnedIds, currentWord.id];
        setLearnedIds(updated);
        localStorage.setItem(LEARNED_KEY, JSON.stringify(updated));
      }

      if (wasInMistakes) {
        const nextStreak = (mistakeStreaks[currentWord.id] || 0) + 1;
        if (nextStreak >= CLEAR_STREAK_TARGET) {
          const updatedStreaks = { ...mistakeStreaks };
          delete updatedStreaks[currentWord.id];
          saveMistakeStreaks(updatedStreaks);
          setMistakeNotice("Səhv etdiklərim siyahısından çıxarıldı!");
        } else {
          const updatedStreaks = {
            ...mistakeStreaks,
            [currentWord.id]: nextStreak,
          };
          saveMistakeStreaks(updatedStreaks);
          const remaining = CLEAR_STREAK_TARGET - nextStreak;
          setMistakeNotice(
            `Siyahıdan çıxmaq üçün ardıcıl ${remaining} dəfə də doğru cavab verin`
          );
        }
      }
    } else {
      const updatedStreaks: MistakeStreaks = {
        ...mistakeStreaks,
        [currentWord.id]: 0,
      };
      saveMistakeStreaks(updatedStreaks);
      setMistakeNotice("«Səhv etdiklərim» siyahısına əlavə edildi");
    }

    if (playerId && nickname) {
      setLogStatus("Yadda saxlanır...");
      try {
        const res = await fetch("/api/attempt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            player_id: playerId,
            nickname,
            deck: currentWord.deck,
            word_id: currentWord.id,
            word_en: currentWord.en,
            selected_option: option,
            is_correct: isCorrect,
          }),
        });
        setLogStatus(res.ok ? "Qeydə alındı" : "Baza xətası");
      } catch {
        setLogStatus("Şəbəkə xətası");
      }
    }
  };

  const handleNextWord = () => {
    if (filteredWords.length === 0) return;
    setSelectedOption(null);
    setLogStatus("");
    setMistakeNotice("");

    // Siyahıdan çıxmış sözü yalnız indi növbədən sil; indeks artıq növbəti sözü göstərir
    if (
      selectedDeck === MISTAKES_DECK &&
      currentWord &&
      !mistakeIds.includes(currentWord.id)
    ) {
      setMistakeQueue((prev) => prev.filter((id) => id !== currentWord.id));
      setCurrentIndex((prev) =>
        prev < filteredWords.length - 1 ? prev : 0
      );
      return;
    }

    setCurrentIndex((prev) => (prev + 1) % filteredWords.length);
  };

  // İlk dəfə daxil olan və hələ ləqəb yazmamış istifadəçi ekranı
  if (!nickname || isEditingName) {
    return (
      <main className="min-h-screen bg-neutral-950 text-neutral-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-neutral-800 bg-neutral-900 p-6 shadow-xl">
          <h1 className="text-xl font-semibold mb-2">Vocab Trainer</h1>
          <p className="text-sm text-neutral-400 mb-5">
            Test nəticələrinizin, öyrəndiyiniz sözlərin və səhvlərinizin
            qeydə alınması üçün adınızı və ya ləqəbinizi daxil edin. Eyni
            brauzerdən növbəti girişlərdə avtomatik tanınacaqsınız.
          </p>
          <form onSubmit={handleSaveNickname} className="space-y-4">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Məsələn: Əli / AleeSmith"
              maxLength={40}
              required
              className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-4 py-2.5 text-sm text-white focus:border-neutral-400 focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-white text-neutral-950 font-medium py-2.5 text-sm hover:bg-neutral-200 transition cursor-pointer"
              >
                Davam et
              </button>
              {nickname && (
                <button
                  type="button"
                  onClick={() => {
                    setNameInput(nickname);
                    setIsEditingName(false);
                  }}
                  className="rounded-xl border border-neutral-700 px-4 py-2.5 text-sm text-neutral-300 hover:bg-neutral-800 transition cursor-pointer"
                >
                  Ləğv et
                </button>
              )}
            </div>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-neutral-800 bg-neutral-900 p-6 space-y-6 shadow-xl">
        {/* Üst panel: Başlıq, istifadəçi adı və dəstə seçimi */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 pb-4">
          <div>
            <h1 className="text-lg font-semibold">Vocab Trainer</h1>
            <p className="text-xs text-neutral-400 mt-0.5">
              İstifadəçi:{" "}
              <span className="text-neutral-200 font-medium">{nickname}</span>{" "}
              · Öyrənilən sözlər:{" "}
              <span className="text-neutral-200 font-medium">
                {learnedIds.length}/{allWords.length}
              </span>{" "}
              · Səhv:{" "}
              <span className="text-rose-300 font-medium">
                {mistakeIds.length}
              </span>{" "}
              · Sessiya: {sessionScore}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setNameInput(nickname);
                setIsEditingName(true);
              }}
              className="rounded-lg border border-neutral-700 px-2.5 py-1.5 text-xs text-neutral-300 hover:bg-neutral-800 transition cursor-pointer"
            >
              Adı dəyiş
            </button>

            <select
              value={selectedDeck}
              onChange={(e) => handleDeckChange(e.target.value)}
              aria-label="Dəstə seçin"
              className="rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-xs text-neutral-100 focus:border-neutral-400 focus:outline-none"
            >
              {decks.map((deck) => (
                <option key={deck} value={deck}>
                  {deck}
                </option>
              ))}
              <option value={MISTAKES_DECK}>
                Səhv etdiklərim ({mistakeIds.length})
              </option>
            </select>
          </div>
        </div>

        {/* Səhv etdiklərim seçilib, amma siyahı boşdursa */}
        {!currentWord ? (
          <div className="rounded-xl border border-neutral-800 bg-neutral-950 p-8 text-center space-y-3">
            <p className="text-sm text-neutral-300">
              {selectedDeck === MISTAKES_DECK
                ? "Hal-hazırda «Səhv etdiklərim» siyahısında söz yoxdur."
                : "Söz bazası tapılmadı."}
            </p>
            {selectedDeck === MISTAKES_DECK && (
              <button
                type="button"
                onClick={() => handleDeckChange("All")}
                className="rounded-xl bg-white text-neutral-950 font-medium px-4 py-2 text-xs hover:bg-neutral-200 transition cursor-pointer"
              >
                Bütün sözlərə qayıt
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Söz kartı */}
            <div className="rounded-xl border border-neutral-800 bg-neutral-950 p-6 text-center space-y-2">
              <div className="text-[11px] uppercase tracking-wider text-neutral-500">
                {currentWord.deck} · {currentIndex + 1}/{filteredWords.length}
                {Object.prototype.hasOwnProperty.call(
                  mistakeStreaks,
                  currentWord.id
                )
                  ? ` · Ardıcıl doğru: ${mistakeStreaks[currentWord.id]}/${CLEAR_STREAK_TARGET}`
                  : ""}
              </div>
              <div className="flex items-center justify-center gap-3 pt-1">
                <span className="text-3xl font-bold tracking-tight">
                  {currentWord.en}
                </span>
                <button
                  type="button"
                  onClick={() => handleSpeak(currentWord.en)}
                  className="rounded-lg border border-neutral-700 bg-neutral-900 px-2.5 py-1 text-xs text-neutral-200 hover:bg-neutral-800 transition cursor-pointer"
                >
                  🔊 Dinlə
                </button>
              </div>
              <p className="text-xs text-neutral-400">
                Doğru Azərbaycan tərcüməsini seçin
              </p>
            </div>

            {/* Cavab variantları */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentWord.options.map((option) => {
                const isPicked = selectedOption === option;
                const isRight = option === currentWord.az;

                let btnStyle =
                  "border-neutral-800 bg-neutral-950 text-neutral-200 hover:border-neutral-600";

                if (selectedOption !== null) {
                  if (isRight) {
                    btnStyle =
                      "border-emerald-600 bg-emerald-950/60 text-emerald-200";
                  } else if (isPicked) {
                    btnStyle =
                      "border-rose-600 bg-rose-950/60 text-rose-200";
                  } else {
                    btnStyle =
                      "border-neutral-800/60 bg-neutral-950/40 text-neutral-500";
                  }
                }

                return (
                  <button
                    key={option}
                    type="button"
                    disabled={selectedOption !== null}
                    onClick={() => handleSelectOption(option)}
                    className={`rounded-xl border px-4 py-3 text-left text-sm transition cursor-pointer disabled:cursor-default ${btnStyle}`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>

            {/* Alt sətr: Status, səhv siyahısı qeydi və Növbəti söz düyməsi */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="text-xs text-neutral-400 space-y-0.5">
                <div>
                  {selectedOption === null
                    ? "Cavab seçin..."
                    : selectedOption === currentWord.az
                      ? `Doğru! ${logStatus ? `(${logStatus})` : ""}`
                      : `Səhv — Doğru cavab: ${currentWord.az} ${logStatus ? `(${logStatus})` : ""}`}
                </div>
                {mistakeNotice && (
                  <div className="text-[11px] text-neutral-300">
                    {mistakeNotice}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleNextWord}
                className="rounded-xl bg-white text-neutral-950 font-medium px-4 py-2 text-xs hover:bg-neutral-200 transition cursor-pointer"
              >
                Növbəti söz →
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
