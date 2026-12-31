"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Delete,
  Flame,
  Keyboard,
  MessageSquare,
  Play,
  RotateCcw,
  Snail,
  Volume2,
  XCircle,
} from "lucide-react";
import { useLingo } from "@/components/LingoProvider";
import { safeJsonParse } from "@/lib/csv";
import {
  describeTonePattern,
  DUE_REASON_META,
  ERROR_CATEGORY_META,
  evaluateTypingAnswer,
} from "@/lib/srs";
import { speakChinese, speakChineseSlow } from "@/lib/speech";
import { getTrackOption, getVocabForCategory } from "@/lib/tracks";
import type {
  ErrorCategoryKey,
  PracticeTask,
  RoleplayOption,
  RoleplayScore,
  VocabItem,
} from "@/types/lingo";

function gradeCustomRoleplay(input: string): {
  scores: RoleplayScore;
  feedback: string;
} {
  const txt = input.trim();
  const hasBossHonorific = /王总|经理|老板|总/.test(txt);
  const hasPolitePronoun = /您|请|谢谢|可以吗|辛苦/.test(txt);
  const hasMarketingKw =
    /预算|数据|转化率|投放|推广|客户|品牌|报告|方案|反馈/.test(txt);
  const hasActionTime =
    /马上|今天|下午|点|发给|确认|同步|准备/.test(txt);

  const politeness = Math.min(
    5,
    2 + (hasBossHonorific ? 2 : 0) + (hasPolitePronoun ? 1 : 0)
  );
  const marketingFit = Math.min(
    5,
    2 + (hasMarketingKw ? 2 : 0) + (hasActionTime ? 1 : 0)
  );
  const naturalness = Math.min(
    5,
    (txt.length >= 10 ? 4 : txt.length >= 5 ? 3 : 2) +
      (hasActionTime && hasPolitePronoun ? 1 : 0)
  );

  const tips: string[] = [];
  if (!hasBossHonorific || !hasPolitePronoun) {
    tips.push("Thêm kính ngữ 王总 và đại từ 您 để lịch sự hơn với sếp.");
  }
  if (!hasMarketingKw) {
    tips.push("Chèn từ khóa đúng ngữ cảnh (预算, 投放数据, 方案, 转化率).");
  }
  if (!hasActionTime) {
    tips.push("Nêu mốc thời gian hoặc hành động tiếp theo (马上发给您 / 五点前确认).");
  }

  return {
    scores: { naturalness, politeness, marketingFit },
    feedback:
      tips.length === 0
        ? "Câu phản hồi rất tự nhiên, giữ chuẩn kính ngữ và chốt rõ hành động tiếp theo."
        : tips.join(" "),
  };
}

