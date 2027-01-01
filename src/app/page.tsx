"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import wordsData from "@/app/data/words.json";
import { relevel } from "@/lib/levels";
import DeckPicker, { categoryLabel } from "@/app/DeckPicker";
import Home from "@/app/Home";
import Countdown from "@/app/Countdown";
import Leaderboard from "@/app/Leaderboard";
import AuthScreen, { type Account } from "@/app/AuthScreen";
import FeedbackButton from "@/components/feedback/FeedbackButton";
import RatingCard from "@/components/feedback/RatingCard";
import { canAsk } from "@/lib/feedback";
import RoundSummary from "@/app/RoundSummary";
import BottomNav from "@/components/BottomNav";
import ThemeToggle from "@/components/ThemeToggle";
import { bumpDays, DAYS_KEY, readDays, type Days } from "@/lib/days";
import { addAnswer, DAILY_GOAL, DAILY_KEY, emptyDay, readDaily, roundCount, roundDone, type Daily } from "@/lib/daily";
import Link from "next/link";
import Arena from "@/app/Arena";
import SettingsPanel from "@/app/SettingsPanel";
import { GAME } from "@/app/game";
import { speak } from "@/lib/practice";
import { AUTOSPEAK_KEY, LOGOUT_KEY } from "@/lib/settings";
import { CLEAR_STREAK_TARGET, cleanMistakes, countDay, directionOf, updateMistakes, visibleStreak, type Learned, type MistakeStreaks, type Streak } from "@/app/quiz/logic";
import { EMPTY_PROGRESS, useProgressSync, type Progress } from "@/app/progress";
import { dayString, LEITNER_KEY, parseDeck, type Deck } from "@/lib/spaced";
import { buildOptions, isCorrect, pickKind, sentenceFor, DIRECTIONS, FORMATS, KIND_LABEL, KIND_TIME_MS, TEACHER_WORD_ID, type Direction, type Format, type Kind } from "@/app/questions";

type WordItem = {
  id: number;
  deck: string;
  en: string;
  az: string;
  options: string[];
};

// Cavabın nəticəsi növbəti sual açılandan sonra göstərilir
type Result = { correct: boolean; timedOut: boolean; answer: string; en: string; az: string; note: string };

const PLAYER_ID_KEY = "vocab_player_id";
const LEARNED_KEY = "vocab_learned_ids";
const MISTAKES_KEY = "vocab_mistake_streaks";
const MISTAKES_DECK = "__MISTAKES__";
const MODE_KEY = "vocab_mode";
const FORMAT_KEY = "vocab_format";
const DIRECTION_KEY = "vocab_direction";
const DECK_KEY = "vocab_deck";
const POSITIONS_KEY = "vocab_positions"; // dəstə -> qaldığı sözün sırası
const LEARNED_DIR_KEY = "vocab_learned_by_direction";
const STREAK_KEY = "vocab_streak"; // ardıcıl məşq günləri
const TIMED_OUT = ""; // selectedOption: vaxt bitdi, heç nə seçilmədi

type Mode = import("@/app/SettingsPanel").Mode;

const baseWords = wordsData as WordItem[];
const REVEAL_MS = 700;


