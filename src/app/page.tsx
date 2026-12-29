"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import wordsData from "@/app/data/words.json";
import DeckPicker from "@/app/DeckPicker";
import Countdown from "@/app/Countdown";
import Leaderboard from "@/app/Leaderboard";
import AuthScreen, { type Account } from "@/app/AuthScreen";
import Link from "next/link";
import Arena from "@/app/Arena";
import { GAME } from "@/app/game";
import { buildOptions, isCorrect, pickKind, sentenceFor, FORMATS, KIND_LABEL, KIND_TIME_MS, TEACHER_WORD_ID, type Format, type Kind } from "@/app/questions";

type WordItem = {
  id: number;
  deck: string;
  en: string;
  az: string;
  options: string[];
};

// Cavabın nəticəsi növbəti sual açılandan sonra göstərilir
type Result = { correct: boolean; timedOut: boolean; answer: string; en: string; az: string; note: string };

type MistakeStreaks = Record<number, number>; // word.id -> ardıcıl doğru cavab sayı

const PLAYER_ID_KEY = "vocab_player_id";
const NICKNAME_KEY = "vocab_nickname";
const LEARNED_KEY = "vocab_learned_ids";
const MISTAKES_KEY = "vocab_mistake_streaks";
const MISTAKES_DECK = "__MISTAKES__";
const CLEAR_STREAK_TARGET = 2; // Səhv siyahısından çıxmaq üçün ardıcıl doğru sayı
const MODE_KEY = "vocab_mode";
const FORMAT_KEY = "vocab_format";
const TIMED_OUT = ""; // selectedOption: vaxt bitdi, heç nə seçilmədi

type Mode = "normal" | "fast";

const baseWords = wordsData as WordItem[];

