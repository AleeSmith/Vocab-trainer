"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import wordsData from "@/app/data/words.json";
import DeckPicker from "@/app/DeckPicker";
import Countdown from "@/app/Countdown";
import Leaderboard from "@/app/Leaderboard";
import AuthScreen, { type Account } from "@/app/AuthScreen";
import Link from "next/link";
import Arena from "@/app/Arena";
import { buildOptions } from "@/app/options";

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
const MODE_KEY = "vocab_mode";
const ANSWER_TIME_MS = 7000; // Sürətli rejimdə cavab vaxtı
const CORRECT_PAUSE_MS = 700; // Cavabdan sonra növbəti sözə qədər
const WRONG_PAUSE_MS = 1500; // Doğru cavabı görmək üçün bir az çox
const TIMED_OUT = ""; // selectedOption: vaxt bitdi, heç nə seçilmədi

type Mode = "normal" | "fast";

export default function HomePage() {
  const allWords = wordsData as WordItem[];

  const [playerId, setPlayerId] = useState<string>("");
  const [nickname, setNickname] = useState<string>("");
  const [account, setAccount] = useState<Account | null>(null);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const shownAtRef = useRef<number>(0); // cavab müddətini ölçmək üçün

  const [selectedDeck, setSelectedDeck] = useState<string>("All");
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [learnedIds, setLearnedIds] = useState<number[]>([]);
  const [mistakeStreaks, setMistakeStreaks] = useState<MistakeStreaks>({});
  // «Səhv etdiklərim» dəstəsi: cavab zamanı siyahı sürüşməsin deyə ayrıca saxlanılır
  const [mistakeQueue, setMistakeQueue] = useState<number[]>([]);
  const [mistakeNotice, setMistakeNotice] = useState<string>("");
  const [sessionScore, setSessionScore] = useState<number>(0);

  const [mode, setMode] = useState<Mode>("normal");
  const [isStarted, setIsStarted] = useState<boolean>(false); // sürətli rejim «Başla» ilə başlayır
  const [isPickerOpen, setIsPickerOpen] = useState<boolean>(false);
  const [cardNo, setCardNo] = useState<number>(0); // hər yeni kartda taymer sıfırlanır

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
    if (localStorage.getItem(MODE_KEY) === "fast") setMode("fast");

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

  useEffect(() => {
    fetch("/api/auth")
      .then((res) => res.json())
      .then((data) => setAccount(data.account))
      .catch(() => {})
      .finally(() => setIsAuthReady(true));
  }, []);

  // Hesab varsa onun adı, yoxdursa qonaq adı
  const displayName = account?.name ?? nickname;
  const showAuth = isAuthOpen || !displayName;

  // Dəstələr və hər birində öyrənilən söz sayı
  const decks = useMemo(() => {
    const learned = new Set(learnedIds);
    const names = Array.from(new Set(allWords.map((w) => w.deck)));
    return names.map((name) => {
      const words = allWords.filter((w) => w.deck === name);
      const [, category = name, range = name] =
        name.match(/^(.*) (\d+-\d+)$/) ?? [];
      return {
        name,
        category,
        range,
        total: words.length,
        learned: words.filter((w) => learned.has(w.id)).length,
      };
    });
  }, [allWords, learnedIds]);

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

  // Adi rejimdə klik yalnız seçir; nəticə «Təsdiqlə»dən sonra görünür
  const [pick, setPick] = useState<{ key: string; option: string } | null>(null);
  const cardKey = `${cardNo}-${currentWord?.id}`;
  const pending = mode === "normal" && pick?.key === cardKey ? pick.option : null;

  // Hər yeni kartda variantlar yenidən qarışır, cavab verilənə qədər sabit qalır
  const options = useMemo(
    // Server tərəfdə ön-render zamanı qurulmur (Math.random)
    () => (isAuthReady && currentWord ? buildOptions(currentWord, allWords) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentWord?.id, cardNo, isAuthReady]
  );

  const saveMistakeStreaks = (next: MistakeStreaks) => {
    setMistakeStreaks(next);
    try {
      localStorage.setItem(MISTAKES_KEY, JSON.stringify(next));
    } catch {
      // Storage kvotası xətasını ötür
    }
  };

  const handleSignedIn = (next: Account, claimed: number) => {
    setAccount(next);
    setIsAuthOpen(false);
    // Qonaq nəticələri hesaba bağlandısa, bu brauzerə yeni qonaq ID-si verilir
    if (claimed > 0) {
      const fresh = crypto.randomUUID?.() ?? `player-${Date.now()}`;
      localStorage.setItem(PLAYER_ID_KEY, fresh);
      setPlayerId(fresh);
    }
  };

  const handleGuest = (name: string) => {
    localStorage.setItem(NICKNAME_KEY, name);
    setNickname(name);
    setIsAuthOpen(false);
  };

  const handleLogout = async () => {
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    }).catch(() => null);
    if (!res?.ok) return;
    localStorage.removeItem(NICKNAME_KEY);
    setNickname("");
    setAccount(null);
    setIsStarted(false);
  };

  const sendAttempt = async (wordId: number, option: string) => {
    if (!playerId || !displayName) return;
    try {
      const res = await fetch("/api/attempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          player_id: playerId,
          nickname: displayName,
          word_id: wordId,
          selected_option: option,
          mode,
          answer_ms: Date.now() - shownAtRef.current,
        }),
      });
      // İstifadəçiyə göstərilmir; səbəbi brauzer konsolunda (F12) görünür
      if (!res.ok) console.warn("Cavab bazaya yazılmadı:", res.status, await res.text());
    } catch (error) {
      console.warn("Cavab bazaya yazılmadı:", error);
    }
  };

  useEffect(() => {
    shownAtRef.current = Date.now();
  }, [cardNo, isStarted, showAuth, currentWord?.id]);

  // Sürətli rejimdə «Başla» basılana qədər söz və taymer gizlidir
  const isWaiting = mode === "fast" && !isStarted;

  const handleStart = () => {
    if (selectedOption !== null) handleNextWord();
    setIsStarted(true);
  };

  const handleModeChange = (next: Mode) => {
    if (next === mode) return;
    setIsStarted(false);
    setMode(next);
    localStorage.setItem(MODE_KEY, next);
  };

  const handleTimeout = () => {
    if (!currentWord || selectedOption !== null) return;
    setSelectedOption(TIMED_OUT);
    saveMistakeStreaks({ ...mistakeStreaks, [currentWord.id]: 0 });
    setMistakeNotice("«Səhv etdiklərim» siyahısına əlavə edildi");
    sendAttempt(currentWord.id, TIMED_OUT);
  };

  const handleDeckChange = (newDeck: string) => {
    setSelectedDeck(newDeck);
    setIsStarted(false);
    setCardNo((n) => n + 1);
    if (newDeck === MISTAKES_DECK) setMistakeQueue(mistakeIds);
    setCurrentIndex(0);
    setSelectedOption(null);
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

  const handleSelectOption = (option: string) => {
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

    sendAttempt(currentWord.id, option);
  };

  const handleOptionClick = (option: string) => {
    if (selectedOption !== null) return;
    if (mode === "fast") handleSelectOption(option);
    else setPick({ key: cardKey, option });
  };

  const handleConfirm = () => {
    if (pending === null) return;
    setPick(null);
    handleSelectOption(pending);
  };

  const handleNextWord = () => {
    if (filteredWords.length === 0) return;
    setCardNo((n) => n + 1);
    setSelectedOption(null);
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

  // Klaviatura: 1–4 cavab, Enter növbəti söz, S tələffüz
  useEffect(() => {
    if (showAuth) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !currentWord) return;
      const target = e.target as HTMLElement;
      if (target.closest("input, dialog")) return;
      if (isWaiting) {
        if (e.key === "Enter" && !target.closest("button")) handleStart();
        return;
      }

      const option = options[Number(e.key) - 1];
      if (option) {
        handleOptionClick(option);
      } else if (e.key.toLowerCase() === "s") {
        handleSpeak(currentWord.en);
      } else if (
        e.key === "Enter" &&
        pending !== null &&
        (!target.closest("button") || target.closest('[data-state="picked"]'))
      ) {
        e.preventDefault();
        handleConfirm();
      } else if (
        e.key === "Enter" &&
        selectedOption !== null &&
        !target.closest("button")
      ) {
        handleNextWord();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const primaryButton =
    "qbig w-full rounded-2xl bg-neutral-100 py-3.5 text-sm font-medium text-neutral-950 transition hover:bg-white cursor-pointer";

  if (!isAuthReady) {
    return <main className="quest min-h-dvh" />;
  }

  if (showAuth) {
    return (
      <AuthScreen
        guestId={playerId}
        guestName={nickname}
        onSignedIn={handleSignedIn}
        onGuest={handleGuest}
        onCancel={displayName ? () => setIsAuthOpen(false) : undefined}
      />
    );
  }

  const answered = selectedOption !== null;
  const isAnswerRight = answered && selectedOption === currentWord?.az;
  const progress = currentWord
    ? ((currentIndex + 1) / filteredWords.length) * 100
    : 0;

  return (
    <main className="min-h-dvh bg-neutral-950 text-neutral-100 flex justify-center px-5 py-4 sm:items-center">
      <div className="flex w-full max-w-md flex-col gap-4">
        <h1 className="qtitle">VOCAB <span>QUEST</span></h1>
        <Arena mood={!currentWord || !answered ? "idle" : isAnswerRight ? "happy" : "sad"} name={displayName} />

        {/* Üst panel: dəstə seçimi və istifadəçi adı */}
        <header className="qhud space-y-3">
          <div className="flex items-center justify-between gap-3">
            <DeckPicker
              decks={decks}
              selected={selectedDeck}
              allValue="All"
              mistakesValue={MISTAKES_DECK}
              mistakeCount={mistakeIds.length}
              onSelect={handleDeckChange}
              onOpenChange={setIsPickerOpen}
            />
            <Leaderboard onOpenChange={setIsPickerOpen} />
            <button
              type="button"
              onClick={() => {
                setIsAuthOpen(true);
                setIsStarted(false);
              }}
              disabled={account !== null}
              title={account ? undefined : "Qeydiyyat / giriş"}
              className="truncate py-2 text-sm text-neutral-400 hover:text-white cursor-pointer"
            >
              {displayName}
            </button>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-neutral-900">
            <div
              className="h-full rounded-full bg-neutral-500 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex gap-1 rounded-full bg-neutral-900 p-1 text-sm">
            {([
              ["normal", "Adi"],
              ["fast", "⚡ Sürətli · 7 san"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => handleModeChange(value)}
                className={`flex-1 rounded-full py-2 transition cursor-pointer ${
                  mode === value
                    ? "bg-neutral-100 text-neutral-950"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </header>

        {!currentWord ? (
          <div className="space-y-6 py-16 text-center">
            <p className="text-neutral-300">
              {selectedDeck === MISTAKES_DECK
                ? "Səhv etdiyiniz söz qalmayıb 🎉"
                : "Söz bazası tapılmadı."}
            </p>
            {selectedDeck === MISTAKES_DECK && (
              <button
                type="button"
                onClick={() => handleDeckChange("All")}
                className={primaryButton}
              >
                Bütün sözlərə qayıt
              </button>
            )}
          </div>
        ) : isWaiting ? (
          <div className="space-y-6 py-12 text-center">
            <div className="space-y-2">
              <p className="text-lg font-semibold">Hazırsınız?</p>
              <p className="text-sm text-neutral-400">
                Əvvəlcə yuxarıdan dəstəni seçin. Hər sözə 7 saniyə veriləcək.
              </p>
              <p className="text-xs text-neutral-500">
                Seçilmiş dəstədə {filteredWords.length} söz
              </p>
            </div>
            <button type="button" onClick={handleStart} className={primaryButton}>
              Başla
            </button>
          </div>
        ) : (
          <>
            {/* Söz */}
            <div key={currentWord.id} className="qcard py-6 px-3 text-center">
              <div className="text-xs text-neutral-500">
                {currentIndex + 1} / {filteredWords.length}
                {Object.prototype.hasOwnProperty.call(
                  mistakeStreaks,
                  currentWord.id
                )
                  ? ` · təkrar ${mistakeStreaks[currentWord.id]}/${CLEAR_STREAK_TARGET}`
                  : ""}
              </div>
              <div lang="en" className="mt-3 break-words text-4xl font-semibold tracking-tight">
                {currentWord.en}
              </div>
              <button
                type="button"
                onClick={() => handleSpeak(currentWord.en)}
                className="qlisten mt-4 px-6 py-2 text-lg cursor-pointer"
              >
                ♪ Dinlə
              </button>
            </div>

            {/* Sürətli rejim: cavab vaxtı və avtomatik keçid */}
            {mode === "fast" && !isPickerOpen && (
              <Countdown
                key={`${cardNo}-${answered ? "next" : "answer"}`}
                ms={
                  !answered
                    ? ANSWER_TIME_MS
                    : isAnswerRight
                      ? CORRECT_PAUSE_MS
                      : WRONG_PAUSE_MS
                }
                onDone={answered ? handleNextWord : handleTimeout}
                showBar={!answered}
              />
            )}

            {/* Cavab variantları */}
            <div className="ans space-y-4">
              {options.map((option, i) => {
                const isPicked = selectedOption === option;
                const isRight = option === currentWord.az;

                let btnStyle =
                  "border-neutral-800 hover:border-neutral-600 hover:bg-neutral-900";
                let mark = String(i + 1);
                const isPending = pending === option;
                if (isPending) btnStyle = "border-neutral-100 bg-neutral-800";

                if (answered) {
                  if (isRight) {
                    btnStyle = "border-emerald-600 bg-emerald-950/50 text-emerald-200";
                    mark = "✓";
                  } else if (isPicked) {
                    btnStyle = "border-rose-600 bg-rose-950/50 text-rose-200";
                    mark = "✗";
                  } else {
                    btnStyle = "border-neutral-900 text-neutral-600";
                  }
                }

                return (
                  <button
                    key={option}
                    type="button"
                    disabled={answered}
                    data-state={answered ? (isRight ? "good" : isPicked ? "bad" : "off") : isPending ? "picked" : undefined}
                    aria-pressed={mode === "normal" && !answered ? isPending : undefined}
                    onClick={() => handleOptionClick(option)}
                    className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-left text-base transition cursor-pointer disabled:cursor-default ${btnStyle}`}
                  >
                    <span aria-hidden className="w-4 shrink-0 text-center text-xs opacity-60">
                      {mark}
                    </span>
                    {option}
                  </button>
                );
              })}
            </div>

            {/* Nəticə və növbəti söz */}
            <div className="space-y-3">
              <div aria-live="polite" className="min-h-10 text-center text-sm">
                {answered && (
                  <p className={isAnswerRight ? "text-emerald-300" : "text-rose-300"}>
                    {isAnswerRight
                      ? "Doğru!"
                      : `${selectedOption === TIMED_OUT ? "Vaxt bitdi" : "Səhv"}. Doğru cavab: ${currentWord.az}`}
                  </p>
                )}
                {mistakeNotice && (
                  <p className="mt-1 text-xs text-neutral-400">{mistakeNotice}</p>
                )}
              </div>
              {mode === "normal" && !answered && (
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={pending === null}
                  className={`${primaryButton} disabled:cursor-default disabled:opacity-40`}
                >
                  Təsdiqlə
                </button>
              )}
              <button
                type="button"
                onClick={handleNextWord}
                className={
                  answered
                    ? primaryButton
                    : "w-full py-3.5 text-sm text-neutral-500 hover:text-neutral-200 cursor-pointer"
                }
              >
                {answered ? "Növbəti söz →" : "Keç →"}
              </button>
            </div>
          </>
        )}

        <footer className="text-center text-xs text-neutral-500">
          Öyrənilib {learnedIds.length}/{allWords.length} · Sessiyada doğru {sessionScore}
          <span className="mt-2 flex justify-center gap-4 text-neutral-400">
            {account ? (
              <>
                <Link href="/me" className="hover:text-white">Nəticələrim</Link>
                {account.isTeacher && <Link href="/teacher" className="hover:text-white">Müəllim paneli</Link>}
                {account.isAdmin && <Link href="/admin" className="hover:text-white">Admin panel</Link>}
                <button type="button" onClick={handleLogout} className="hover:text-white cursor-pointer">
                  Çıxış
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIsAuthOpen(true);
                  setIsStarted(false);
                }}
                className="hover:text-white cursor-pointer"
              >
                Qeydiyyat / Daxil ol
              </button>
            )}
          </span>
        </footer>
      </div>
    </main>
  );
}
