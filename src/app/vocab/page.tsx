"use client";

import React, { useMemo, useState } from "react";
import { BookOpen, Search, Volume2 } from "lucide-react";
import { useLingo } from "@/components/LingoProvider";
import { DUE_REASON_META } from "@/lib/srs";
import { speakChinese } from "@/lib/speech";
import { getTrackOption, getVocabForCategory } from "@/lib/tracks";

type StatusFilter = "all" | "review" | "learning" | "mastered";

const STATUS_META = {
  new: { label: "Chưa học", cls: "bg-slate-100 text-slate-600" },
  review: { label: "Hay quên", cls: "bg-rose-wash text-vermilion border border-petal-strong" },
  learning: { label: "Đang ôn", cls: "bg-amber-50 text-amber-800 border border-amber-200" },
  mastered: { label: "Đã thuộc", cls: "bg-emerald-50 text-emerald-800 border border-emerald-200" },
};

export default function VocabBankPage() {
  const { state, vocabBank } = useLingo();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [scope, setScope] = useState<"active" | "all">("all");
  const [visibleCount, setVisibleCount] = useState(40);

  const trackOption = getTrackOption(state.activeTrack.category);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const basePool =
      scope === "active"
        ? getVocabForCategory(vocabBank, state.activeTrack.category)
        : vocabBank;
    return basePool.filter((item) => {
      const p = state.progressByVocabId[item.id];
      const st = p?.status ?? "new";
      if (statusFilter !== "all" && st !== statusFilter) return false;
      if (!q) return true;
      return (
        item.hanzi.includes(q) ||
        item.pinyin_tone.toLowerCase().includes(q) ||
        item.pinyin_plain.toLowerCase().includes(q) ||
        item.meaning_vi.toLowerCase().includes(q)
      );
    });
  }, [vocabBank, query, statusFilter, scope, state.activeTrack.category, state.progressByVocabId]);

  const visibleItems = filtered.slice(0, visibleCount);

  return (
    <main className="mx-auto max-w-[1120px] space-y-6 px-4 pb-24 pt-6 md:px-6 md:pb-12 md:pt-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-ink">
            <BookOpen className="h-6 w-6 text-vermilion" />
            Sổ tay từ vựng
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Tra cứu nhanh, lọc theo trạng thái SRS và nghe phát âm chuẩn (zh-CN).
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-rose-wash p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setScope("all");
              setVisibleCount(40);
            }}
            className={`rounded-lg px-3.5 py-2 ${
              scope === "all" ? "bg-white text-vermilion shadow-xs" : "text-ink-muted"
            }`}
          >
            Tất cả ({vocabBank.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setScope("active");
              setVisibleCount(40);
            }}
            className={`rounded-lg px-3.5 py-2 ${
              scope === "active" ? "bg-white text-vermilion shadow-xs" : "text-ink-muted"
            }`}
          >
            {trackOption.shortLabel}
          </button>
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className="lingo-card flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleCount(40);
            }}
            placeholder="Tìm chữ Hán, Pinyin hoặc nghĩa tiếng Việt..."
            className="w-full rounded-xl border border-petal-line bg-blush-paper py-2.5 pl-10 pr-4 text-sm text-ink focus:border-vermilion focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "Tất cả"],
              ["review", "Hay quên"],
              ["learning", "Đang ôn"],
              ["mastered", "Đã thuộc"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setStatusFilter(key);
                setVisibleCount(40);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === key
                  ? "bg-vermilion text-white"
                  : "border border-petal-line bg-white text-ink-muted hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Word Cards */}
      {filtered.length > 0 ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>
              Đang hiển thị <strong className="text-ink">{visibleItems.length}</strong> /{" "}
              <strong className="text-ink">{filtered.length}</strong> từ
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {visibleItems.map((item) => {
            const p = state.progressByVocabId[item.id];
            const meta = STATUS_META[p?.status ?? "new"];
            return (
              <article key={item.id} className="lingo-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-hanzi text-2xl font-bold text-ink">
                        {item.hanzi}
                      </span>
                      <span className="text-sm font-semibold text-vermilion">
                        {item.pinyin_tone}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.cls}`}>
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-ink">
                      {item.meaning_vi}{" "}
                      <span className="font-normal text-ink-muted">
                        · {item.pos}
                        {item.han_viet ? ` · HV: ${item.han_viet}` : ""}
                      </span>
                    </p>
                    {p?.status === "review" && p.due_reason && (
                      <p className="mt-1 text-[11px] font-medium text-vermilion">
                        Lý do ôn: {DUE_REASON_META[p.due_reason].label}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => speakChinese(item.hanzi)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-petal-line bg-rose-wash text-vermilion hover:bg-[#fae6ea]"
                    aria-label={`Nghe ${item.hanzi}`}
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 rounded-xl bg-blush-paper p-3 text-xs">
                  <p className="font-hanzi text-sm text-ink">{item.example_zh}</p>
                  <p className="mt-1 text-ink-muted">{item.example_vi}</p>
                </div>
                <p className="mt-2.5 text-[11px] leading-relaxed text-ink-muted">
                  {item.homophone_hint}
                </p>
              </article>
            );
          })}
          </div>
          {filtered.length > visibleCount && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 40)}
                className="rounded-xl border border-petal-strong bg-white px-5 py-2.5 text-sm font-semibold text-vermilion transition-colors hover:bg-rose-wash"
              >
                Xem thêm 40 từ ({filtered.length - visibleCount} từ còn lại)
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="lingo-card p-10 text-center text-sm text-ink-muted">
          Không tìm thấy từ vựng khớp bộ lọc hiện tại.
        </div>
      )}
    </main>
  );
}