export default function HomePage() {
  const [teacherWords, setTeacherWords] = useState<WordItem[]>([]);

  const [playerId, setPlayerId] = useState<string>("");
  const [nickname, setNickname] = useState<string>("");
  const [account, setAccount] = useState<Account | null>(null);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const shownAtRef = useRef<number>(0); // cavab müddətini ölçmək üçün

  const [selectedDeck, setSelectedDeck] = useState<string>("All");
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [result, setResult] = useState<Result | null>(null);
  const [answerNo, setAnswerNo] = useState<number>(0);
  const [lastKind, setLastKind] = useState<Kind | null>(null);
  const [format, setFormat] = useState<Format>("translate");
  const [learnedIds, setLearnedIds] = useState<number[]>([]);
  const [mistakeStreaks, setMistakeStreaks] = useState<MistakeStreaks>({});
  // «Səhv etdiklərim» dəstəsi: cavab zamanı siyahı sürüşməsin deyə ayrıca saxlanılır
  const [mistakeQueue, setMistakeQueue] = useState<number[]>([]);
  const [sessionScore, setSessionScore] = useState<number>(0);

  const [assignments, setAssignments] = useState<{ id: string; deck: string; due: string; total: number; done: number }[]>([]);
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
    const savedFormat = FORMATS.find(([f]) => f === localStorage.getItem(FORMAT_KEY));
    if (savedFormat) setFormat(savedFormat[0]);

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

  useEffect(() => {
    if (!account) return;
    fetch("/api/words")
      .then((res) => res.json())
      .then((words: Omit<WordItem, "options">[]) => setTeacherWords(words.map((w) => ({ ...w, options: [] }))))
      .catch(() => {});
  }, [account]);

  // Tapşırıqların irəliləyişi: cavab bazaya yazılsın deyə bir az gözləyib oxunur
  useEffect(() => {
    if (!account) return;
    const timer = setTimeout(() => {
      fetch("/api/assignments")
        .then((res) => res.json())
        .then(setAssignments)
        .catch(() => {});
    }, 1000);
    return () => clearTimeout(timer);
  }, [account, sessionScore]);

  const allWords = useMemo(
    () => (account && teacherWords.length ? [...baseWords, ...teacherWords] : baseWords),
    [account, teacherWords]
  );

  // Hesab varsa onun adı, yoxdursa qonaq adı
  const displayName = account?.name ?? nickname;
  const showAuth = isAuthOpen || !displayName;

  // Dəstələr və hər birində öyrənilən söz sayı
  const decks = useMemo(() => {
    const learned = new Set(learnedIds);
    const names = Array.from(new Set(allWords.map((w) => w.deck)));
    return names.map((name) => {
      const words = allWords.filter((w) => w.deck === name);
      const [, category = name, range = name] = name.startsWith("★ ")
        ? [name, "Müəllim", name.slice(2)]
        : (name.match(/^(.*) (\d+-\d+)$/) ?? []);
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

  const deckWords = useMemo(() => {
    // «Bütün sözlər» əsas sözlərdir; müəllim dəstəsi ayrıca seçilir
    if (selectedDeck === "All") return baseWords;
    if (selectedDeck === MISTAKES_DECK) {
      return allWords.filter((w) => mistakeQueue.includes(w.id));
    }
    return allWords.filter((w) => w.deck === selectedDeck);
  }, [allWords, selectedDeck, mistakeQueue]);

  // «Cümlə» bölməsində yalnız cümləsi olan sözlər
  const filteredWords = useMemo(
    () => (format === "cloze" ? deckWords.filter((w) => sentenceFor(w)) : deckWords),
    [deckWords, format]
  );

  const currentWord =
    filteredWords[currentIndex] || filteredWords[0] || undefined;

  const cardKey = `${cardNo}-${currentWord?.id}`;

  // Sual tipi və variantlar kart dəyişənə qədər sabit qalır.
  // Server tərəfdə ön-render zamanı qurulmur (Math.random)
  const question = useMemo(() => {
    if (!isAuthReady || !currentWord) return null;
    const kind = pickKind(currentWord, lastKind, format);
    return { kind, options: buildOptions(currentWord, currentWord.id < TEACHER_WORD_ID ? baseWords : allWords, kind) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWord?.id, cardNo, isAuthReady]);
  const kind: Kind = question?.kind ?? "en2az";
  const options = question?.options ?? [];

  // Seçilən və ya yazılan, hələ göndərilməmiş cavab
  const [draft, setDraft] = useState<{ key: string; value: string }>({ key: "", value: "" });
  const answer = draft.key === cardKey ? draft.value : "";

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
    setTeacherWords([]);
    setAssignments([]);
    setSelectedDeck("All");
    setIsStarted(false);
  };

  const sendAttempt = async (wordId: number, option: string, asked: Kind) => {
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
          kind: asked,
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
    setCardNo((n) => n + 1);
    setIsStarted(true);
  };

  const handleModeChange = (next: Mode) => {
    if (next === mode) return;
    setIsStarted(false);
    setMode(next);
    localStorage.setItem(MODE_KEY, next);
  };

  const handleFormatChange = (next: Format) => {
    if (next === format) return;
    setFormat(next);
    localStorage.setItem(FORMAT_KEY, next);
    setIsStarted(false);
    setCardNo((n) => n + 1);
    setCurrentIndex(0);
    setResult(null);
  };

  const handleDeckChange = (newDeck: string) => {
    setSelectedDeck(newDeck);
    setIsStarted(false);
    setCardNo((n) => n + 1);
    if (newDeck === MISTAKES_DECK) setMistakeQueue(mistakeIds);
    setCurrentIndex(0);
    setResult(null);
  };

  const handleSpeak = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  };

  // Növbəti karta keçid. Siyahıdan çıxmış söz «Səhv etdiklərim» növbəsindən silinir
  const advance = (removeCurrent: boolean) => {
    if (filteredWords.length === 0) return;
    setCardNo((n) => n + 1);
    setLastKind(kind);
    if (removeCurrent && currentWord) {
      setMistakeQueue((prev) => prev.filter((id) => id !== currentWord.id));
      setCurrentIndex((prev) => (prev < filteredWords.length - 1 ? prev : 0));
      return;
    }
    setCurrentIndex((prev) => (prev + 1) % filteredWords.length);
  };

  const submit = (value: string) => {
    if (!currentWord) return;
    const correct = isCorrect(kind, currentWord, value, allWords);
    const streaks = { ...mistakeStreaks };
    let note = "";

    if (correct) {
      setSessionScore((prev) => prev + 1);
      if (!learnedIds.includes(currentWord.id)) {
        const updated = [...learnedIds, currentWord.id];
        setLearnedIds(updated);
        localStorage.setItem(LEARNED_KEY, JSON.stringify(updated));
      }
      if (currentWord.id in streaks) {
        const nextStreak = (streaks[currentWord.id] || 0) + 1;
        if (nextStreak >= CLEAR_STREAK_TARGET) {
          delete streaks[currentWord.id];
          note = "Səhv etdiklərim siyahısından çıxarıldı!";
        } else {
          streaks[currentWord.id] = nextStreak;
          note = `Siyahıdan çıxmaq üçün ardıcıl ${CLEAR_STREAK_TARGET - nextStreak} dəfə də doğru cavab verin`;
        }
      }
    } else {
      streaks[currentWord.id] = 0;
      note = "«Səhv etdiklərim» siyahısına əlavə edildi";
    }
    saveMistakeStreaks(streaks);
    setResult({ correct, timedOut: value === TIMED_OUT, answer: value, en: currentWord.en, az: currentWord.az, note });
    setAnswerNo((n) => n + 1);
    sendAttempt(currentWord.id, value, kind);
    advance(selectedDeck === MISTAKES_DECK && !(currentWord.id in streaks));
  };

  const skip = () => {
    if (account && currentWord) {
      fetch("/api/skip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ word_id: currentWord.id, word_en: currentWord.en }),
      }).catch(() => {});
    }
    setResult(null);
    advance(false);
  };

  const confirmAnswer = () => {
    if (answer.trim()) submit(answer);
  };

  // Sürətli rejimdə variant kliki dərhal cavab sayılır
  const chooseOption = (option: string) => {
    if (mode === "fast") submit(option);
    else setDraft({ key: cardKey, value: option });
  };

  // Klaviatura: 1–4 seçim, Enter cavabı göndərir, S tələffüz (yalnız ingiliscə söz görünəndə)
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
        chooseOption(option);
      } else if (e.key.toLowerCase() === "s" && kind === "en2az") {
        handleSpeak(currentWord.en);
      } else if (
        e.key === "Enter" &&
        answer &&
        (!target.closest("button") || target.closest('[data-state="picked"]'))
      ) {
        e.preventDefault();
        confirmAnswer();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const primaryButton =
    "qbig w-full rounded-2xl bg-neutral-100 py-2 text-sm font-medium text-neutral-950 transition hover:bg-white cursor-pointer";

  const openAuth = () => {
    setIsAuthOpen(true);
    setIsStarted(false);
  };

  const nameButton = (
    <button
      type="button"
      onClick={openAuth}
      disabled={account !== null}
      title={account ? undefined : "Qeydiyyat / giriş"}
      className="truncate py-0.5 text-sm text-neutral-400 hover:text-white cursor-pointer"
    >
      {displayName}
    </button>
  );

  const accountLinks = account ? (
    <>
      <Link href="/me" className="hover:text-white">Nəticələrim</Link>
      {(account.isTeacher || account.isAdmin) && <Link href="/teacher" className="hover:text-white">Müəllim paneli</Link>}
      {account.isAdmin && <Link href="/admin" className="hover:text-white">Admin panel</Link>}
      <button type="button" onClick={handleLogout} className="hover:text-white cursor-pointer">
        Çıxış
      </button>
    </>
  ) : (
    <button type="button" onClick={openAuth} className="hover:text-white cursor-pointer">
      Qeydiyyat / Daxil ol
    </button>
  );

  // Sadə görünüşdə başlamazdan əvvəl seçimlər bir kartda göstərilir
  const setup = !GAME && isWaiting && Boolean(currentWord);
  const learnedCount = learnedIds.filter((id) => id < TEACHER_WORD_ID).length;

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

  const progress = currentWord
    ? ((currentIndex + 1) / filteredWords.length) * 100
    : 0;

  return (
    <main className={`qgame min-h-dvh bg-neutral-950 text-neutral-100 ${GAME ? "flex justify-center px-4 py-2 sm:items-center" : ""}`}>
      {!GAME && (
        <nav className="topbar">
          <div className="auth-brand">Extere<i>um</i></div>
          <div className="topbar-links">
            <Leaderboard onOpenChange={setIsPickerOpen} />
            {account && <span className="wide-only topbar-name">{displayName}</span>}
            <span className="wide-only">{accountLinks}</span>
          </div>
        </nav>
      )}
      <div className={`flex w-full flex-col gap-2.5 ${GAME ? "max-w-md" : `mx-auto px-4 py-4 ${setup ? "max-w-xl" : "max-w-md"}`}`}>
        {GAME && (
          <>
            <h1 className="qtitle">VOCAB <span>QUEST</span></h1>
            <Arena mood={!result ? "idle" : result.correct ? "happy" : "sad"} turn={answerNo} name={displayName} />
          </>
        )}

        <div className={setup ? "setup-card" : "contents"}>
        {/* Üst panel: dəstə seçimi və istifadəçi adı */}
        <header className="qhud space-y-1.5">
          {setup && <p className="setup-label">Söz dəstəsi · {filteredWords.length} söz</p>}
          <div className="deck-field flex items-center justify-between gap-3">
            <DeckPicker
              decks={decks}
              selected={selectedDeck}
              allValue="All"
              mistakesValue={MISTAKES_DECK}
              mistakeCount={mistakeIds.length}
              onSelect={handleDeckChange}
              onOpenChange={setIsPickerOpen}
            />
            {GAME && (
              <>
                <Leaderboard onOpenChange={setIsPickerOpen} />
                {nameButton}
              </>
            )}
          </div>
          <div className="progress h-1 overflow-hidden rounded-full bg-neutral-900">
            <div
              className="h-full rounded-full bg-neutral-500 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          {setup && <p className="setup-label">Rejim</p>}
          <div className="seg flex gap-1 rounded-full bg-neutral-900 p-1 text-sm">
            {([
              ["normal", "Adi"],
              ["fast", "⚡ Sürətli"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => handleModeChange(value)}
                className={`flex-1 rounded-full py-0.5 transition cursor-pointer ${
                  mode === value
                    ? "bg-neutral-100 text-neutral-950"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {setup && <p className="setup-label">Sual formatı</p>}
          <div role="group" aria-label="Sual formatı" className="seg grid grid-cols-4 gap-1 text-sm">
            {FORMATS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={format === value}
                onClick={() => handleFormatChange(value)}
                className={`rounded-full py-0.5 transition cursor-pointer ${
                  format === value ? "bg-neutral-100 text-neutral-950" : "text-neutral-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </header>

        {/* Əvvəlki sualın nəticəsi */}
        <div aria-live="polite">
          {result && (
            <div className={`qresult rounded-2xl border px-4 py-3 text-sm ${result.correct ? "border-emerald-600 text-emerald-300" : "border-rose-600 text-rose-300"}`}>
              <p>
                Əvvəlki sual: {result.correct ? "Doğru ✓" : result.timedOut ? "Vaxt bitdi ✗" : `Səhv ✗ (cavabınız: ${result.answer})`}
              </p>
              <p className="text-neutral-200">
                <span lang="en">{result.en}</span> — {result.az}{" "}
                <button type="button" aria-label="Dinlə" onClick={() => handleSpeak(result.en)} className="cursor-pointer">♪</button>
              </p>
              {result.note && <p className="text-xs text-neutral-400">{result.note}</p>}
            </div>
          )}
        </div>

        {!currentWord ? (
          <div className="space-y-6 py-16 text-center">
            <p className="text-neutral-300">
              {format === "cloze" && deckWords.length > 0
                ? "Bu dəstədə hələ cümlə yoxdur. «Adjectives 1-50» dəstəsini və ya başqa formatı seçin."
                : selectedDeck === MISTAKES_DECK
                ? "Səhv etdiyiniz söz qalmayıb 🎉"
                : "Söz bazası tapılmadı."}
            </p>
            {selectedDeck === MISTAKES_DECK && deckWords.length === 0 && (
              <button
                type="button"
                onClick={() => handleDeckChange("All")}
                className={primaryButton}
              >
                Bütün sözlərə qayıt
              </button>
            )}
          </div>
        ) : isWaiting && setup ? (
          <div className="space-y-2 pt-2 text-center">
            <button type="button" onClick={handleStart} className={primaryButton}>
              Başla
            </button>
            <p className="text-xs text-neutral-500">
              Vaxt məhduddur: seçim 7, cümlə 12, yazı 15 saniyə.
            </p>
          </div>
        ) : isWaiting ? (
          <div className="space-y-6 py-12 text-center">
            <div className="space-y-2">
              <p className="text-lg font-semibold">Hazırsınız?</p>
              <p className="text-sm text-neutral-400">
                Əvvəlcə yuxarıdan dəstəni seçin. Vaxt məhduddur: seçim 7, cümlə 12, yazı 15 saniyə.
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
            {/* Sual */}
            <div key={`q-${cardKey}`} className="qcard py-2.5 px-3 text-center">
              <div className="text-xs text-neutral-500">
                {currentIndex + 1} / {filteredWords.length}
                {currentWord.id in mistakeStreaks
                  ? ` · təkrar ${mistakeStreaks[currentWord.id]}/${CLEAR_STREAK_TARGET}`
                  : ""}
              </div>
              <div className="text-sm text-neutral-400">{KIND_LABEL[kind]}</div>
              {kind === "cloze" ? (
                <p lang="en" className="qsentence mt-1.5 break-words">
                  {sentenceFor(currentWord)?.replace("___", answer ? `[ ${answer} ]` : "______")}
                </p>
              ) : (
                <div lang={kind === "en2az" ? "en" : "az"} className="mt-1 break-words text-4xl font-semibold tracking-tight">
                  {kind === "en2az" ? currentWord.en : currentWord.az}
                </div>
              )}
              {kind === "en2az" && (
                <button
                  type="button"
                  onClick={() => handleSpeak(currentWord.en)}
                  className="qlisten mt-1.5 px-4 py-0.5 text-sm cursor-pointer"
                >
                  ♪ Dinlə
                </button>
              )}
            </div>

            {/* Sürətli rejim: cavab vaxtı */}
            {mode === "fast" && !isPickerOpen && (
              <Countdown key={`t-${cardKey}`} ms={KIND_TIME_MS[kind]} onDone={() => submit(TIMED_OUT)} showBar />
            )}

            {kind === "write" ? (
              <form
                key={`f-${cardKey}`}
                onSubmit={(e) => {
                  e.preventDefault();
                  confirmAnswer();
                }}
              >
                <input
                  autoFocus
                  value={answer}
                  onChange={(e) => setDraft({ key: cardKey, value: e.target.value })}
                  maxLength={100}
                  lang="en"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-label="İngiliscə cavab"
                  placeholder="İngiliscə sözü yazın"
                  className="w-full rounded-2xl border border-neutral-700 bg-neutral-900 px-4 py-3.5 text-center text-lg"
                />
              </form>
            ) : (
              <div className="ans space-y-2.5">
                {options.map((option, i) => {
                  const isPending = answer === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      data-state={isPending ? "picked" : undefined}
                      aria-pressed={mode === "normal" ? isPending : undefined}
                      onClick={() => chooseOption(option)}
                      className="flex w-full items-center gap-3 rounded-2xl px-4 py-2 text-left text-base transition cursor-pointer"
                    >
                      <span aria-hidden className="w-4 shrink-0 text-center text-xs opacity-60">
                        {i + 1}
                      </span>
                      {option}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="space-y-1">
              {(mode === "normal" || kind === "write") && (
                <button
                  type="button"
                  onClick={confirmAnswer}
                  disabled={!answer.trim()}
                  className={`${primaryButton} disabled:cursor-default disabled:opacity-40`}
                >
                  Cavabla →
                </button>
              )}
              <button
                type="button"
                onClick={skip}
                className="w-full py-1 text-sm text-neutral-500 hover:text-neutral-200 cursor-pointer"
              >
                Keç →
              </button>
            </div>
          </>
        )}

        </div>

        {account && assignments.length > 0 && (
          <section aria-label="Tapşırıqlarım" className="space-y-1.5 rounded-2xl border border-neutral-800 p-3 text-sm">
            <h2 className="font-semibold">Tapşırıqlarım</h2>
            {assignments.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate">
                  {a.deck} <span className="text-xs text-neutral-500">{a.due.slice(8, 10)}.{a.due.slice(5, 7)}-dək · {a.done}/{a.total}</span>
                </span>
                {a.total > 0 && a.done >= a.total ? (
                  <span className="shrink-0 text-emerald-300">✓ bitib</span>
                ) : (
                  <button type="button" onClick={() => handleDeckChange(a.deck)} className="shrink-0 underline cursor-pointer">
                    Məşq et
                  </button>
                )}
              </div>
            ))}
          </section>
        )}

        {setup && (
          <div className="stats">
            <div><b>{learnedCount}</b><span>Öyrənilən söz</span></div>
            <div><b>{baseWords.length}</b><span>Cəmi söz</span></div>
            <div><b>{sessionScore}</b><span>Bu sessiyada doğru</span></div>
          </div>
        )}

        <footer className="text-center text-xs text-neutral-500">
          {!setup && `Öyrənilib ${learnedCount}/${baseWords.length} · Sessiyada doğru ${sessionScore}`}
          <span className={`mt-2 flex flex-wrap justify-center gap-4 text-neutral-400 ${GAME ? "" : "phone-only"}`}>
            {accountLinks}
          </span>
        </footer>
      </div>
    </main>
  );
}
