"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Briefcase, ClipboardCheck, GraduationCap, Play, Volume2 } from "lucide-react";
import { useLingo } from "@/components/LingoProvider";
import { speakChinese } from "@/lib/speech";
import { CAREER_OPTIONS, getTrackOption, getVocabForCategory, HSK_OPTIONS } from "@/lib/tracks";
import type { GoalCategory, TrackType } from "@/types/lingo";

export default function TopicsPage() {
  const { state, vocabBank, activeVocab, setActiveTrack } = useLingo();
  const [tab, setTab] = useState<TrackType>(state.activeTrack.track);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const trackOption = getTrackOption(state.activeTrack.category);

  const groupedBySub = useMemo(() => {
    const map = new Map<string, typeof activeVocab>();
    activeVocab.forEach((word) => {
      const list = map.get(word.sub_category) ?? [];
      list.push(word);
      map.set(word.sub_category, list);
    });
    return Array.from(map.entries());
  }, [activeVocab]);

  const options = tab === "hsk" ? HSK_OPTIONS : CAREER_OPTIONS;

  function countFor(cat: GoalCategory) {
    return getVocabForCategory(vocabBank, cat).length;
  }

  return (
    <main className="mx-auto max-w-[1120px] space-y-6 px-4 pb-24 pt-6 md:px-6 md:pb-12 md:pt-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Kho chủ đề</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Chọn lộ trình HSK 1–6 hoặc 8 nhóm ngành nghề để cập nhật toàn bộ bài học trên Trang chủ.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-rose-wash p-1">
          <button
            type="button"
            onClick={() => setTab("hsk")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              tab === "hsk"
                ? "bg-white text-vermilion shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            HSK 1–6
          </button>
          <button
            type="button"
            onClick={() => setTab("career")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              tab === "career"
                ? "bg-white text-vermilion shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <Briefcase className="h-4 w-4" />
            8 Ngành nghề
          </button>
        </div>
      </div>

      {/* Track selector cards */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {options.map((opt) => {
          const isSelected = state.activeTrack.category === opt.category;
          const total = countFor(opt.category);
          return (
            <button
              key={opt.category}
              type="button"
              onClick={() => {
                setActiveTrack({ track: tab, category: opt.category });
                setExpandedGroups({});
              }}
              className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-colors ${
                isSelected
                  ? "border-vermilion bg-rose-wash"
                  : "border-petal-line bg-white hover:border-petal-strong hover:bg-blush-paper"
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="font-hanzi flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-petal-line text-lg font-bold text-vermilion">
                  {opt.sealChar}
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-ink-muted border border-petal-line">
                  {total > 0 ? `${total.toLocaleString("vi-VN")} từ` : "Sắp nạp CSV"}
                </span>
              </div>
              <p className="mt-3 text-sm font-bold text-ink">{opt.label}</p>
              <p className="mt-0.5 text-xs text-ink-muted">{opt.subtitle}</p>
            </button>
          );
        })}
      </section>

      {/* Active Track Sub-categories */}
      <section className="lingo-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">
              Nội dung đang chọn: {trackOption.label}
            </h2>
            <p className="text-xs text-ink-muted">
              {activeVocab.length > 0
                ? `${activeVocab.length} từ vựng chia theo ${groupedBySub.length} chủ đề con.`
                : "Mục tiêu này chưa có mock data. Bạn có thể thay bằng link CSV từ Google Sheets trong .env.local."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {state.activeTrack.track === "hsk" && (
              <Link
                href="/exams"
                className="inline-flex items-center gap-1.5 rounded-xl border border-petal-strong bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-rose-wash"
              >
                <ClipboardCheck className="h-4 w-4 text-vermilion" />
                Luyện thi HSK
              </Link>
            )}
            <Link
              href="/session"
              className="inline-flex items-center gap-1.5 rounded-xl bg-vermilion px-4 py-2 text-sm font-semibold text-white hover:bg-vermilion-dark"
            >
              <Play className="h-4 w-4 fill-current" />
              Học phiên 10 phút
            </Link>
          </div>
        </div>

        {groupedBySub.length > 0 && (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {groupedBySub.map(([subName, items]) => {
              const isExpanded = Boolean(expandedGroups[subName]);
              const shownItems = isExpanded ? items : items.slice(0, 12);
              return (
              <div
                key={subName}
                className="rounded-2xl border border-petal-line bg-blush-paper p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-ink">{subName}</p>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-ink-muted border border-petal-line">
                    {items.length} từ
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {shownItems.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-white px-3.5 py-2.5 border border-petal-line/70"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="font-hanzi text-base font-bold text-ink">
                            {w.hanzi}
                          </span>
                          <span className="text-xs font-medium text-vermilion">
                            {w.pinyin_tone}
                          </span>
                          {w.sharedWithCareer && w.category !== state.activeTrack.category && (
                            <span className="rounded bg-rose-wash px-1.5 py-0.5 text-[10px] font-medium text-vermilion">
                              Văn phòng chung
                            </span>
                          )}
                          {w.han_viet && (
                            <span className="text-[11px] text-ink-muted">
                              HV: {w.han_viet}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-ink-muted">{w.meaning_vi}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakChinese(w.hanzi)}
                        className="shrink-0 rounded-full border border-petal-line p-2 text-vermilion hover:bg-rose-wash"
                        aria-label={`Nghe ${w.hanzi}`}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                {items.length > 12 && (
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedGroups((prev) => ({ ...prev, [subName]: !prev[subName] }))
                    }
                    className="mt-3 w-full rounded-xl border border-petal-line bg-white py-2 text-xs font-semibold text-vermilion transition-colors hover:bg-rose-wash"
                  >
                    {isExpanded
                      ? "Thu gọn"
                      : `Xem tất cả ${items.length} từ (${items.length - 12} từ nữa)`}
                  </button>
                )}
              </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

