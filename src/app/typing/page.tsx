"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Keyboard, Snail, Volume2 } from "lucide-react";
import { useLingo } from "@/components/LingoProvider";
import {
  describeTonePattern,
  evaluateTypingAnswer,
  normalizePinyin,
} from "@/lib/srs";
import { speakChinese, speakChineseSlow } from "@/lib/speech";
import { getTrackOption } from "@/lib/tracks";

type TypingMode = "pinyin-hanzi" | "cloze" | "micro-writing";

export default function TypingLabPage() {
  const { state, vocabBank, activeVocab, recordTypingAttempt, updateSettings } = useLingo();
  const trackOption = getTrackOption(state.activeTrack.category);

  const pool = useMemo(
    () => (activeVocab.length > 0 ? activeVocab : vocabBank.slice(0, 10)),
    [activeVocab, vocabBank]
  );

  const [mode, setMode] = useState<TypingMode>("pinyin-hanzi");
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [wrongReason, setWrongReason] = useState<"missing_tone" | "wrong_tone" | "wrong_word">();
  const [shake, setShake] = useState(false);

  const word = pool[idx % Math.max(1, pool.length)];

  useEffect(() => {
    setInput("");
    setStatus("idle");
    setWrongReason(undefined);
  }, [mode, idx, state.activeTrack.category]);

  function handleNext() {
    setIdx((i) => i + 1);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!word) return;

    // Nhấn Enter khi đã trả lời đúng -> sang từ tiếp theo ngay!
    if (status === "correct") {
      handleNext();
      return;
    }

    if (!input.trim()) return;
    const raw = input.trim();

    if (mode === "micro-writing") {
      const containsTarget =
        raw.includes(word.hanzi) ||
        normalizePinyin(raw).includes(normalizePinyin(word.pinyin_plain));
      setStatus(containsTarget && raw.length >= 4 ? "correct" : "wrong");
      setWrongReason(containsTarget ? undefined : "wrong_word");
      recordTypingAttempt(word.id, containsTarget, false);
      return;
    }

    const result = evaluateTypingAnswer(
      raw,
      word.hanzi,
      word.pinyin_tone,
      word.pinyin_plain,
      state.settings.allowPlainPinyin
    );

    if (result.isCorrect) {
      setStatus("correct");
      setWrongReason(undefined);
      recordTypingAttempt(word.id, true, false);
      speakChinese(word.hanzi);
    } else {
      setStatus("wrong");
      setWrongReason(result.reason);
      setShake(true);
      recordTypingAttempt(word.id, false, true);
      window.setTimeout(() => setShake(false), 360);
    }
  }

  const chars = word ? Array.from(word.hanzi) : [];
  const tonePattern = word ? describeTonePattern(word.pinyin_tone) : "";

  return (
    <main className="mx-auto max-w-[820px] space-y-6 px-4 pb-24 pt-6 md:px-6 md:pb-12 md:pt-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-ink">
            <Keyboard className="h-6 w-6 text-vermilion" />
            Phòng Luyện gõ phản xạ
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Mục tiêu: <strong>{trackOption.label}</strong>. Nhấn <kbd className="rounded border border-petal-strong bg-white px-1.5 py-0.5 text-xs font-semibold">Enter</kbd> lần nữa sau khi đúng để qua từ mới.
          </p>
        </div>

        {/* Toggle bắt buộc thanh điệu */}
        <button
          type="button"
          onClick={() =>
            updateSettings({ allowPlainPinyin: !state.settings.allowPlainPinyin })
          }
          className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
            !state.settings.allowPlainPinyin
              ? "border-vermilion bg-rose-wash text-vermilion"
              : "border-petal-line bg-white text-ink-muted hover:text-ink"
          }`}
        >
          {!state.settings.allowPlainPinyin
            ? "Đang bật: Bắt buộc thanh điệu"
            : "Đang tắt: Cho phép không dấu"}
        </button>
      </div>

      {/* 3 Typing Modes */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-petal-line bg-white p-1.5">
        {(
          [
            ["pinyin-hanzi", "Pinyin-to-Hanzi"],
            ["cloze", "Điền từ (Cloze)"],
            ["micro-writing", "Micro-writing"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-xl py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
              mode === m
                ? "bg-rose-wash text-vermilion"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {word && (
        <section className="lingo-card p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-rose-wash px-3 py-1 text-xs font-semibold text-vermilion tabular-nums">
                  Từ {(idx % pool.length) + 1} / {pool.length} · {word.pos}
                </span>
                {word.han_viet && (
                  <span className="rounded-full border border-petal-line bg-white px-2.5 py-1 text-xs font-medium text-ink-muted">
                    Hán Việt: {word.han_viet}
                  </span>
                )}
              </div>

              <h2 className="mt-4 text-2xl font-bold text-ink">
                {mode === "micro-writing" ? (
                  <>
                    Đặt câu ngắn dùng từ{" "}
                    <span className="font-hanzi text-vermilion">{word.hanzi}</span>
                  </>
                ) : (
                  word.meaning_vi
                )}
              </h2>

              {mode !== "pinyin-hanzi" ? (
                <p className="font-hanzi mt-3 rounded-2xl bg-rose-wash p-4 text-lg font-medium text-ink">
                  {mode === "cloze"
                    ? word.cloze_zh
                    : `${word.hanzi} (${word.pinyin_tone}) — ${word.meaning_vi}`}
                </p>
              ) : (
                <p className="mt-1.5 text-sm text-ink-muted">
                  Chủ đề: {word.sub_category} · Thanh điệu mục tiêu:{" "}
                  <strong className="text-ink">{tonePattern}</strong>
                </p>
              )}
            </div>

            {/* Audio controls: Normal + Slow */}
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  speakChinese(mode === "cloze" ? word.example_zh : word.hanzi)
                }
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-petal-line bg-rose-wash px-3 text-xs font-semibold text-vermilion hover:bg-[#fae6ea]"
                aria-label="Nghe tốc độ chuẩn"
              >
                <Volume2 className="h-4 w-4" />
                Nghe chuẩn
              </button>
              <button
                type="button"
                onClick={() => speakChineseSlow(word.hanzi)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-petal-line bg-white px-3 text-xs font-semibold text-ink hover:bg-rose-wash"
                aria-label="Nghe chậm"
              >
                <Snail className="h-4 w-4 text-vermilion" />
                Chậm
              </button>
            </div>
          </div>

          {/* Individual syllable / Hanzi audio buttons for homophone listening */}
          {mode !== "micro-writing" && chars.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-blush-paper px-3.5 py-2.5 border border-petal-line">
              <span className="text-xs font-medium text-ink-muted">
                Nghe từng âm tiết:
              </span>
              {chars.map((ch, i) => (
                <button
                  key={`${word.id}-ch-${i}`}
                  type="button"
                  onClick={() => speakChineseSlow(ch)}
                  className="inline-flex items-center gap-1 rounded-lg border border-petal-line bg-white px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:border-vermilion hover:text-vermilion"
                  title={`Phát âm chậm chữ ${i + 1}`}
                >
                  <Volume2 className="h-3 w-3 text-vermilion" />
                  <span>{status === "correct" ? ch : `Âm ${i + 1}`}</span>
                </button>
              ))}
              {status === "correct" && (
                <span className="ml-auto text-xs font-medium text-ink-muted">
                  ({word.pinyin_tone})
                </span>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-3">
            {mode === "micro-writing" ? (
              <textarea
                rows={3}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (status !== "idle") setStatus("idle");
                }}
                placeholder={`Ví dụ: ${word.example_zh}`}
                className="w-full rounded-2xl border border-petal-line bg-white p-4 text-base text-ink focus:border-vermilion focus:outline-none"
              />
            ) : (
              <div>
                <input
                  type="text"
                  autoFocus
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    if (status !== "idle") {
                      setStatus("idle");
                      setWrongReason(undefined);
                    }
                  }}
                  placeholder={
                    !state.settings.allowPlainPinyin
                      ? `Gõ có dấu (${word.pinyin_tone}), số thanh (vd: pin3pai2) hoặc Hán tự`
                      : `Gõ Pinyin không dấu (${word.pinyin_plain}) hoặc Hán tự`
                  }
                  className={`w-full rounded-2xl border bg-white px-4 py-3.5 text-base text-ink ${
                    shake ? "animate-shake-soft" : ""
                  } ${
                    status === "correct"
                      ? "border-emerald-600 ring-2 ring-emerald-100"
                      : status === "wrong"
                        ? "border-vermilion ring-2 ring-rose-100"
                        : "border-petal-line focus:border-vermilion focus:outline-none"
                  }`}
                />
                {!state.settings.allowPlainPinyin && (
                  <p className="mt-1.5 text-[11px] text-ink-muted">
                    Mẹo gõ nhanh thanh điệu trên máy tính: dùng số 1–4 sau mỗi âm tiết (ví dụ{" "}
                    <code className="rounded bg-rose-wash px-1 py-0.5 text-ink">pin3pai2</code> cho{" "}
                    <span className="font-semibold text-ink">pǐnpái</span>, hoặc gõ thẳng{" "}
                    <span className="font-hanzi font-semibold text-ink">品牌</span>).
                  </p>
                )}
              </div>
            )}

            {status === "correct" && (
              <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">
                    Chính xác! <span className="font-hanzi">{word.hanzi}</span> (
                    {word.pinyin_tone}) · {tonePattern}
                  </p>
                  <p className="mt-1 text-xs text-emerald-800/90">
                    Câu mẫu: <span className="font-hanzi">{word.example_zh}</span> —{" "}
                    {word.example_vi}
                  </p>
                </div>
              </div>
            )}

            {status === "wrong" && (
              <div className="flex items-start gap-2 rounded-2xl border border-petal-strong bg-rose-wash p-3.5 text-sm text-vermilion">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-1">
                  {wrongReason === "missing_tone" ? (
                    <p className="font-medium">
                      Đúng mặt chữ Pinyin nhưng bạn đang gõ thiếu thanh điệu! Từ này là{" "}
                      <strong>{tonePattern}</strong> (gõ có dấu hoặc thêm số 1–4).
                    </p>
                  ) : wrongReason === "wrong_tone" ? (
                    <p className="font-medium">
                      Sai thanh điệu! Đáp án đúng cần{" "}
                      <strong>{tonePattern}</strong>. Nghe chậm từng âm tiết ở trên nhé.
                    </p>
                  ) : mode === "micro-writing" ? (
                    <p>
                      Hãy đưa từ “{word.hanzi}” (hoặc “{word.pinyin_plain}”) vào một câu ngắn có nghĩa.
                    </p>
                  ) : (
                    <p>{word.homophone_hint}</p>
                  )}
                  {word.homophone_contrast && (
                    <p className="text-xs text-ink-muted">
                      Đối chứng: {word.homophone_contrast.pairLabel} — {word.homophone_contrast.noteVi}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {status === "correct" ? (
                <button
                  type="submit"
                  className="rounded-2xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  Từ tiếp theo (Enter)
                </button>
              ) : (
                <>
                  <button
                    type="submit"
                    className="rounded-2xl bg-vermilion px-5 py-3 text-sm font-semibold text-white hover:bg-vermilion-dark"
                  >
                    Kiểm tra
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="rounded-2xl border border-petal-line bg-white px-5 py-3 text-sm font-semibold text-ink hover:bg-rose-wash"
                  >
                    Bỏ qua từ này
                  </button>
                </>
              )}
            </div>
          </form>
        </section>
      )}
    </main>
  );
}
