"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Layers, Snail, Volume2 } from "lucide-react";
import { useLingo } from "@/components/LingoProvider";
import { CHUNKING_ITEMS } from "@/data/mock-data";
import { speakChinese, speakChineseSlow } from "@/lib/speech";
import type { ChunkItem } from "@/types/lingo";

const SITUATIONS: { key: ChunkItem["situation"]; label: string; desc: string }[] = [
  { key: "kpi", label: "Báo cáo KPI", desc: "Nói trọn cụm số liệu và hành động gửi nhóm." },
  { key: "closing", label: "Chốt đơn", desc: "Phản hồi khách mềm mại, chuyên nghiệp." },
  { key: "budget", label: "Xin duyệt ngân sách", desc: "Dùng đúng cụm nội bộ khi trình sếp." },
];

export default function ChunkingPage() {
  const { state, toggleChunkMastered } = useLingo();
  const [activeSit, setActiveSit] = useState<ChunkItem["situation"]>("kpi");

  const items = CHUNKING_ITEMS.filter((c) => c.situation === activeSit);
  const masteredCount = CHUNKING_ITEMS.filter((c) =>
    state.masteredChunkIds.includes(c.id)
  ).length;

  return (
    <main className="mx-auto max-w-[900px] space-y-6 px-4 pb-24 pt-6 md:px-6 md:pb-12 md:pt-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-semibold text-vermilion hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Về Trang chủ
          </Link>
          <h1 className="mt-2 flex items-center gap-2 text-2xl font-bold tracking-tight text-ink">
            <Layers className="h-6 w-6 text-vermilion" />
            Luyện cụm cố định (Không dịch từng từ)
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Trị lỗi ghép nghĩa tiếng Việt sang tiếng Trung bằng cách nhớ nguyên khối theo tình huống Marketing & Sales.
          </p>
        </div>

        <span className="rounded-full border border-petal-line bg-rose-wash px-3.5 py-1.5 text-xs font-bold text-vermilion tabular-nums">
          Đã nhớ {masteredCount} / {CHUNKING_ITEMS.length} cụm
        </span>
      </div>

      {/* 3 situation tabs */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {SITUATIONS.map((sit) => {
          const isActive = activeSit === sit.key;
          return (
            <button
              key={sit.key}
              type="button"
              onClick={() => setActiveSit(sit.key)}
              className={`rounded-2xl border p-4 text-left transition-colors ${
                isActive
                  ? "border-vermilion bg-rose-wash"
                  : "border-petal-line bg-white hover:border-petal-strong hover:bg-blush-paper"
              }`}
            >
              <p className={`text-sm font-bold ${isActive ? "text-vermilion" : "text-ink"}`}>
                {sit.label}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">{sit.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Chunk cards */}
      <div className="space-y-4">
        {items.map((item) => {
          const isMastered = state.masteredChunkIds.includes(item.id);
          return (
            <article key={item.id} className="lingo-card p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-hanzi text-2xl font-bold text-ink">
                    {item.chunk_zh}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-vermilion">
                    {item.pinyin}
                  </p>
                  <p className="mt-1 text-base font-bold text-ink">
                    {item.meaning_vi}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => speakChinese(item.chunk_zh)}
                    className="inline-flex items-center gap-1 rounded-xl border border-petal-line bg-rose-wash px-3 py-2 text-xs font-semibold text-vermilion hover:bg-[#fae6ea]"
                  >
                    <Volume2 className="h-4 w-4" />
                    Nghe cụm
                  </button>
                  <button
                    type="button"
                    onClick={() => speakChineseSlow(item.chunk_zh)}
                    className="inline-flex items-center gap-1 rounded-xl border border-petal-line bg-white px-3 py-2 text-xs font-semibold text-ink hover:bg-rose-wash"
                  >
                    <Snail className="h-4 w-4 text-vermilion" />
                    Chậm
                  </button>
                </div>
              </div>

              <div className="mt-4 rounded-2xl border border-petal-line bg-blush-paper p-3.5 text-xs leading-relaxed text-ink">
                <strong className="text-vermilion">Tránh dịch từng từ:</strong>{" "}
                {item.literal_trap_vi}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-rose-wash px-4 py-3">
                <div>
                  <p className="font-hanzi text-sm font-medium text-ink">
                    {item.example_zh}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">{item.example_vi}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleChunkMastered(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                    isMastered
                      ? "bg-emerald-700 text-white hover:bg-emerald-800"
                      : "border border-petal-strong bg-white text-ink hover:border-vermilion"
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {isMastered ? "Đã nhớ cụm này" : "Đánh dấu đã nhớ"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}

