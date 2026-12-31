"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Flame,
  RotateCw,
  Volume2,
  X,
} from "lucide-react";
import { useLingo } from "@/components/LingoProvider";
import { describeTonePattern, evaluateTypingAnswer } from "@/lib/srs";
import { speakChinese, speakChineseSlow, stopSpeech } from "@/lib/speech";
import { getTrackOption } from "@/lib/tracks";
import type { VocabItem } from "@/types/lingo";

type SessionPhase = "srs" | "new" | "typing" | "summary";

interface SessionStep {
  phase: Exclude<SessionPhase, "summary">;
  word: VocabItem;
}

const SESSION_DURATION_SECONDS = 10 * 60;

function formatTimer(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mm = String(Math.floor(safe / 60)).padStart(2, "0");
  const ss = String(safe % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export default function FocusSessionPage() {
  const router = useRouter();
  const {
    state,
    vocabBank,
    activeVocab,
    dueReviewVocab,
    rateVocab,
    recordTypingAttempt,
    completeSession,
  } = useLingo();

  const trackOption = getTrackOption(state.activeTrack.category);

  // Build deterministic queue once on session mount
  const [queue, setQueue] = useState<SessionStep[] | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [isDone, setIsDone] = useState(false);

  const [remainingSec, setRemainingSec] = useState(SESSION_DURATION_SECONDS);
  const startTimeRef = useRef<number>(Date.now());
  const sessionCompletedRef = useRef(false);

  // Flashcard state
  const [isFlipped, setIsFlipped] = useState(false);
  const [showConfirmExit, setShowConfirmExit] = useState(false);

  // Typing step state
  const [typingInput, setTypingInput] = useState("");
  const [typingStatus, setTypingStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [shakeInput, setShakeInput] = useState(false);

  // Summary tracking
  const [reviewedCount, setReviewedCount] = useState(0);
  const [newCount, setNewCount] = useState(0);
  const [typingCorrect, setTypingCorrect] = useState(0);
  const [typingTotal, setTypingTotal] = useState(0);
  const [forgotWords, setForgotWords] = useState<VocabItem[]>([]);

  useEffect(() => {
    if (queue !== null) return;
    const pool = activeVocab.length > 0 ? activeVocab : vocabBank.slice(0, 8);
    const trackDue = dueReviewVocab.filter((v) =>
      pool.some((p) => p.id === v.id)
    );
    const srsWords = (trackDue.length > 0 ? trackDue : pool.slice(0, 2)).slice(0, 5);
    const srsIds = new Set(srsWords.map((w) => w.id));

    const freshCandidates = pool.filter((w) => !srsIds.has(w.id));
    const maxNew = Math.min(state.settings.newWordsPerSession, 5);
    const newWords = (freshCandidates.length > 0 ? freshCandidates : pool).slice(
      0,
      Math.min(3, maxNew)
    );

    const typingWords = [...srsWords.slice(0, 1), ...newWords.slice(0, 1)];

    const built: SessionStep[] = [
      ...srsWords.map((word) => ({ phase: "srs" as const, word })),
      ...newWords.map((word) => ({ phase: "new" as const, word })),
      ...typingWords.map((word) => ({ phase: "typing" as const, word })),
    ];

    setQueue(built);
    startTimeRef.current = Date.now();
  }, [queue, activeVocab, vocabBank, dueReviewVocab, state.settings.newWordsPerSession]);

  // Countdown timer
  useEffect(() => {
    if (isDone) return;
    const timer = window.setInterval(() => {
      setRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isDone]);

  const currentStep = queue && !isDone ? queue[stepIdx] : undefined;

  // Auto-play audio when entering "new" phase word
  useEffect(() => {
    if (!currentStep) return;
    setIsFlipped(false);
    setTypingInput("");
    setTypingStatus("idle");

    if (currentStep.phase === "new" && state.settings.autoPlayAudio) {
      speakChinese(currentStep.word.hanzi);
    }
    return () => stopSpeech();
  }, [stepIdx, currentStep?.phase, currentStep?.word.id, state.settings.autoPlayAudio]);

  const advance = useCallback(() => {
    if (!queue) return;
    if (stepIdx + 1 >= queue.length) {
      setIsDone(true);
      if (!sessionCompletedRef.current) {
        sessionCompletedRef.current = true;
        const minutesSpent = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 60000));
        completeSession(minutesSpent);
      }
    } else {
      setStepIdx((i) => i + 1);
    }
  }, [queue, stepIdx, completeSession]);

  // Spacebar flips Flashcard during SRS phase
  useEffect(() => {
    if (!currentStep || currentStep.phase !== "srs") return;
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "BUTTON"].includes(target.tagName)) return;
      if (e.code === "Space") {
        e.preventDefault();
        setIsFlipped((prev) => {
          const next = !prev;
          if (next && state.settings.autoPlayAudio) {
            speakChinese(currentStep!.word.hanzi);
          }
          return next;
        });
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentStep, state.settings.autoPlayAudio]);

  function handleRate(rating: "again" | "hard" | "good") {
    if (!currentStep) return;
    rateVocab(currentStep.word.id, rating);
    setReviewedCount((c) => c + 1);
    if (rating === "again") {
      setForgotWords((prev) =>
        prev.some((w) => w.id === currentStep.word.id) ? prev : [...prev, currentStep.word]
      );
    }
    advance();
  }

  function handleNextNewWord() {
    if (!currentStep) return;
    rateVocab(currentStep.word.id, "hard");
    setNewCount((c) => c + 1);
    advance();
  }

  function handleCheckTyping(e: React.FormEvent) {
    e.preventDefault();
    if (!currentStep) return;
    if (typingStatus === "correct") {
      advance();
      return;
    }
    if (!typingInput.trim()) return;
    const result = evaluateTypingAnswer(
      typingInput,
      currentStep.word.hanzi,
      currentStep.word.pinyin_tone,
      currentStep.word.pinyin_plain,
      state.settings.allowPlainPinyin
    );

    setTypingTotal((t) => t + 1);
    if (result.isCorrect) {
      setTypingStatus("correct");
      setTypingCorrect((c) => c + 1);
      recordTypingAttempt(currentStep.word.id, true, false);
      speakChinese(currentStep.word.hanzi);
    } else {
      setTypingStatus("wrong");
      setShakeInput(true);
      recordTypingAttempt(currentStep.word.id, false, true);
      window.setTimeout(() => setShakeInput(false), 360);
    }
  }

  const totalSteps = queue?.length ?? 1;
  const progressPct = isDone ? 100 : Math.round(((stepIdx + 1) / totalSteps) * 100);

  const phaseTitle = useMemo(() => {
    if (isDone) return "Tổng kết phiên học";
    if (!currentStep) return "Đang chuẩn bị phiên học...";
    if (currentStep.phase === "srs") return "Bước 1 · Ôn tập Flashcard SRS";
    if (currentStep.phase === "new") return "Bước 2 · Nạp từ mới theo ngữ cảnh";
    return "Bước 3 · Luyện gõ Pinyin / Hán";
  }, [isDone, currentStep]);

  return (
    <div className="min-h-dvh bg-blush-paper">
      {/* Focus Mode minimal header */}
      <header className="sticky top-0 z-40 border-b border-petal-line bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[780px] items-center justify-between gap-4 px-4">
          <button
            type="button"
            onClick={() => (isDone ? router.push("/") : setShowConfirmExit(true))}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-petal-line bg-white px-3 py-1.5 text-sm font-semibold text-ink-muted transition-colors hover:bg-rose-wash hover:text-ink"
          >
            <X className="h-4 w-4" />
            <span>Thoát</span>
          </button>

          <div className="flex flex-1 flex-col items-center gap-1 max-w-[340px]">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-rose-wash border border-petal-line">
              <div
                className="h-full rounded-full bg-vermilion transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="text-[11px] font-semibold text-ink-muted tabular-nums">
              {isDone ? `${totalSteps} / ${totalSteps}` : `${stepIdx + 1} / ${totalSteps}`}
            </span>
          </div>

          <div className="shrink-0 rounded-full border border-petal-line bg-rose-wash px-3 py-1.5 text-sm font-bold text-ink tabular-nums">
            {formatTimer(remainingSec)}
          </div>
        </div>
      </header>

      {/* Main Centered Focus Stage */}
      <main className="mx-auto flex min-h-[calc(100dvh-64px)] max-w-[640px] flex-col justify-center px-4 py-8">
        <p className="mb-4 text-center text-xs font-semibold text-vermilion">
          {trackOption.label} — {phaseTitle}
        </p>

        {/* STEP 1: Flashcard SRS (Hidden Pinyin by default, flip with Space or tap) */}
        {currentStep && currentStep.phase === "srs" && (
          <div className="space-y-5">
            <div className="perspective-1000">
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  const next = !isFlipped;
                  setIsFlipped(next);
                  if (next && state.settings.autoPlayAudio) {
                    speakChinese(currentStep.word.hanzi);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setIsFlipped((v) => !v);
                  }
                }}
                aria-label="Chạm hoặc nhấn Space để lật thẻ từ vựng"
                className={`flip-inner cursor-pointer min-h-[300px] ${
                  isFlipped ? "is-flipped" : ""
                }`}
              >
                {/* FRONT: Hanzi only (Pinyin hidden) */}
                <div className="flip-face lingo-card absolute inset-0 flex flex-col items-center justify-center p-8 text-center">
                  <span className="rounded-full bg-rose-wash px-3 py-1 text-xs font-semibold text-ink-muted">
                    {currentStep.word.sub_category}
                  </span>
                  <p className="font-hanzi mt-6 text-6xl font-bold tracking-wide text-ink md:text-7xl">
                    {currentStep.word.hanzi}
                  </p>
                  <p className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                    <RotateCw className="h-3.5 w-3.5" />
                    Chạm hoặc nhấn phím Space để xem Pinyin và nghĩa
                  </p>
                </div>

                {/* BACK: Pinyin, meaning, example, audio */}
                <div className="flip-face flip-back lingo-card absolute inset-0 flex flex-col items-center justify-center p-7 text-center">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakChinese(currentStep.word.hanzi);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-petal-line bg-rose-wash px-3 py-1.5 text-xs font-semibold text-vermilion hover:bg-[#fae6ea]"
                  >
                    <Volume2 className="h-4 w-4" />
                    Nghe phát âm (zh-CN)
                  </button>
                  <p className="font-hanzi mt-4 text-5xl font-bold text-ink">
                    {currentStep.word.hanzi}
                  </p>
                  <p className="mt-2 text-lg font-semibold text-vermilion">
                    {currentStep.word.pinyin_tone}
                  </p>
                  <p className="mt-1 text-lg font-bold text-ink">
                    {currentStep.word.meaning_vi}
                  </p>
                  <div className="mt-4 w-full rounded-2xl bg-rose-wash p-3.5 text-sm">
                    <p className="font-hanzi font-medium text-ink">
                      {currentStep.word.example_zh}
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">
                      {currentStep.word.example_vi}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {isFlipped ? (
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleRate("again")}
                  className="rounded-2xl border border-rose-200 bg-rose-wash py-3.5 text-sm font-bold text-vermilion transition-colors hover:bg-[#fae1e5]"
                >
                  Quên
                  <span className="block text-[11px] font-normal text-ink-muted">
                    Ôn lại ngày mai
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRate("hard")}
                  className="rounded-2xl border border-amber-200 bg-amber-50 py-3.5 text-sm font-bold text-amber-800 transition-colors hover:bg-amber-100"
                >
                  Hơi nhớ
                  <span className="block text-[11px] font-normal text-amber-700/80">
                    Ôn sau 2–3 ngày
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRate("good")}
                  className="rounded-2xl border border-emerald-200 bg-emerald-50 py-3.5 text-sm font-bold text-emerald-800 transition-colors hover:bg-emerald-100"
                >
                  Thuộc chắc
                  <span className="block text-[11px] font-normal text-emerald-700/80">
                    Giãn lịch dài hơn
                  </span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIsFlipped(true);
                  if (state.settings.autoPlayAudio) speakChinese(currentStep.word.hanzi);
                }}
                className="w-full rounded-2xl bg-vermilion py-3.5 text-sm font-semibold text-white transition-colors hover:bg-vermilion-dark"
              >
                Hiện đáp án (Space)
              </button>
            )}
          </div>
        )}

        {/* STEP 2: Nạp từ mới theo ngữ cảnh (with Web Speech API zh-CN) */}
        {currentStep && currentStep.phase === "new" && (
          <div className="lingo-card p-6 md:p-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="rounded-full bg-rose-wash px-3 py-1 text-xs font-semibold text-vermilion">
                  Từ mới · {currentStep.word.pos}
                </span>
                <p className="font-hanzi mt-4 text-5xl font-bold text-ink md:text-6xl">
                  {currentStep.word.hanzi}
                </p>
                <p className="mt-1.5 text-lg font-semibold text-vermilion">
                  {currentStep.word.pinyin_tone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => speakChinese(currentStep.word.hanzi)}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-petal-line bg-rose-wash text-vermilion transition-colors hover:bg-[#fae6ea]"
                aria-label="Phát âm từ mới"
              >
                <Volume2 className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-4 text-xl font-bold text-ink">
              {currentStep.word.meaning_vi}
            </p>

            <div className="mt-5 rounded-2xl border border-petal-line bg-blush-paper p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-hanzi text-base font-medium leading-relaxed text-ink">
                    {currentStep.word.example_zh}
                  </p>
                  <p className="mt-1 text-sm text-ink-muted">
                    {currentStep.word.example_vi}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => speakChinese(currentStep.word.example_zh, 0.85)}
                  className="shrink-0 rounded-full border border-petal-line bg-white p-2 text-vermilion hover:bg-rose-wash"
                  aria-label="Nghe câu ví dụ"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <p className="mt-4 rounded-xl bg-rose-wash/80 px-3.5 py-2.5 text-xs leading-relaxed text-ink-muted">
              Lưu ý: {currentStep.word.homophone_hint}
            </p>

            <button
              type="button"
              onClick={handleNextNewWord}
              className="mt-6 inline-flex w-full items-center justify-center gap-1.5 rounded-2xl bg-vermilion py-3.5 text-sm font-semibold text-white transition-colors hover:bg-vermilion-dark"
            >
              Đã nắm từ này
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* STEP 3: Luyện gõ Pinyin / Hán */}
        {currentStep && currentStep.phase === "typing" && (
          <div className="lingo-card p-6 md:p-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-ink-muted">
                  Gõ Pinyin hoặc chữ Hán tương ứng
                </p>
                <p className="mt-1.5 text-2xl font-bold text-ink">
                  {currentStep.word.meaning_vi}
                </p>
                <p className="mt-1 text-sm text-ink-muted">
                  {currentStep.word.pos} · {currentStep.word.sub_category}
                </p>
              </div>
              <button
                type="button"
                onClick={() => speakChinese(currentStep.word.hanzi)}
                className="flex h-11 w-11 items-center justify-center rounded-2xl border border-petal-line bg-rose-wash text-vermilion hover:bg-[#fae6ea]"
                aria-label="Nghe gợi ý"
              >
                <Volume2 className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-4 rounded-xl bg-rose-wash px-3.5 py-2.5 text-sm text-ink">
              Câu gợi ý:{" "}
              <span className="font-hanzi font-medium">{currentStep.word.cloze_zh}</span>
            </p>

            <form onSubmit={handleCheckTyping} className="mt-4 space-y-3">
              <input
                type="text"
                autoFocus
                value={typingInput}
                onChange={(e) => {
                  setTypingInput(e.target.value);
                  if (typingStatus !== "idle") setTypingStatus("idle");
                }}
                placeholder={
                  state.settings.allowPlainPinyin
                    ? `Nhập Pinyin (${currentStep.word.pinyin_plain}) hoặc Hán tự`
                    : "Nhập Pinyin có dấu hoặc Hán tự"
                }
                className={`w-full rounded-2xl border bg-white px-4 py-3.5 text-base text-ink placeholder:text-ink-muted/70 ${
                  shakeInput ? "animate-shake-soft" : ""
                } ${
                  typingStatus === "correct"
                    ? "border-emerald-600 ring-2 ring-emerald-100"
                    : typingStatus === "wrong"
                      ? "border-vermilion ring-2 ring-rose-100"
                      : "border-petal-line focus:border-vermilion focus:outline-none"
                }`}
              />

              {typingStatus === "correct" && (
                <p className="flex items-start gap-1.5 text-sm font-medium text-emerald-800">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Chính xác!{" "}
                    <strong className="font-hanzi">{currentStep.word.hanzi}</strong> (
                    {currentStep.word.pinyin_tone})
                  </span>
                </p>
              )}

              {typingStatus === "wrong" && (
                <p className="flex items-start gap-1.5 text-sm text-vermilion">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Cần đúng thanh điệu ({describeTonePattern(currentStep.word.pinyin_tone)}).{" "}
                    {currentStep.word.homophone_hint}
                  </span>
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                {typingStatus === "correct" ? (
                  <button
                    type="submit"
                    className="flex-1 rounded-2xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
                  >
                    Tiếp tục (Enter)
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="flex-1 rounded-2xl bg-vermilion py-3 text-sm font-semibold text-white hover:bg-vermilion-dark"
                  >
                    Kiểm tra
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => speakChineseSlow(currentStep.word.hanzi)}
                  className="rounded-2xl border border-petal-line bg-rose-wash px-3.5 py-3 text-xs font-semibold text-vermilion hover:bg-[#fae6ea]"
                >
                  Nghe chậm
                </button>
                <button
                  type="button"
                  onClick={advance}
                  className="rounded-2xl border border-petal-line bg-white px-4 py-3 text-sm font-semibold text-ink-muted hover:bg-rose-wash hover:text-ink"
                >
                  Bỏ qua nếu vội
                </button>
              </div>
            </form>
          </div>
        )}

        {/* STEP 4: Tổng kết */}
        {isDone && (
          <div className="lingo-card-hero p-7 text-center md:p-9">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 text-amber-600">
              <Flame className="h-7 w-7" />
            </div>
            <h1 className="mt-4 text-2xl font-bold text-ink">
              Hoàn thành phiên học hôm nay
            </h1>
            <p className="mt-1.5 text-sm text-ink-muted">
              Tiến độ SRS và chuỗi ngày học đã được lưu vào trình duyệt.
            </p>

            <div className="mt-6 grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-petal-line bg-white p-3.5">
                <p className="text-2xl font-bold text-vermilion tabular-nums">
                  {state.streak}
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">Chuỗi ngày</p>
              </div>
              <div className="rounded-2xl border border-petal-line bg-white p-3.5">
                <p className="text-2xl font-bold text-ink tabular-nums">
                  {reviewedCount + newCount}
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">Từ đã ôn/học</p>
              </div>
              <div className="rounded-2xl border border-petal-line bg-white p-3.5">
                <p className="text-2xl font-bold text-ink tabular-nums">
                  {typingTotal > 0 ? Math.round((typingCorrect / typingTotal) * 100) : 100}%
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">Độ chính xác gõ</p>
              </div>
            </div>

            {forgotWords.length > 0 && (
              <div className="mt-5 rounded-2xl border border-petal-line bg-white p-4 text-left">
                <p className="text-xs font-semibold text-vermilion">
                  Sẽ nhắc ôn lại vào ngày mai ({forgotWords.length} từ):
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {forgotWords.map((w) => (
                    <span
                      key={w.id}
                      className="rounded-xl bg-rose-wash px-2.5 py-1 text-xs text-ink"
                    >
                      <strong className="font-hanzi">{w.hanzi}</strong> · {w.meaning_vi}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Link
                href="/"
                className="flex-1 rounded-2xl bg-vermilion py-3 text-sm font-semibold text-white hover:bg-vermilion-dark"
              >
                Về Trang chủ
              </Link>
              <Link
                href="/vocab"
                className="flex-1 rounded-2xl border border-petal-strong bg-white py-3 text-sm font-semibold text-ink hover:bg-rose-wash"
              >
                Xem Sổ tay từ vựng
              </Link>
            </div>
          </div>
        )}
      </main>

      {/* Confirm Exit Dialog */}
      {showConfirmExit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-sm rounded-3xl border border-petal-line bg-white p-6">
            <h2 className="text-lg font-bold text-ink">Rời phiên học giữa chừng?</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              Các thẻ SRS bạn đã đánh giá đều đã được lưu tự động vào localStorage.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowConfirmExit(false)}
                className="flex-1 rounded-xl border border-petal-line py-2.5 text-sm font-semibold text-ink hover:bg-rose-wash"
              >
                Học tiếp
              </button>
              <Link
                href="/"
                className="flex-1 rounded-xl bg-vermilion py-2.5 text-center text-sm font-semibold text-white hover:bg-vermilion-dark"
              >
                Về Trang chủ
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