export default function HomePage() {
  const [teacherWords, setTeacherWords] = useState<WordItem[]>([]);

  const [playerId, setPlayerId] = useState<string>("");
  const [account, setAccount] = useState<Account | null>(null);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);
  const shownAtRef = useRef<number>(0); // cavab müddətini ölçmək üçün
  // Seçilən cavab qısa müddət doğru/səhv rəngində göstərilir, sonra növbəti suala keçilir
  const [flash, setFlash] = useState<{ card: string; value: string; correct: boolean } | null>(null);
  const revealRef = useRef<number | undefined>(undefined);
  const pendingRef = useRef<(() => void) | undefined>(undefined);

  const [selectedDeck, setSelectedDeck] = useState<string>("All");
  const [positions, setPositions] = useState<Record<string, number>>({});
  const [streak, setStreak] = useState<Streak>({ day: "", count: 0 });
  const [reviewDeck, setReviewDeck] = useState<Deck>({});
  const [result, setResult] = useState<Result | null>(null);
  const [answerNo, setAnswerNo] = useState<number>(0);
  const [lastKind, setLastKind] = useState<Kind | null>(null);
  const [format, setFormat] = useState<Format>("translate");
  const [direction, setDirection] = useState<Direction>("mixed");
  const [learnedIds, setLearnedIds] = useState<number[]>([]);
  const [learnedBy, setLearnedBy] = useState<Learned>({ enaz: [], azen: [] });
  const [mistakeStreaks, setMistakeStreaks] = useState<MistakeStreaks>({});
  // «Səhv etdiklərim» dəstəsi: cavab zamanı siyahı sürüşməsin deyə ayrıca saxlanılır
  const [mistakeQueue, setMistakeQueue] = useState<number[]>([]);
  const [sessionScore, setSessionScore] = useState<number>(0);
  const [answered, setAnswered] = useState<number>(0); // bu məşqdə cavablanan sual sayı
  const [askRating, setAskRating] = useState<boolean>(false); // «Məşq necə keçdi?» kartı
  const [days, setDays] = useState<Days>({});
  const [daily, setDaily] = useState<Daily>(() => emptyDay(""));
  const [summary, setSummary] = useState<boolean>(false); // dövrə bitdi
  const [run, setRun] = useState<Daily>(() => emptyDay("")); // müəllim dəstəsində bu dövrənin cavabları

  const [mode, setMode] = useState<Mode>("normal");
  const [isStarted, setIsStarted] = useState<boolean>(false); // test «Başla» ilə açılır
  const [isPickerOpen, setIsPickerOpen] = useState<boolean>(false);
  const [cardNo, setCardNo] = useState<number>(0); // hər yeni kartda taymer sıfırlanır

  // Təkrar girişdə istifadəçini və yadda saxlanılan proqresi bərpa et
  useEffect(() => {
    // Brauzerin yaddaşı yalnız mount-dan sonra oxunur (SSR ilə uyğunluq üçün)
    queueMicrotask(() => {
    let existingId = localStorage.getItem(PLAYER_ID_KEY);
    if (!existingId) {
      existingId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `player-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(PLAYER_ID_KEY, existingId);
    }
    setPlayerId(existingId);

    if (localStorage.getItem(MODE_KEY) === "fast") setMode("fast");
    const savedFormat = FORMATS.find(([f]) => f === localStorage.getItem(FORMAT_KEY));
    if (savedFormat) setFormat(savedFormat[0]);
    const savedDirection = DIRECTIONS.find(([d]) => d === localStorage.getItem(DIRECTION_KEY));
    if (savedDirection) setDirection(savedDirection[0]);

    setSelectedDeck(localStorage.getItem(DECK_KEY) || "All");
    try {
      setDaily(readDaily(localStorage.getItem(DAILY_KEY), dayString()));
      setDays(readDays());
      setReviewDeck(parseDeck(localStorage.getItem(LEITNER_KEY)));
      setPositions(JSON.parse(localStorage.getItem(POSITIONS_KEY) || "{}") ?? {});
      const savedStreak = JSON.parse(localStorage.getItem(STREAK_KEY) || "null");
      if (savedStreak) setStreak(savedStreak);
      const savedBy = JSON.parse(localStorage.getItem(LEARNED_DIR_KEY) || "null");
      if (savedBy) setLearnedBy({ enaz: savedBy.enaz ?? [], azen: savedBy.azen ?? [] });
    } catch {
      // LocalStorage parse xətasını ötür
    }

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
      setMistakeStreaks(cleanMistakes(JSON.parse(localStorage.getItem(MISTAKES_KEY) || "null")));
    } catch {
      // LocalStorage parse xətasını ötür
    }
    });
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

  const allWords = useMemo(
    () => (account && teacherWords.length ? relevel([...baseWords, ...teacherWords]) : baseWords),
    [account, teacherWords]
  );

  // Sayt yalnız hesabla işləyir
  const displayName = account?.name ?? "";
  const showAuth = !account;

  // Dəstələr və hər birində öyrənilən söz sayı
  const decks = useMemo(() => {
    const learned = new Set(learnedIds);
    const enaz = new Set(learnedBy.enaz);
    const azen = new Set(learnedBy.azen);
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
        enaz: words.filter((w) => enaz.has(w.id)).length,
        azen: words.filter((w) => azen.has(w.id)).length,
      };
    });
  }, [allWords, learnedIds, learnedBy]);

  const mistakeIds = useMemo(
    () => Object.keys(mistakeStreaks).map(Number),
    [mistakeStreaks]
  );

  // Yadda qalan dəstə artıq yoxdursa (və ya hələ yüklənməyib), bütün sözlər göstərilir
  const activeDeck =
    selectedDeck === "All" || selectedDeck === MISTAKES_DECK || decks.some((d) => d.name === selectedDeck)
      ? selectedDeck
      : "All";

  const deckWords = useMemo(() => {
    // «Bütün sözlər» əsas sözlərdir; müəllim dəstəsi ayrıca seçilir
    if (activeDeck === "All") return allWords.filter((w) => w.id < TEACHER_WORD_ID);
    if (activeDeck === MISTAKES_DECK) {
      return allWords.filter((w) => mistakeQueue.includes(w.id));
    }
    return allWords.filter((w) => w.deck === activeDeck);
  }, [allWords, activeDeck, mistakeQueue]);

  // «Cümlə» bölməsində yalnız cümləsi olan sözlər
  const filteredWords = useMemo(
    () => (format === "cloze" ? deckWords.filter((w) => sentenceFor(w)) : deckWords),
    [deckWords, format]
  );

  // Hər istiqamətdə qaldığı yer ayrıdır
  const savedIndex = positions[`${activeDeck}|${direction}`] ?? positions[activeDeck] ?? 0;
  const currentIndex = savedIndex < filteredWords.length ? savedIndex : 0;
  const currentWord = filteredWords[currentIndex];

  // Müəllim dəstəsində gündəlik hədəf yox, dəstənin öz söz sayı göstərilir
  const ownDeck = activeDeck.startsWith("★ ");

  const savePosition = (deck: string, index: number) => {
    const next = { ...positions, [`${deck}|${direction}`]: index };
    setPositions(next);
    localStorage.setItem(POSITIONS_KEY, JSON.stringify(next));
  };

  const cardKey = `${cardNo}-${currentWord?.id}`;

  // Sual tipi və variantlar kart dəyişənə qədər sabit qalır.
  // Server tərəfdə ön-render zamanı qurulmur (Math.random)
  const question = useMemo(() => {
    if (!isAuthReady || !currentWord) return null;
    const kind = pickKind(currentWord, lastKind, format, direction);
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

  const applyProgress = (next: Progress) => {
    setLearnedIds(next.learned);
    setLearnedBy(next.by);
    saveMistakeStreaks(next.mistakes);
    setPositions(next.positions);
    setStreak(next.streak);
    setReviewDeck(next.review);
    setDays(next.days);
    localStorage.setItem(DAYS_KEY, JSON.stringify(next.days));
    localStorage.setItem(LEITNER_KEY, JSON.stringify(next.review));
    localStorage.setItem(LEARNED_KEY, JSON.stringify(next.learned));
    localStorage.setItem(LEARNED_DIR_KEY, JSON.stringify(next.by));
    localStorage.setItem(POSITIONS_KEY, JSON.stringify(next.positions));
    localStorage.setItem(STREAK_KEY, JSON.stringify(next.streak));
  };

  const { leave: leaveProgress, ready: progressReady } = useProgressSync({
    signedIn: account !== null,
    paused: isStarted,
    progress: { learned: learnedIds, by: learnedBy, mistakes: mistakeStreaks, positions, streak, review: reviewDeck, days },
    apply: applyProgress,
  });

  const handleSignedIn = (next: Account, claimed: number) => {
    setAccount(next);
    // Qonaq nəticələri hesaba bağlandısa, bu brauzerə yeni qonaq ID-si verilir
    if (claimed > 0) {
      const fresh = crypto.randomUUID?.() ?? `player-${Date.now()}`;
      localStorage.setItem(PLAYER_ID_KEY, fresh);
      setPlayerId(fresh);
    }
  };

  const handleLogout = async (all = false) => {
    const saved = await leaveProgress();
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout", all }),
    }).catch(() => null);
    if (!res?.ok) return;
    if (saved) applyProgress(EMPTY_PROGRESS);
    localStorage.removeItem(DAILY_KEY);
    setDaily(emptyDay(""));
    setAccount(null);
    setTeacherWords([]);
    setSelectedDeck("All");
    setIsStarted(false);
  };

  // Tənzimləmələr səhifəsindən gələn çıxış istəyi
  useEffect(() => {
    if (!account || !progressReady) return;
    const wanted = sessionStorage.getItem(LOGOUT_KEY);
    if (!wanted) return;
    sessionStorage.removeItem(LOGOUT_KEY);
    window.setTimeout(() => handleLogout(wanted === "all"));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnız bu dəyişikliklərdə işləməlidir
  }, [account, progressReady]);

  // Ayar açıqdırsa, yeni ingiliscə söz özü səslənir
  useEffect(() => {
    if (!isStarted || !currentWord || (kind !== "en2az" && kind !== "writeaz")) return;
    if (localStorage.getItem(AUTOSPEAK_KEY) === "1") speak(currentWord.en);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnız bu dəyişikliklərdə işləməlidir
  }, [isStarted, cardKey]);

  // Ön-render zamanı tarix oxunmur. Başqa məşqlərdə və cihazlarda verilən cavablar da sayılır
  const todayKey = daily.day || Object.keys(days).length ? dayString() : "";
  const todayTotal = Math.max(daily.day === todayKey ? daily.total : 0, days[todayKey] ?? 0);

  const countToday = () => {
    const next = countDay(streak);
    if (next === streak) return;
    setStreak(next);
    localStorage.setItem(STREAK_KEY, JSON.stringify(next));
  };

  const sendAttempt = async (wordId: number, option: string, asked: Kind, answerMs: number) => {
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
          answer_ms: answerMs,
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

  // «Başla» basılana qədər əsas səhifə açıqdır (oyun rejimində yalnız sürətli rejim gözləyir)
  const isWaiting = !isStarted && (!GAME || mode === "fast");

  const handleStart = () => {
    window.scrollTo(0, 0); // telefonda test yuxarıdan açılsın
    if (activeDeck === MISTAKES_DECK) setMistakeQueue(mistakeIds);
    setCardNo((n) => n + 1);
    setAnswered(0);
    setAskRating(false);
    setSummary(false);
    setRun(emptyDay(""));
    setResult(null);
    setIsStarted(true);
  };

  // Sual yalnız məşqdən «✕ Çıx» ilə çıxanda verilir
  const handleExit = () => {
    // Rəng görünərkən çıxılsa, verilmiş cavab itməsin
    const waiting = pendingRef.current ? 1 : 0;
    pendingRef.current?.();
    setIsStarted(false);
    setSummary(false);
    setResult(null);
    setAskRating(canAsk(answered + waiting));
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
    setResult(null);
  };

  const handleDirectionChange = (next: Direction) => {
    if (next === direction) return;
    setDirection(next);
    localStorage.setItem(DIRECTION_KEY, next);
    setIsStarted(false);
    setCardNo((n) => n + 1);
    setResult(null);
  };

  const handleDeckChange = (newDeck: string) => {
    setSelectedDeck(newDeck);
    setIsStarted(false);
    setCardNo((n) => n + 1);
    if (newDeck === MISTAKES_DECK) {
      setMistakeQueue(mistakeIds);
      savePosition(MISTAKES_DECK, 0);
    } else {
      localStorage.setItem(DECK_KEY, newDeck);
    }
    setResult(null);
  };

  const handleSpeak = (text: string) => {
    speak(text);
  };

  // Növbəti karta keçid. Siyahıdan çıxmış söz «Səhv etdiklərim» növbəsindən silinir
  const advance = (removeCurrent: boolean) => {
    if (filteredWords.length === 0) return;
    setCardNo((n) => n + 1);
    setLastKind(kind);
    if (removeCurrent && currentWord) {
      setMistakeQueue((prev) => prev.filter((id) => id !== currentWord.id));
      savePosition(activeDeck, currentIndex < filteredWords.length - 1 ? currentIndex : 0);
      return;
    }
    savePosition(activeDeck, (currentIndex + 1) % filteredWords.length);
  };

  const submit = (value: string, answeredAt = Date.now()) => {
    if (!currentWord) return;
    const correct = isCorrect(kind, currentWord, value, allWords);
    if (correct) {
      setSessionScore((prev) => prev + 1);
      if (!learnedIds.includes(currentWord.id)) {
        const updated = [...learnedIds, currentWord.id];
        setLearnedIds(updated);
        localStorage.setItem(LEARNED_KEY, JSON.stringify(updated));
      }
      const side = directionOf(kind);
      if (!learnedBy[side].includes(currentWord.id)) {
        const updated = { ...learnedBy, [side]: [...learnedBy[side], currentWord.id] };
        setLearnedBy(updated);
        localStorage.setItem(LEARNED_DIR_KEY, JSON.stringify(updated));
      }
    }
    const { streaks, note } = updateMistakes(mistakeStreaks, currentWord.id, correct);
    saveMistakeStreaks(streaks);
    countToday();
    const date = dayString();
    const before = daily.day === date ? daily : emptyDay(date);
    const today = addAnswer({ ...before, total: todayTotal }, date, currentWord.id, correct);
    setDaily(today);
    const nextDays = bumpDays(days, date);
    setDays(nextDays);
    try {
      localStorage.setItem(DAILY_KEY, JSON.stringify(today));
      localStorage.setItem(DAYS_KEY, JSON.stringify(nextDays));
    } catch {
      // Storage kvotası xətasını ötür
    }
    if (ownDeck) {
      const nextRun = addAnswer(run, "", currentWord.id, correct);
      setRun(nextRun);
      if (nextRun.total >= filteredWords.length) setSummary(true);
    } else if (roundDone(today)) setSummary(true);
    if (value !== TIMED_OUT) setAnswered((n) => n + 1);
    setResult({ correct, timedOut: value === TIMED_OUT, answer: value, en: currentWord.en, az: currentWord.az, note });
    setAnswerNo((n) => n + 1);
    sendAttempt(currentWord.id, value, kind, answeredAt - shownAtRef.current);
    advance(activeDeck === MISTAKES_DECK && !(currentWord.id in streaks));
  };

  const skip = () => {
    setResult(null);
    advance(false);
  };

  const shown = flash?.card === cardKey && isStarted ? flash : null;

  const reveal = (value: string) => {
    if (!currentWord || revealRef.current !== undefined) return;
    if (GAME) return submit(value);
    const answeredAt = Date.now();
    setFlash({ card: cardKey, value, correct: isCorrect(kind, currentWord, value, allWords) });
    pendingRef.current = () => {
      window.clearTimeout(revealRef.current);
      revealRef.current = pendingRef.current = undefined;
      submit(value, answeredAt);
    };
    revealRef.current = window.setTimeout(() => pendingRef.current?.(), REVEAL_MS);
  };

  // Kart dəyişəndə və ya hesabdan çıxanda gözləyən cavab ləğv olunur
  useEffect(() => () => {
    window.clearTimeout(revealRef.current);
    revealRef.current = pendingRef.current = undefined;
  }, [cardKey, isStarted, showAuth]);

  const confirmAnswer = () => {
    if (answer.trim()) reveal(answer);
  };

  // Variant kliki dərhal cavab sayılır (oyun rejimində yalnız sürətli rejimdə)
  const chooseOption = (option: string) => {
    if (!GAME || mode === "fast") reveal(option);
    else setDraft({ key: cardKey, value: option });
  };

  // Klaviatura: 1–4 seçim, Enter cavabı göndərir, S tələffüz (yalnız ingiliscə söz görünəndə)
  useEffect(() => {
    if (showAuth) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !currentWord) return;
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, dialog") || summary) return;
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

  const nameButton = <span className="truncate py-0.5 text-sm text-neutral-400">{displayName}</span>;

  const accountLinks = account && (
    <>
      <Link href="/me" className="navbtn">📊 Nəticələrim</Link>
      <Link href="/tests" className="navbtn">📝 Testlərim</Link>
      {(account.isTeacher || account.isAdmin) && <Link href="/teacher" className="navbtn">🎓 Müəllim paneli</Link>}
      {account.isAdmin && <Link href="/admin" className="navbtn">🛡️ Admin panel</Link>}
      <Link href="/settings" className="navbtn">⚙️ Tənzimləmələr</Link>
    </>
  );

  const settings = (
    <SettingsPanel mode={mode} format={format} direction={direction}
      onMode={handleModeChange} onFormat={handleFormatChange} onDirection={handleDirectionChange} />
  );

  const learnedCount = learnedIds.filter((id) => id < TEACHER_WORD_ID).length;
  if (!isAuthReady) {
    return <main className="quest min-h-dvh" />;
  }

  if (showAuth) {
    return (
      <AuthScreen
        guestId={playerId}
        onSignedIn={handleSignedIn}
      />
    );
  }

  const topBar = (
    <nav className="topbar">
      <div className="auth-brand">Extere<i>um</i></div>
      <div className="topbar-links">
        <Leaderboard onOpenChange={setIsPickerOpen} />
        <ThemeToggle />
        {account && <Link href="/settings" className="wide-only topbar-name">{displayName}</Link>}
        <span className="wide-only">{accountLinks}</span>
      </div>
    </nav>
  );

  if (!GAME && !isStarted) {
    const current = decks.find((d) => d.name === activeDeck);
    return (
      <main className="qgame min-h-dvh bg-neutral-950 text-neutral-100">
        {topBar}
        {askRating && <RatingCard onClose={() => setAskRating(false)} />}
        <Home
          decks={decks}
          words={allWords}
          review={reviewDeck}
          learnedIds={learnedIds}
          selected={activeDeck}
          allValue="All"
          mistakesValue={MISTAKES_DECK}
          mistakeCount={mistakeIds.length}
          teacher={account.isTeacher || account.isAdmin}
          admin={account.isAdmin}
          title={
            current
              ? current.category === "Müəllim" ? current.name : `${categoryLabel(current.category)} ${current.range}`
              : activeDeck === MISTAKES_DECK ? "Səhv etdiklərim" : "Bütün sözlər"
          }
          position={currentIndex}
          total={activeDeck === MISTAKES_DECK ? mistakeIds.length : filteredWords.length}
          learned={learnedCount}
          today={todayTotal}
          ownDeck={ownDeck}
          streak={visibleStreak(streak)}
          onSelect={handleDeckChange}
          onStart={handleStart}
          onRestart={() => savePosition(activeDeck, 0)}
          settings={settings}
        />
        <footer className="phone-only flex flex-wrap justify-center gap-4 pb-6 text-xs text-neutral-400">{accountLinks}</footer>
        <div className="flex justify-center pb-6"><FeedbackButton /></div>
        <BottomNav />
      </main>
    );
  }

  // Zolaq 50-lik dövrəni, müəllim dəstəsində isə dəstənin sözlərini göstərir
  const goal = ownDeck ? filteredWords.length : DAILY_GOAL;
  const inRound = summary ? goal : ownDeck ? run.total : roundCount({ ...daily, total: todayTotal });
  const progress = (inRound / Math.max(1, goal)) * 100;

  return (
    <main className={`qgame min-h-dvh bg-neutral-950 text-neutral-100 ${GAME ? "flex justify-center px-4 py-2 sm:items-center" : ""}`}>
      {!GAME && topBar}
      <div className={`flex w-full flex-col gap-2.5 ${GAME ? "max-w-md" : "focus mx-auto px-4 py-4"}`}>
        {GAME && (
          <>
            <h1 className="qtitle">VOCAB <span>QUEST</span></h1>
            <Arena mood={!result ? "idle" : result.correct ? "happy" : "sad"} turn={answerNo} name={displayName} />
          </>
        )}

        {!GAME && (
          <div className="focus-bar">
            <button type="button" onClick={handleExit} className="chip">✕ Çıx</button>
            <span className="meter"><i style={{ width: `${progress}%` }} /></span>
            <span className="text-sm text-neutral-500 tabular-nums" title={ownDeck ? "Dəstədəki sözlər" : "Gündəlik hədəf"}>
              <span key={inRound} className="roll">{inRound}</span> / {goal}
            </span>
          </div>
        )}

        {/* Oyun rejimi: dəstə seçimi və istifadəçi adı */}
        {GAME && <header className="qhud space-y-1.5">
          <div className="deck-field flex items-center justify-between gap-3">
            <DeckPicker
              decks={decks}
              selected={activeDeck}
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
          {settings}
        </header>}

        {/* Əvvəlki sualın nəticəsi */}
        <div aria-live="polite">
          {result && !summary && (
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

        {summary ? (
          <RoundSummary daily={ownDeck ? { ...run, total: todayTotal } : daily} deckSize={ownDeck ? goal : undefined} words={allWords} onMore={handleStart} onHome={handleExit} />
        ) : !currentWord ? (
          <div className="space-y-6 py-16 text-center">
            <p className="text-neutral-300">
              {format === "cloze" && deckWords.length > 0
                ? "Bu dəstədə hələ cümlə yoxdur. «Adjectives 1-50» dəstəsini və ya başqa formatı seçin."
                : activeDeck === MISTAKES_DECK
                ? "Səhv etdiyiniz söz qalmayıb 🎉"
                : "Söz bazası tapılmadı."}
            </p>
            {activeDeck === MISTAKES_DECK && deckWords.length === 0 && (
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
                Əvvəlcə yuxarıdan dəstəni seçin. Vaxt məhduddur: seçim 7, yazı 15 saniyə.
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
                {GAME && `${currentIndex + 1} / ${filteredWords.length}`}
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
                <div lang={kind === "en2az" || kind === "writeaz" ? "en" : "az"} className="mt-1 break-words text-4xl font-semibold tracking-tight">
                  {kind === "en2az" || kind === "writeaz" ? currentWord.en : currentWord.az}
                </div>
              )}
              {(kind === "en2az" || kind === "writeaz") && (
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
              <Countdown key={`t-${cardKey}`} ms={KIND_TIME_MS[kind]} onDone={() => { if (revealRef.current === undefined) submit(TIMED_OUT); }} showBar />
            )}

            {kind === "write" || kind === "writeaz" ? (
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
                  lang={kind === "writeaz" ? "az" : "en"}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-label={kind === "writeaz" ? "Azərbaycanca cavab" : "İngiliscə cavab"}
                  placeholder={kind === "writeaz" ? "Azərbaycanca qarşılığını yazın" : "İngiliscə sözü yazın"}
                  readOnly={!!shown}
                  data-state={shown ? (shown.correct ? "good" : "bad") : undefined}
                  className="w-full rounded-2xl border border-neutral-700 bg-neutral-900 px-4 py-3.5 text-center text-lg"
                />
              </form>
            ) : (
              <div className="ans space-y-2.5">
                {options.map((option, i) => {
                  const isPending = answer === option;
                  const right = !!shown && isCorrect(kind, currentWord, option, allWords);
                  const state = !shown ? (isPending ? "picked" : undefined) : right ? "good" : option === shown.value ? "bad" : undefined;
                  return (
                    <button
                      key={option}
                      type="button"
                      data-state={state}
                      disabled={!!shown}
                      aria-pressed={GAME && mode === "normal" ? isPending : undefined}
                      onClick={() => chooseOption(option)}
                      className="flex w-full items-center gap-3 rounded-2xl px-4 py-2 text-left text-base transition cursor-pointer"
                    >
                      <span aria-hidden className="w-4 shrink-0 text-center text-xs opacity-60">
                        {i + 1}
                      </span>
                      {option}
                      {state === "good" && <svg aria-hidden className="mark" viewBox="0 0 24 24"><path d="M4 13l5 5L20 7" /></svg>}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="space-y-1">
              {((GAME && mode === "normal") || kind === "write" || kind === "writeaz") && (
                <button
                  type="button"
                  onClick={confirmAnswer}
                  disabled={!answer.trim() || !!shown}
                  className={`${primaryButton} disabled:cursor-default disabled:opacity-40`}
                >
                  Cavabla →
                </button>
              )}
              <button
                type="button"
                onClick={skip}
                disabled={!!shown}
                className="w-full py-1 text-sm text-neutral-500 hover:text-neutral-200 cursor-pointer"
              >
                Keç →
              </button>
            </div>
          </>
        )}

        <footer className="text-center text-xs text-neutral-500">
          {`Bu gün ${todayTotal} söz · Sessiyada doğru ${sessionScore}`}
          {GAME && <span className="mt-2 flex flex-wrap justify-center gap-4 text-neutral-400">{accountLinks}</span>}
        </footer>
      </div>
    </main>
  );
}