function ScoreBars({ scores }: { scores: RoleplayScore }) {
  const rows: [string, number][] = [
    ["Tự nhiên", scores.naturalness],
    ["Lịch sự với sếp (王总 / 您)", scores.politeness],
    ["Sát ngữ cảnh Marketing", scores.marketingFit],
  ];
  return (
    <div className="mt-2.5 space-y-1.5 rounded-xl border border-petal-line bg-white p-2.5">
      {rows.map(([label, val]) => (
        <div key={label} className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-ink-muted">{label}</span>
          <div className="flex items-center gap-1.5">
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-rose-wash">
              <div
                className={`h-full rounded-full ${
                  val >= 4 ? "bg-emerald-600" : val >= 3 ? "bg-amber-500" : "bg-vermilion"
                }`}
                style={{ width: `${(val / 5) * 100}%` }}
              />
            </div>
            <span className="w-6 text-right font-bold text-ink tabular-nums">
              {val}/5
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

export function DashboardClient() {
  const {
    hydrated,
    state,
    vocabBank,
    activeVocab,
    activeTasks,
    activeSessionsCompleted,
    activeErrorCounts,
    dueReviewVocab,
    recordTypingAttempt,
    recordError,
    setActiveTrack,
    updateSettings,
  } = useLingo();

  const trackOption = getTrackOption(state.activeTrack.category);

  const hasRealData = activeVocab.length > 0;
  const displayVocab: VocabItem[] = useMemo(
    () =>
      hasRealData
        ? activeVocab
        : vocabBank.filter((v) =>
            state.activeTrack.track === "hsk"
              ? v.category === "HSK2"
              : v.category === "marketing-sales"
          ),
    [hasRealData, activeVocab, vocabBank, state.activeTrack.track]
  );

  const learnedCount = useMemo(
    () =>
      activeVocab.filter((v) => {
        const p = state.progressByVocabId[v.id];
        return p && p.status !== "new";
      }).length,
    [activeVocab, state.progressByVocabId]
  );

  const masteryPct =
    activeVocab.length > 0 ? Math.round((learnedCount / activeVocab.length) * 100) : 0;

  const trackDueItems = useMemo(
    () => getVocabForCategory(dueReviewVocab, state.activeTrack.category),
    [dueReviewVocab, state.activeTrack.category]
  );

  // Quick-view track vocabulary drawer (shows all 8/10 words with filter!)
  const [showVocabDrawer, setShowVocabDrawer] = useState(false);
  const [drawerFilter, setDrawerFilter] = useState<"all" | "learned" | "unlearned">("all");
  const [drawerLimit, setDrawerLimit] = useState(30);

  const drawerVocab = useMemo(() => {
    return activeVocab.filter((v) => {
      const p = state.progressByVocabId[v.id];
      const isLearned = Boolean(p && p.status !== "new");
      if (drawerFilter === "learned") return isLearned;
      if (drawerFilter === "unlearned") return !isLearned;
      return true;
    });
  }, [activeVocab, state.progressByVocabId, drawerFilter]);

  // ===== Card 1: Luyện gõ phản xạ (Pinyin-to-Hanzi + Tone check + Slow audio) =====
  const [typingIndex, setTypingIndex] = useState(0);
  const [typingValue, setTypingValue] = useState("");
  const [typingFeedback, setTypingFeedback] = useState<"idle" | "correct" | "wrong">("idle");
  const [typingReason, setTypingReason] = useState<"missing_tone" | "wrong_tone" | "wrong_word">();
  const [shakeTyping, setShakeTyping] = useState(false);

  const currentTypingWord = displayVocab[typingIndex % Math.max(1, displayVocab.length)];

  useEffect(() => {
    setTypingIndex(0);
    setTypingValue("");
    setTypingFeedback("idle");
    setTypingReason(undefined);
  }, [state.activeTrack.category]);

  function handleNextTypingWord() {
    setTypingIndex((i) => i + 1);
    setTypingValue("");
    setTypingFeedback("idle");
    setTypingReason(undefined);
  }

  function handleTypingSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!currentTypingWord) return;
    if (typingFeedback === "correct") {
      handleNextTypingWord();
      return;
    }
    if (!typingValue.trim()) return;

    const result = evaluateTypingAnswer(
      typingValue,
      currentTypingWord.hanzi,
      currentTypingWord.pinyin_tone,
      currentTypingWord.pinyin_plain,
      state.settings.allowPlainPinyin
    );

    if (result.isCorrect) {
      setTypingFeedback("correct");
      setTypingReason(undefined);
      recordTypingAttempt(currentTypingWord.id, true, false);
      speakChinese(currentTypingWord.hanzi);
    } else {
      setTypingFeedback("wrong");
      setTypingReason(result.reason);
      setShakeTyping(true);
      recordTypingAttempt(currentTypingWord.id, false, true);
      window.setTimeout(() => setShakeTyping(false), 360);
    }
  }

  // ===== Card 2: Sentence Builder (with distractors + Delete 1 + Reset) =====
  const sentenceTasks = useMemo(
    () => activeTasks.filter((t) => t.task_type === "sentence_builder"),
    [activeTasks]
  );
  const [sbIdx, setSbIdx] = useState(0);
  const sentenceTask: PracticeTask | undefined =
    sentenceTasks[sbIdx % Math.max(1, sentenceTasks.length)];

  const sentenceTokens = useMemo(
    () => (sentenceTask ? safeJsonParse<string[]>(sentenceTask.options_json, []) : []),
    [sentenceTask]
  );

  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const [sentenceState, setSentenceState] = useState<"idle" | "correct" | "wrong">("idle");
  const [shakeSentence, setShakeSentence] = useState(false);

  useEffect(() => {
    setPickedIndices([]);
    setSentenceState("idle");
  }, [sentenceTask?.task_id]);

  const assembledSentence = pickedIndices.map((idx) => sentenceTokens[idx]).join("");

  function handleToggleToken(idx: number) {
    setSentenceState("idle");
    setPickedIndices((prev) =>
      prev.includes(idx) ? prev.filter((item) => item !== idx) : [...prev, idx]
    );
  }

  function handleRemoveLastToken() {
    setSentenceState("idle");
    setPickedIndices((prev) => prev.slice(0, -1));
  }

  function handleCheckSentence() {
    if (!sentenceTask || pickedIndices.length === 0) return;
    if (assembledSentence === sentenceTask.answer_key) {
      setSentenceState("correct");
      speakChinese(sentenceTask.answer_key);
    } else {
      setSentenceState("wrong");
      setShakeSentence(true);
      recordError("wordOrder");
      window.setTimeout(() => setShakeSentence(false), 360);
    }
  }

  // ===== Card 3: Grammar in Context (Homophone contrast + Time/Place/把 Quiz) =====
  const [grammarTab, setGrammarTab] = useState<"explain" | "example" | "quiz">("explain");
  const mcqTasks = useMemo(
    () => activeTasks.filter((t) => t.task_type === "mcq"),
    [activeTasks]
  );
  const [mcqIdx, setMcqIdx] = useState(0);
  const mcqTask = mcqTasks[mcqIdx % Math.max(1, mcqTasks.length)];
  const mcqOptions = useMemo(
    () => (mcqTask ? safeJsonParse<string[]>(mcqTask.options_json, []) : []),
    [mcqTask]
  );
  const [pickedMcq, setPickedMcq] = useState<string | null>(null);

  useEffect(() => {
    setPickedMcq(null);
  }, [mcqTask?.task_id]);

  const contrastWords = useMemo(
    () => displayVocab.filter((v) => Boolean(v.homophone_contrast)),
    [displayVocab]
  );

  // ===== Card 4: AI Roleplay (Preset + Custom + 3-criteria scoring + Audio) =====
  const roleplayTask = useMemo(
    () => activeTasks.find((t) => t.task_type === "roleplay"),
    [activeTasks]
  );
  const roleplayOptions = useMemo(
    () =>
      roleplayTask
        ? safeJsonParse<RoleplayOption[]>(roleplayTask.options_json, [])
        : [],
    [roleplayTask]
  );
  const [roleplayMode, setRoleplayMode] = useState<"preset" | "custom">("preset");
  const [pickedRoleplayIdx, setPickedRoleplayIdx] = useState<number | null>(null);
  const [customReply, setCustomReply] = useState("");
  const [customResult, setCustomResult] = useState<{
    scores: RoleplayScore;
    feedback: string;
  } | null>(null);

  useEffect(() => {
    setPickedRoleplayIdx(null);
    setCustomReply("");
    setCustomResult(null);
  }, [roleplayTask?.task_id]);

  function handleGradeCustom(e: React.FormEvent) {
    e.preventDefault();
    if (!customReply.trim()) return;
    setCustomResult(gradeCustomRoleplay(customReply));
  }

  const hskMiniCount = 5;
  const lastExam = state.examHistory[0];

  // ===== Bottom: Error Tracker synchronized with active track =====
  const rankedErrors = useMemo(() => {
    const entries = Object.entries(activeErrorCounts) as [ErrorCategoryKey, number][];
    return entries.sort((a, b) => b[1] - a[1]);
  }, [activeErrorCounts]);

  const roleplayPromptZh =
    roleplayTask?.prompt_text.match(/[“"]([^”"]+)[”"]/)?.[1] ??
    "下周新产品推广的预算准备好了吗？";

  return (
    <main className="mx-auto max-w-[1120px] space-y-6 px-4 pb-24 pt-6 md:px-6 md:pb-12 md:pt-8">
      {!hasRealData && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-petal-line bg-rose-wash px-4 py-3 text-sm">
          <p className="text-ink">
            <strong>{trackOption.label}</strong> chưa có dữ liệu mẫu trong bản test này. Chuyển nhanh sang mục đã nạp mẫu:
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTrack({ track: "hsk", category: "HSK2" })}
              className="rounded-full border border-petal-line bg-white px-3 py-1 text-xs font-semibold text-vermilion hover:border-vermilion"
            >
              HSK 2 (10 từ)
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveTrack({ track: "career", category: "marketing-sales" })
              }
              className="rounded-full border border-petal-line bg-white px-3 py-1 text-xs font-semibold text-vermilion hover:border-vermilion"
            >
              Marketing & Sales (8 từ)
            </button>
          </div>
        </div>
      )}

      {/* 1. HERO CARD */}
      <section className="lingo-card-hero overflow-hidden p-6 md:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-petal-line bg-white px-3 py-1 text-xs font-semibold text-vermilion">
                {state.activeTrack.track === "hsk"
                  ? "Luyện thi HSK"
                  : "Tiếng Trung ngành nghề"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 tabular-nums">
                <Flame className="h-3.5 w-3.5 text-amber-600" />
                Chuỗi {hydrated ? state.streak : 7} ngày
              </span>
              <span className="inline-flex items-center rounded-full border border-petal-line bg-white px-2.5 py-1 text-xs font-medium text-ink-muted tabular-nums">
                {hydrated ? `${activeSessionsCompleted} phiên đã xong` : "0 phiên"}
              </span>
            </div>

            <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink md:text-[30px] md:leading-tight">
              {trackOption.label} — {trackOption.subtitle}
            </h1>

            {/* Progress bar + quick view all words button */}
            <div className="mt-4 max-w-md">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium text-ink">
                  Tiến độ từ vựng{" "}
                  <span className="font-bold text-vermilion tabular-nums">
                    {hydrated ? learnedCount : 0} / {activeVocab.length} từ
                  </span>
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-ink-muted tabular-nums">
                    {hydrated ? masteryPct : 0}%
                  </span>
                  {activeVocab.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowVocabDrawer((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-vermilion hover:underline"
                    >
                      {showVocabDrawer ? "Ẩn danh sách" : `Xem đủ ${activeVocab.length} từ`}
                      {showVocabDrawer ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full border border-petal-line bg-white">
                <div
                  className="h-full rounded-full bg-vermilion transition-all duration-500"
                  style={{ width: `${hydrated ? masteryPct : 0}%` }}
                />
              </div>
            </div>

            {/* Explicit SRS Due Word(s) & Reason */}
            {hydrated && trackDueItems.length > 0 && (
              <div className="mt-4 rounded-2xl border border-petal-line bg-white/90 px-4 py-3">
                <p className="text-xs font-semibold text-vermilion">
                  {trackDueItems.length} từ cần ôn hôm nay (SRS):
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {trackDueItems.map((w) => {
                    const p = state.progressByVocabId[w.id];
                    const reasonKey = p?.due_reason ?? "scheduled";
                    const reasonMeta = DUE_REASON_META[reasonKey];
                    return (
                      <div
                        key={w.id}
                        className="inline-flex items-center gap-2 rounded-xl border border-petal-line bg-rose-wash px-3 py-1.5 text-xs"
                      >
                        <span className="font-hanzi text-sm font-bold text-ink">
                          {w.hanzi}
                        </span>
                        <span className="text-ink-muted">({w.pinyin_tone})</span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-vermilion border border-petal-line">
                          {reasonMeta.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                href="/session"
                className="inline-flex items-center gap-2 rounded-2xl bg-vermilion px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-vermilion-dark"
              >
                <Play className="h-4 w-4 fill-current" />
                Bắt đầu phiên 10 phút
              </Link>

              {state.activeTrack.track === "hsk" ? (
                <Link
                  href="/exams"
                  className="inline-flex items-center gap-2 rounded-2xl border border-petal-strong bg-white px-5 py-3 text-sm font-semibold text-ink transition-colors hover:bg-rose-wash"
                >
                  <ClipboardCheck className="h-4 w-4 text-vermilion" />
                  Thi thử HSK
                </Link>
              ) : (
                <a
                  href="#track-module"
                  className="inline-flex items-center gap-2 rounded-2xl border border-petal-strong bg-white px-5 py-3 text-sm font-semibold text-ink transition-colors hover:bg-rose-wash"
                >
                  <MessageSquare className="h-4 w-4 text-vermilion" />
                  Luyện AI Roleplay
                </a>
              )}
            </div>
          </div>

          <div className="hidden shrink-0 flex-col items-center md:flex">
            <div className="hanzi-seal font-hanzi flex h-32 w-32 items-center justify-center rounded-3xl text-6xl font-bold select-none">
              {trackOption.sealChar}
            </div>
            <span className="mt-2 text-xs font-medium text-ink-muted">
              Tổng {hydrated ? state.sessionsCompleted : 6} phiên (mọi luồng)
            </span>
          </div>
        </div>

        {/* Quick-view expandable list of all words in active track */}
        {showVocabDrawer && activeVocab.length > 0 && (
          <div className="mt-6 border-t border-petal-line pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-bold text-ink">
                Danh sách {activeVocab.length} từ chủ đề {trackOption.label}
              </p>
              <div className="inline-flex rounded-xl bg-white p-1 border border-petal-line text-xs font-semibold">
                {(
                  [
                    ["all", `Tất cả (${activeVocab.length})`],
                    ["learned", `Đã học (${learnedCount})`],
                    ["unlearned", `Chưa học (${activeVocab.length - learnedCount})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setDrawerFilter(key);
                      setDrawerLimit(30);
                    }}
                    className={`rounded-lg px-3 py-1 transition-colors ${
                      drawerFilter === key
                        ? "bg-rose-wash text-vermilion"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {drawerVocab.slice(0, drawerLimit).map((w) => {
                const p = state.progressByVocabId[w.id];
                const isLearned = Boolean(p && p.status !== "new");
                const isDue = p?.status === "review";
                return (
                  <div
                    key={w.id}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-petal-line bg-white p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-hanzi text-lg font-bold text-ink">
                          {w.hanzi}
                        </span>
                        <span className="text-xs font-semibold text-vermilion">
                          {w.pinyin_tone}
                        </span>
                        {w.han_viet && (
                          <span className="rounded bg-rose-wash px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
                            HV: {w.han_viet}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            isDue
                              ? "bg-rose-wash text-vermilion border border-petal-strong"
                              : isLearned
                                ? "bg-emerald-50 text-emerald-800"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {isDue ? "Cần ôn" : isLearned ? "Đã học" : "Chưa học"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-ink">
                        {w.meaning_vi}
                      </p>
                      <p className="font-hanzi mt-1 text-xs text-ink-muted">
                        {w.example_zh}
                      </p>
                      <p className="text-[11px] text-ink-muted">{w.example_vi}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakChinese(w.hanzi)}
                      className="shrink-0 rounded-full border border-petal-line bg-rose-wash p-2 text-vermilion hover:bg-[#fae6ea]"
                      aria-label={`Nghe ${w.hanzi}`}
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
            {drawerVocab.length > drawerLimit && (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={() => setDrawerLimit((n) => n + 30)}
                  className="rounded-xl border border-petal-strong bg-white px-4 py-2 text-xs font-semibold text-vermilion hover:bg-rose-wash"
                >
                  Xem thêm 30 từ ({drawerVocab.length - drawerLimit} từ còn lại)
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. 2×2 CORE INTERACTIVE GRID */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Card A: Luyện gõ phản xạ */}
        <article className="lingo-card flex flex-col justify-between p-5 md:p-6">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-ink">
                  <Keyboard className="h-4 w-4 text-vermilion" />
                  Luyện gõ phản xạ
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Kiểm tra thanh điệu khi gõ Pinyin hoặc chữ Hán.
                </p>
              </div>
              <Link
                href="/typing"
                className="shrink-0 text-xs font-semibold text-vermilion hover:underline"
              >
                Mở đầy đủ
              </Link>
            </div>

            {currentTypingWord && (
              <div className="mt-4 rounded-2xl bg-rose-wash p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-ink-muted">
                        {currentTypingWord.pos}
                      </span>
                      {currentTypingWord.han_viet && (
                        <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-ink-muted border border-petal-line">
                          HV: {currentTypingWord.han_viet}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-lg font-bold text-ink">
                      {currentTypingWord.meaning_vi}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => speakChinese(currentTypingWord.hanzi)}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-petal-line bg-white text-vermilion hover:bg-blush-paper"
                      aria-label="Nghe chuẩn"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => speakChineseSlow(currentTypingWord.hanzi)}
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-petal-line bg-white px-2 text-[11px] font-semibold text-ink hover:bg-blush-paper"
                      aria-label="Nghe chậm"
                    >
                      <Snail className="h-3.5 w-3.5 text-vermilion" />
                      Chậm
                    </button>
                  </div>
                </div>

                {/* Per-syllable slow listening */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-ink-muted">Nghe từng âm:</span>
                  {Array.from(currentTypingWord.hanzi).map((ch, i) => (
                    <button
                      key={`dash-syl-${i}`}
                      type="button"
                      onClick={() => speakChineseSlow(ch)}
                      className="rounded-lg border border-petal-line bg-white px-2 py-0.5 text-[11px] font-semibold text-ink hover:border-vermilion hover:text-vermilion"
                    >
                      {typingFeedback === "correct" ? ch : `Âm ${i + 1}`}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateSettings({
                        allowPlainPinyin: !state.settings.allowPlainPinyin,
                      })
                    }
                    className="ml-auto text-[11px] font-semibold text-vermilion hover:underline"
                  >
                    {!state.settings.allowPlainPinyin
                      ? "Đang bắt thanh điệu"
                      : "Đang cho không dấu"}
                  </button>
                </div>

                <form onSubmit={handleTypingSubmit} className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={typingValue}
                    onChange={(e) => {
                      setTypingValue(e.target.value);
                      if (typingFeedback !== "idle") {
                        setTypingFeedback("idle");
                        setTypingReason(undefined);
                      }
                    }}
                    placeholder={
                      !state.settings.allowPlainPinyin
                        ? `Có dấu (${currentTypingWord.pinyin_tone}) hoặc số thanh`
                        : `Pinyin (${currentTypingWord.pinyin_plain}) hoặc Hán tự`
                    }
                    className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 transition-colors ${
                      shakeTyping ? "animate-shake-soft" : ""
                    } ${
                      typingFeedback === "correct"
                        ? "border-emerald-600 ring-2 ring-emerald-100"
                        : typingFeedback === "wrong"
                          ? "border-vermilion ring-2 ring-rose-100"
                          : "border-petal-line focus:border-vermilion focus:outline-none"
                    }`}
                  />
                  {typingFeedback === "correct" ? (
                    <button
                      type="submit"
                      className="shrink-0 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                    >
                      Tiếp
                    </button>
                  ) : (
                    <button
                      type="submit"
                      className="shrink-0 rounded-xl bg-vermilion px-4 py-2.5 text-sm font-semibold text-white hover:bg-vermilion-dark"
                    >
                      Kiểm tra
                    </button>
                  )}
                </form>

                {typingFeedback === "correct" && (
                  <p className="mt-2.5 flex items-start gap-1.5 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      Đúng!{" "}
                      <strong className="font-hanzi">{currentTypingWord.hanzi}</strong> (
                      {currentTypingWord.pinyin_tone}) — nhấn Enter để qua từ tiếp.
                    </span>
                  </p>
                )}

                {typingFeedback === "wrong" && (
                  <p className="mt-2.5 flex items-start gap-1.5 text-xs text-vermilion">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      {typingReason === "missing_tone"
                        ? `Thiếu thanh điệu! Cần ${describeTonePattern(currentTypingWord.pinyin_tone)} (vd: pin3pai2 hoặc pǐnpái).`
                        : typingReason === "wrong_tone"
                          ? `Sai thanh điệu! Từ này là ${describeTonePattern(currentTypingWord.pinyin_tone)}.`
                          : currentTypingWord.homophone_hint}
                    </span>
                  </p>
                )}
              </div>
            )}
          </div>
        </article>

        {/* Card B: Sentence Builder */}
        <article
          id="sentence-builder"
          className="lingo-card flex flex-col justify-between p-5 md:p-6"
        >
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-ink">
                  <BookOpenCheck className="h-4 w-4 text-vermilion" />
                  Sentence Builder
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Có khối nhiễu (distractor) — chỉ chọn các từ tạo câu đúng.
                </p>
              </div>
              {sentenceTasks.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSbIdx((i) => i + 1)}
                  className="shrink-0 text-xs font-semibold text-vermilion hover:underline"
                >
                  Đổi câu ({(sbIdx % sentenceTasks.length) + 1}/{sentenceTasks.length})
                </button>
              )}
            </div>

            {sentenceTask ? (
              <div className="mt-4 space-y-3">
                <p className="text-sm font-medium text-ink">
                  {sentenceTask.prompt_text}
                </p>

                {/* Drop zone */}
                <div
                  className={`flex min-h-[54px] flex-wrap items-center gap-1.5 rounded-2xl border border-dashed p-2.5 ${
                    shakeSentence ? "animate-shake-soft" : ""
                  } ${
                    sentenceState === "correct"
                      ? "border-emerald-600 bg-emerald-50/70"
                      : sentenceState === "wrong"
                        ? "border-vermilion bg-rose-wash"
                        : "border-petal-strong bg-blush-paper"
                  }`}
                >
                  {pickedIndices.length === 0 ? (
                    <span className="px-1 text-xs text-ink-muted">
                      Chạm các khối bên dưới để ghép câu
                    </span>
                  ) : (
                    pickedIndices.map((idx) => (
                      <button
                        key={`picked-${idx}`}
                        type="button"
                        onClick={() => handleToggleToken(idx)}
                        className="font-hanzi rounded-xl border border-vermilion/30 bg-white px-3 py-1.5 text-sm font-semibold text-ink hover:bg-rose-wash"
                      >
                        {sentenceTokens[idx]}
                      </button>
                    ))
                  )}
                </div>

                {/* Available tiles including distractors */}
                <div className="flex flex-wrap gap-2">
                  {sentenceTokens.map((token, idx) => {
                    const isUsed = pickedIndices.includes(idx);
                    return (
                      <button
                        key={`opt-${idx}`}
                        type="button"
                        disabled={isUsed}
                        onClick={() => handleToggleToken(idx)}
                        className={`font-hanzi rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors ${
                          isUsed
                            ? "cursor-default border-petal-line/60 bg-rose-wash/40 text-ink-muted/50"
                            : "border-petal-line bg-white text-ink hover:border-vermilion hover:bg-rose-wash"
                        }`}
                      >
                        {token}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCheckSentence}
                    disabled={pickedIndices.length === 0}
                    className="rounded-xl bg-vermilion px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-vermilion-dark disabled:opacity-45"
                  >
                    Kiểm tra câu
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveLastToken}
                    disabled={pickedIndices.length === 0}
                    className="inline-flex items-center gap-1 rounded-xl border border-petal-line bg-white px-3 py-2 text-xs font-semibold text-ink-muted hover:bg-rose-wash hover:text-ink disabled:opacity-40"
                  >
                    <Delete className="h-3.5 w-3.5" />
                    Xóa 1 khối
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPickedIndices([]);
                      setSentenceState("idle");
                    }}
                    disabled={pickedIndices.length === 0}
                    className="inline-flex items-center gap-1 rounded-xl border border-petal-line bg-white px-3 py-2 text-xs font-semibold text-ink-muted hover:bg-rose-wash hover:text-ink disabled:opacity-40"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Làm lại
                  </button>
                </div>

                {sentenceState !== "idle" && (
                  <div
                    className={`rounded-xl p-3 text-xs leading-relaxed ${
                      sentenceState === "correct"
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border border-petal-strong bg-rose-wash text-ink"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold">
                          {sentenceState === "correct" ? "Chuẩn xác!" : "Chưa đúng trật tự hoặc dính khối nhiễu."}
                        </p>
                        <p className="font-hanzi mt-1 text-sm font-bold text-ink">
                          {sentenceTask.answer_key}
                        </p>
                        {sentenceTask.answer_pinyin && (
                          <p className="text-[11px] text-vermilion">
                            {sentenceTask.answer_pinyin}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => speakChinese(sentenceTask.answer_key)}
                        className="shrink-0 rounded-full border border-petal-line bg-white p-2 text-vermilion hover:bg-blush-paper"
                        aria-label="Nghe câu chuẩn"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1.5 text-ink-muted">{sentenceTask.explanation_vi}</p>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-4 rounded-2xl bg-rose-wash p-4 text-sm text-ink-muted">
                Chưa có bài sắp xếp câu cho mục tiêu này.
              </p>
            )}
          </div>
        </article>

        {/* Card C: Grammar in Context (Homophone contrast + Time/Place/把 Quiz) */}
        <article className="lingo-card flex flex-col justify-between p-5 md:p-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-ink">Grammar in Context</h2>
              <div className="flex rounded-xl bg-rose-wash p-1 text-xs font-semibold">
                {(
                  [
                    ["explain", "Đồng âm"],
                    ["example", "Ví dụ"],
                    ["quiz", "Bài tập"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setGrammarTab(key)}
                    className={`rounded-lg px-2.5 py-1 transition-colors ${
                      grammarTab === key
                        ? "bg-white text-vermilion shadow-xs"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {grammarTab === "explain" && (
              <div className="mt-4 space-y-2.5">
                {contrastWords.slice(0, 2).map((item) => {
                  const c = item.homophone_contrast!;
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-petal-line bg-rose-wash p-3.5 text-xs"
                    >
                      <p className="font-bold text-ink">{c.pairLabel}</p>
                      <div className="mt-2 space-y-1">
                        <p className="flex items-start gap-1.5 text-vermilion">
                          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span className="font-hanzi line-through">{c.wrongZh}</span>
                        </p>
                        <p className="flex items-start gap-1.5 text-emerald-800">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span className="font-hanzi font-semibold">{c.rightZh}</span>
                        </p>
                      </div>
                      <p className="mt-1.5 leading-relaxed text-ink-muted">{c.noteVi}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {grammarTab === "example" && (
              <div className="mt-4 space-y-2.5">
                {displayVocab.slice(0, 2).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-petal-line bg-blush-paper p-3.5"
                  >
                    <div>
                      <p className="font-hanzi text-[15px] font-medium leading-relaxed text-ink">
                        {item.example_zh}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">{item.example_vi}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakChinese(item.example_zh)}
                      className="shrink-0 rounded-full border border-petal-line bg-white p-2 text-vermilion hover:bg-rose-wash"
                      aria-label="Nghe câu ví dụ"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {grammarTab === "quiz" && mcqTask && (
              <div className="mt-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-ink">{mcqTask.prompt_text}</p>
                  {mcqTasks.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setMcqIdx((i) => i + 1)}
                      className="shrink-0 text-xs font-semibold text-vermilion hover:underline"
                    >
                      Câu khác
                    </button>
                  )}
                </div>
                <div className="space-y-2">
                  {mcqOptions.map((opt) => {
                    const isPicked = pickedMcq === opt;
                    const isRight = opt === mcqTask.answer_key;
                    let cls =
                      "border-petal-line bg-white text-ink hover:border-vermilion hover:bg-rose-wash";
                    if (pickedMcq) {
                      if (isRight) cls = "border-emerald-600 bg-emerald-50 text-emerald-900 font-semibold";
                      else if (isPicked) cls = "border-vermilion bg-rose-wash text-vermilion";
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setPickedMcq(opt);
                          if (opt !== mcqTask.answer_key) recordError("wordOrder");
                        }}
                        className={`font-hanzi w-full rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {pickedMcq && (
                  <p className="text-xs leading-relaxed text-ink-muted">
                    {mcqTask.explanation_vi}
                  </p>
                )}
              </div>
            )}
          </div>
        </article>

        {/* Card D: Switches dynamically between Luyện thi HSK & AI Roleplay */}
        <article
          id="track-module"
          className="lingo-card flex flex-col justify-between p-5 md:p-6"
        >
          {state.activeTrack.track === "hsk" ? (
            <>
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-2 text-base font-bold text-ink">
                      <ClipboardCheck className="h-4 w-4 text-vermilion" />
                      Luyện thi HSK
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {trackOption.examDateHint ?? "Ba chế độ luyện từ ngắn đến chuẩn giờ thi."}
                    </p>
                  </div>
                  <span className="rounded-full bg-rose-wash px-2.5 py-1 text-xs font-semibold text-vermilion">
                    {hskMiniCount} câu mẫu
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <Link
                    href="/exams?mode=drill"
                    className="rounded-2xl border border-petal-line bg-blush-paper p-3 transition-colors hover:border-vermilion hover:bg-rose-wash"
                  >
                    <p className="text-sm font-bold text-ink">Drill</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">5–10 phút</p>
                  </Link>
                  <Link
                    href="/exams?mode=mini"
                    className="rounded-2xl border border-vermilion/40 bg-rose-wash p-3 transition-colors hover:border-vermilion"
                  >
                    <p className="text-sm font-bold text-vermilion">Mini Test</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">15–20 phút</p>
                  </Link>
                  <Link
                    href="/exams?mode=full"
                    className="rounded-2xl border border-petal-line bg-blush-paper p-3 transition-colors hover:border-vermilion hover:bg-rose-wash"
                  >
                    <p className="text-sm font-bold text-ink">Full Mock</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">Chuẩn giờ</p>
                  </Link>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                  {lastExam
                    ? `Kết quả gần nhất: ${lastExam.score}/${lastExam.total} câu đúng (${lastExam.date}). Các từ sai đã được đẩy vào Sổ tay SRS.`
                    : "Chữa bài tự động phân tích điểm yếu Nghe/Đọc/Viết và đẩy từ sai vào Sổ tay ôn tập."}
                </p>
              </div>

              <div className="mt-4">
                <Link
                  href="/exams?mode=mini"
                  className="inline-flex w-full items-center justify-center rounded-xl bg-ink py-2.5 text-sm font-semibold text-white transition-colors hover:bg-vermilion"
                >
                  Làm đề Mini {trackOption.shortLabel}
                </Link>
              </div>
            </>
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-ink">
                    <MessageSquare className="h-4 w-4 text-vermilion" />
                    AI Roleplay tình huống
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Chấm 3 tiêu chí: tự nhiên, kính ngữ, sát Marketing.
                  </p>
                </div>
                <div className="inline-flex rounded-xl bg-rose-wash p-1 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setRoleplayMode("preset")}
                    className={`rounded-lg px-2.5 py-1 ${
                      roleplayMode === "preset"
                        ? "bg-white text-vermilion shadow-xs"
                        : "text-ink-muted"
                    }`}
                  >
                    Chọn mẫu
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoleplayMode("custom")}
                    className={`rounded-lg px-2.5 py-1 ${
                      roleplayMode === "custom"
                        ? "bg-white text-vermilion shadow-xs"
                        : "text-ink-muted"
                    }`}
                  >
                    Tự gõ
                  </button>
                </div>
              </div>

              {roleplayTask ? (
                <div className="mt-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2 rounded-2xl rounded-tl-md bg-rose-wash p-3.5 text-sm leading-relaxed text-ink">
                    <span>{roleplayTask.prompt_text}</span>
                    <button
                      type="button"
                      onClick={() => speakChinese(roleplayPromptZh)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-petal-line bg-white px-2.5 py-1 text-[11px] font-semibold text-vermilion hover:bg-blush-paper"
                      aria-label="Nghe câu của sếp"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Đọc to
                    </button>
                  </div>

                  {roleplayMode === "preset" ? (
                    <div className="space-y-2">
                      {roleplayOptions.map((opt, idx) => {
                        const picked = pickedRoleplayIdx === idx;
                        return (
                          <div
                            key={opt.label}
                            className={`rounded-xl border p-3 transition-colors ${
                              picked
                                ? "border-emerald-600 bg-emerald-50/70"
                                : "border-petal-line bg-white hover:border-vermilion"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setPickedRoleplayIdx(idx)}
                                className="flex-1 text-left"
                              >
                                <p className="text-[11px] font-semibold text-ink-muted">
                                  {opt.label}
                                </p>
                                <p className="font-hanzi mt-0.5 text-sm font-medium text-ink">
                                  {opt.replyZh}
                                </p>
                              </button>
                              <button
                                type="button"
                                onClick={() => speakChinese(opt.replyZh)}
                                className="shrink-0 rounded-full border border-petal-line bg-rose-wash p-1.5 text-vermilion hover:bg-[#fae6ea]"
                                aria-label="Nghe mẫu trả lời"
                              >
                                <Volume2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            {picked && (
                              <div className="mt-2 border-t border-emerald-200 pt-2 text-xs text-emerald-950">
                                <p className="text-vermilion">{opt.replyPinyin}</p>
                                <p className="mt-0.5 text-ink-muted">{opt.replyVi}</p>
                                <p className="mt-1 font-medium">{opt.feedback}</p>
                                {opt.scores && <ScoreBars scores={opt.scores} />}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <form onSubmit={handleGradeCustom} className="space-y-2.5">
                      <textarea
                        rows={2}
                        value={customReply}
                        onChange={(e) => {
                          setCustomReply(e.target.value);
                          setCustomResult(null);
                        }}
                        placeholder="Ví dụ: 王总，预算方案已经准备好了，我马上发给您确认。"
                        className="w-full rounded-xl border border-petal-line bg-white p-3 text-sm text-ink focus:border-vermilion focus:outline-none"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          className="rounded-xl bg-vermilion px-4 py-2 text-xs font-semibold text-white hover:bg-vermilion-dark"
                        >
                          Chấm 3 tiêu chí
                        </button>
                        {customReply.trim() && (
                          <button
                            type="button"
                            onClick={() => speakChinese(customReply)}
                            className="inline-flex items-center gap-1 rounded-xl border border-petal-line bg-white px-3 py-2 text-xs font-semibold text-ink hover:bg-rose-wash"
                          >
                            <Volume2 className="h-3.5 w-3.5 text-vermilion" />
                            Đọc câu của bạn
                          </button>
                        )}
                      </div>
                      {customResult && (
                        <div className="rounded-xl border border-petal-line bg-rose-wash p-3 text-xs">
                          <p className="font-medium text-ink">{customResult.feedback}</p>
                          <ScoreBars scores={customResult.scores} />
                        </div>
                      )}
                    </form>
                  )}
                </div>
              ) : (
                <p className="mt-4 rounded-2xl bg-rose-wash p-4 text-sm text-ink-muted">
                  Tình huống AI Roleplay mẫu đang có ở luồng{" "}
                  <strong>Marketing & Sales</strong>. Chuyển sang để thử ngay.
                </p>
              )}
            </div>
          )}
        </article>
      </section>

      {/* 3. BOTTOM ERROR TRACKER BAR (synced with active track!) */}
      <section className="lingo-card p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-ink">
              Sổ theo dõi lỗi học tập — {trackOption.shortLabel}
            </h2>
            <p className="text-xs text-ink-muted">
              Khớp với {hydrated ? activeSessionsCompleted : 0} phiên đã hoàn thành của mục tiêu đang chọn.
            </p>
          </div>
          <Link
            href={ERROR_CATEGORY_META[rankedErrors[0][0]].ctaHref}
            className="text-sm font-semibold text-vermilion hover:underline"
          >
            {ERROR_CATEGORY_META[rankedErrors[0][0]].ctaLabel}
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          {rankedErrors.map(([key, count], idx) => {
            const meta = ERROR_CATEGORY_META[key];
            return (
              <Link
                key={key}
                href={meta.ctaHref}
                className="group rounded-2xl border border-petal-line bg-blush-paper p-4 transition-colors hover:border-petal-strong hover:bg-rose-wash"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-vermilion tabular-nums">
                    0{idx + 1}
                  </span>
                  <span className="rounded-full border border-petal-line bg-white px-2 py-0.5 text-[11px] font-semibold text-ink-muted tabular-nums">
                    {hydrated ? count : 0} lần
                  </span>
                </div>
                <p className="mt-2 text-sm font-bold text-ink transition-colors group-hover:text-vermilion">
                  {meta.label}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  {meta.tip}
                </p>
                <span className="mt-2 inline-block text-[11px] font-semibold text-vermilion">
                  {meta.ctaLabel}
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </main>
  );
}
