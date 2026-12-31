"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ClipboardCheck, Volume2, XCircle } from "lucide-react";
import { useLingo } from "@/components/LingoProvider";
import { safeJsonParse } from "@/lib/csv";
import { speakChinese } from "@/lib/speech";
import type { ExamMode } from "@/types/lingo";

const SECTION_LABEL = {
  listening: "Nghe",
  reading: "Đọc",
  writing: "Viết",
};

export default function ExamsPage() {
  const { mockExams, recordExamResult } = useLingo();
  const [mode, setMode] = useState<ExamMode>("mini");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  const questions = useMemo(() => {
    const byMode = mockExams.filter((q) => q.exam_mode === mode);
    return byMode.length > 0 ? byMode : mockExams;
  }, [mockExams, mode]);

  const scoreInfo = useMemo(() => {
    let correct = 0;
    const wrongVocabIds: string[] = [];
    const bySection: Record<string, { ok: number; total: number }> = {};

    questions.forEach((q) => {
      const key = `${q.exam_id}-${q.question_no}`;
      const ok = answers[key] === q.correct_answer;
      bySection[q.section] = bySection[q.section] ?? { ok: 0, total: 0 };
      bySection[q.section].total += 1;
      if (ok) {
        correct += 1;
        bySection[q.section].ok += 1;
      } else if (q.related_vocab_id) {
        wrongVocabIds.push(q.related_vocab_id);
      }
    });

    return { correct, total: questions.length, wrongVocabIds, bySection };
  }, [questions, answers]);

  function handleSubmit() {
    setSubmitted(true);
    recordExamResult(
      questions[0]?.exam_id ?? `hsk2-${mode}`,
      scoreInfo.correct,
      scoreInfo.total,
      scoreInfo.wrongVocabIds
    );
  }

  function handleSwitchMode(nextMode: ExamMode) {
    setMode(nextMode);
    setAnswers({});
    setSubmitted(false);
  }

  return (
    <main className="mx-auto max-w-[860px] space-y-6 px-4 pb-24 pt-6 md:px-6 md:pb-12 md:pt-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-ink">
            <ClipboardCheck className="h-6 w-6 text-vermilion" />
            Hệ thống Luyện thi HSK 2
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Chữa bài tức thì, phân tích điểm yếu Nghe/Đọc/Viết và tự đẩy từ sai vào Sổ tay SRS.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-rose-wash p-1 text-xs font-semibold">
          {(
            [
              ["drill", "Drill (5–10p)"],
              ["mini", "Mini Test"],
              ["full", "Full Mock"],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => handleSwitchMode(m)}
              className={`rounded-lg px-3.5 py-2 transition-colors ${
                mode === m ? "bg-white text-vermilion shadow-xs" : "text-ink-muted"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {submitted && (
        <section className="lingo-card-hero p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-vermilion">Kết quả bài làm</p>
              <h2 className="mt-1 text-3xl font-bold text-ink tabular-nums">
                {scoreInfo.correct} / {scoreInfo.total} câu đúng
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                {scoreInfo.wrongVocabIds.length > 0
                  ? `${scoreInfo.wrongVocabIds.length} từ liên quan đến câu sai đã được đẩy vào Sổ tay SRS (trạng thái Hay quên).`
                  : "Xuất sắc! Bạn đã trả lời đúng toàn bộ câu hỏi."}
              </p>
            </div>
            <Link
              href="/vocab"
              className="rounded-xl bg-vermilion px-4 py-2.5 text-sm font-semibold text-white hover:bg-vermilion-dark"
            >
              Xem Sổ tay SRS
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {Object.entries(scoreInfo.bySection).map(([sec, val]) => (
              <div key={sec} className="rounded-xl border border-petal-line bg-white p-3 text-center">
                <p className="text-xs font-medium text-ink-muted">
                  {SECTION_LABEL[sec as keyof typeof SECTION_LABEL] ?? sec}
                </p>
                <p className="mt-0.5 text-lg font-bold text-ink tabular-nums">
                  {val.ok}/{val.total}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="space-y-4">
        {questions.map((q, idx) => {
          const key = `${q.exam_id}-${q.question_no}`;
          const options = safeJsonParse<string[]>(q.options_json, []);
          const picked = answers[key];
          const isCorrect = picked === q.correct_answer;

          return (
            <article key={key} className="lingo-card p-5 md:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="rounded-full bg-rose-wash px-2.5 py-0.5 text-[11px] font-semibold text-vermilion">
                    Câu {idx + 1} · {SECTION_LABEL[q.section]}
                  </span>
                  <p className="mt-2.5 text-base font-semibold leading-relaxed text-ink">
                    {q.question_text}
                  </p>
                </div>
                {q.section === "listening" && (
                  <button
                    type="button"
                    onClick={() => {
                      const zhMatch = q.question_text.match(/[\u4e00-\u9fff]+[。？！]?/g);
                      speakChinese(zhMatch ? zhMatch.join(" ") : q.question_text, 0.82);
                    }}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-petal-line bg-rose-wash text-vermilion hover:bg-[#fae6ea]"
                    aria-label="Phát âm câu nghe"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="mt-4 space-y-2">
                {options.map((opt) => {
                  const chosen = picked === opt;
                  let cls =
                    "border-petal-line bg-white text-ink hover:border-petal-strong hover:bg-blush-paper";
                  if (submitted) {
                    if (opt === q.correct_answer) {
                      cls = "border-emerald-600 bg-emerald-50 text-emerald-900 font-semibold";
                    } else if (chosen) {
                      cls = "border-vermilion bg-rose-wash text-vermilion";
                    }
                  } else if (chosen) {
                    cls = "border-vermilion bg-rose-wash text-ink font-semibold";
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswers((prev) => ({ ...prev, [key]: opt }))}
                      className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition-colors ${cls}`}
                    >
                      <span className="font-hanzi">{opt}</span>
                      {submitted && opt === q.correct_answer && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                      )}
                      {submitted && chosen && opt !== q.correct_answer && (
                        <XCircle className="h-4 w-4 shrink-0 text-vermilion" />
                      )}
                    </button>
                  );
                })}
              </div>

              {submitted && (
                <p
                  className={`mt-3 rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isCorrect
                      ? "bg-emerald-50 text-emerald-900"
                      : "bg-rose-wash text-ink"
                  }`}
                >
                  <strong>Giải thích:</strong> {q.explanation_vi}
                </p>
              )}
            </article>
          );
        })}
      </div>

      {!submitted ? (
        <button
          type="button"
          onClick={handleSubmit}
          className="w-full rounded-2xl bg-vermilion py-3.5 text-sm font-semibold text-white transition-colors hover:bg-vermilion-dark"
        >
          Nộp bài & Chữa đề
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            setAnswers({});
            setSubmitted(false);
          }}
          className="w-full rounded-2xl border border-petal-strong bg-white py-3.5 text-sm font-semibold text-ink hover:bg-rose-wash"
        >
          Làm lại đề này
        </button>
      )}
    </main>
  );
}

