"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BookOpen,
  Briefcase,
  ChevronDown,
  Flame,
  GraduationCap,
  Home,
  Keyboard,
  LayoutGrid,
  RotateCcw,
  Settings,
  X,
} from "lucide-react";
import { useLingo } from "@/components/LingoProvider";
import { DUE_REASON_META } from "@/lib/srs";
import { CAREER_OPTIONS, getTrackOption, getVocabForCategory, HSK_OPTIONS } from "@/lib/tracks";
import type { GoalCategory, TrackType } from "@/types/lingo";

const NAV_ITEMS = [
  { href: "/", label: "Trang chủ", icon: Home },
  { href: "/topics", label: "Kho chủ đề", icon: LayoutGrid },
  { href: "/typing", label: "Luyện gõ", icon: Keyboard },
  { href: "/vocab", label: "Sổ tay", icon: BookOpen },
];

export function AppHeader() {
  const pathname = usePathname();
  const {
    state,
    vocabBank,
    dueReviewVocab,
    dataSource,
    setActiveTrack,
    updateSettings,
    resetDemoProgress,
  } = useLingo();

  const [trackOpen, setTrackOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [switcherTab, setSwitcherTab] = useState<TrackType>(state.activeTrack.track);

  const trackRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSwitcherTab(state.activeTrack.track);
  }, [state.activeTrack.track]);

  // Close popovers on outside click / Escape
  useEffect(() => {
    function handlePointer(e: MouseEvent) {
      if (trackRef.current && !trackRef.current.contains(e.target as Node)) {
        setTrackOpen(false);
      }
      if (rightRef.current && !rightRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
        setSettingsOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setTrackOpen(false);
        setNotifOpen(false);
        setSettingsOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  // Hide global header in Focus Mode (/session)
  if (pathname?.startsWith("/session")) {
    return null;
  }

  const activeOption = getTrackOption(state.activeTrack.category);

  function getCategoryCount(category: GoalCategory) {
    const items = getVocabForCategory(vocabBank, category);
    const learned = items.filter((v) => {
      const p = state.progressByVocabId[v.id];
      return p && p.status !== "new";
    }).length;
    return { total: items.length, learned };
  }

  function handleSelectTrack(track: TrackType, category: GoalCategory) {
    setActiveTrack({ track, category });
    setTrackOpen(false);
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-petal-line bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-3 px-4 md:px-6">
          {/* LEFT: Logo + 2-level Track Switcher */}
          <div ref={trackRef} className="relative flex min-w-0 items-center gap-2.5 md:gap-3">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2 rounded-xl pr-1 transition-opacity hover:opacity-85"
              aria-label="Lingo - Về trang chủ"
            >
              <span className="font-hanzi flex h-9 w-9 items-center justify-center rounded-xl bg-vermilion text-lg font-bold text-white">
                中
              </span>
              <span className="text-[17px] font-bold tracking-tight text-ink">
                Lingo
              </span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setTrackOpen((v) => !v);
                setNotifOpen(false);
                setSettingsOpen(false);
              }}
              aria-expanded={trackOpen}
              aria-haspopup="dialog"
              className="flex min-w-0 items-center gap-1.5 rounded-full border border-petal-line bg-rose-wash px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:border-petal-strong hover:bg-[#fae6ea]"
            >
              <span className="truncate">{activeOption.shortLabel}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-vermilion transition-transform duration-150 ${
                  trackOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {/* 2-Level Track Switcher Popover */}
            {trackOpen && (
              <div
                role="dialog"
                aria-label="Chọn mục tiêu học tập"
                className="absolute left-0 top-[calc(100%+10px)] z-50 w-[min(92vw,420px)] rounded-2xl border border-petal-line bg-white p-3 shadow-[0_12px_36px_rgba(31,41,55,0.08)]"
              >
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-ink-muted">
                    Chọn mục tiêu học tập
                  </span>
                  <button
                    type="button"
                    onClick={() => setTrackOpen(false)}
                    className="rounded-lg p-1 text-ink-muted hover:bg-rose-wash hover:text-ink"
                    aria-label="Đóng"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* 2 Tabs */}
                <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-rose-wash p-1">
                  <button
                    type="button"
                    onClick={() => setSwitcherTab("hsk")}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition-colors ${
                      switcherTab === "hsk"
                        ? "bg-white text-vermilion shadow-xs"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    <GraduationCap className="h-4 w-4" />
                    Luyện thi HSK
                  </button>
                  <button
                    type="button"
                    onClick={() => setSwitcherTab("career")}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition-colors ${
                      switcherTab === "career"
                        ? "bg-white text-vermilion shadow-xs"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    <Briefcase className="h-4 w-4" />
                    Ngành nghề
                  </button>
                </div>

                {/* Tab Content */}
                {switcherTab === "hsk" ? (
                  <div className="grid grid-cols-2 gap-2">
                    {HSK_OPTIONS.map((opt) => {
                      const stats = getCategoryCount(opt.category);
                      const isSelected = state.activeTrack.category === opt.category;
                      const pct = stats.total > 0 ? Math.round((stats.learned / stats.total) * 100) : 0;
                      return (
                        <button
                          key={opt.category}
                          type="button"
                          onClick={() => handleSelectTrack("hsk", opt.category)}
                          className={`group flex flex-col items-start rounded-xl border p-3 text-left transition-colors ${
                            isSelected
                              ? "border-vermilion bg-rose-wash"
                              : "border-petal-line bg-white hover:border-petal-strong hover:bg-blush-paper"
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span
                              className={`text-sm font-bold ${
                                isSelected ? "text-vermilion" : "text-ink"
                              }`}
                            >
                              {opt.label}
                            </span>
                            {stats.total > 0 && (
                              <span className="rounded-full bg-white px-1.5 py-0.5 text-[11px] font-medium text-vermilion border border-petal-line">
                                {stats.total} từ
                              </span>
                            )}
                          </div>
                          <span className="mt-0.5 line-clamp-1 text-xs text-ink-muted">
                            {opt.subtitle}
                          </span>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-petal-line/60">
                            <div
                              className="h-full rounded-full bg-vermilion transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    {CAREER_OPTIONS.map((opt) => {
                      const stats = getCategoryCount(opt.category);
                      const isSelected = state.activeTrack.category === opt.category;
                      return (
                        <button
                          key={opt.category}
                          type="button"
                          onClick={() => handleSelectTrack("career", opt.category)}
                          className={`flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-colors ${
                            isSelected
                              ? "border-vermilion bg-rose-wash"
                              : "border-petal-line bg-white hover:border-petal-strong hover:bg-blush-paper"
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-1">
                            <span
                              className={`truncate text-sm font-semibold ${
                                isSelected ? "text-vermilion" : "text-ink"
                              }`}
                            >
                              {opt.label}
                            </span>
                            {stats.total > 0 && (
                              <span className="shrink-0 rounded-full bg-white px-1.5 py-0.5 text-[10px] font-semibold text-vermilion border border-petal-line">
                                {stats.total} từ
                              </span>
                            )}
                          </div>
                          <span className="mt-0.5 line-clamp-1 text-[11px] text-ink-muted">
                            {opt.subtitle}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* CENTER: 4 Navigation Tabs (Desktop) */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden items-center gap-1 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-rose-wash font-semibold text-vermilion"
                      : "text-ink-muted hover:bg-rose-wash/60 hover:text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* RIGHT: Streak, Notifications, Settings */}
          <div ref={rightRef} className="relative flex shrink-0 items-center gap-1.5 md:gap-2">
            <div
              className="flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-sm font-bold text-amber-800 tabular-nums"
              title="Chuỗi ngày học liên tiếp"
            >
              <Flame className="h-4 w-4 text-amber-600" />
              <span>{state.streak}</span>
            </div>

            {/* Notification Bell (Desktop + Tablet) */}
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setSettingsOpen(false);
                setTrackOpen(false);
              }}
              aria-label="Thông báo ôn tập SRS"
              className="relative hidden h-9 w-9 items-center justify-center rounded-full border border-petal-line bg-white text-ink-muted transition-colors hover:bg-rose-wash hover:text-ink sm:flex"
            >
              <Bell className="h-4 w-4" />
              {dueReviewVocab.length > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-vermilion" />
              )}
            </button>

            {/* Quick Settings */}
            <button
              type="button"
              onClick={() => {
                setSettingsOpen((v) => !v);
                setNotifOpen(false);
                setTrackOpen(false);
              }}
              aria-label="Cài đặt nhanh"
              className="hidden h-9 w-9 items-center justify-center rounded-full border border-petal-line bg-white text-ink-muted transition-colors hover:bg-rose-wash hover:text-ink sm:flex"
            >
              <Settings className="h-4 w-4" />
            </button>

            {/* Notifications Popover */}
            {notifOpen && (
              <div className="absolute right-0 top-[calc(100%+10px)] z-50 w-72 rounded-2xl border border-petal-line bg-white p-4 shadow-[0_12px_36px_rgba(31,41,55,0.08)]">
                <p className="text-sm font-bold text-ink">Nhắc ôn tập hôm nay</p>
                {dueReviewVocab.length > 0 ? (
                  <>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                      Bạn có <strong className="text-vermilion">{dueReviewVocab.length} từ</strong> đến hạn ôn lại theo thuật toán lặp lại ngắt quãng (SRS).
                    </p>
                    <div className="mt-3 space-y-1.5">
                      {dueReviewVocab.slice(0, 5).map((v) => {
                        const p = state.progressByVocabId[v.id];
                        const reason = p?.due_reason ?? "scheduled";
                        return (
                          <div
                            key={v.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-petal-line bg-rose-wash px-2.5 py-1.5 text-xs"
                          >
                            <span className="font-hanzi font-semibold text-ink">
                              {v.hanzi}{" "}
                              <span className="font-sans font-normal text-ink-muted">
                                ({v.pinyin_tone})
                              </span>
                            </span>
                            <span className="text-[10px] font-medium text-vermilion">
                              {DUE_REASON_META[reason].label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <Link
                      href="/session"
                      onClick={() => setNotifOpen(false)}
                      className="mt-3.5 block w-full rounded-xl bg-vermilion py-2 text-center text-sm font-semibold text-white transition-colors hover:bg-vermilion-dark"
                    >
                      Ôn ngay trong 10 phút
                    </Link>
                  </>
                ) : (
                  <p className="mt-1.5 text-xs text-ink-muted">
                    Tất cả từ đến hạn đã được ôn xong. Hãy học thêm từ mới nhé.
                  </p>
                )}
              </div>
            )}

            {/* Quick Settings Popover */}
            {settingsOpen && (
              <div className="absolute right-0 top-[calc(100%+10px)] z-50 w-80 rounded-2xl border border-petal-line bg-white p-4 shadow-[0_12px_36px_rgba(31,41,55,0.08)]">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-ink">Cài đặt phiên học</p>
                  <span className="rounded-full bg-rose-wash px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                    Nguồn: {dataSource === "csv" ? "Google Sheets CSV" : "Mock data"}
                  </span>
                </div>

                <div className="mt-3.5 space-y-3 text-sm">
                  <label className="flex cursor-pointer items-center justify-between gap-3">
                    <span className="text-ink">Cho phép gõ Pinyin không dấu</span>
                    <input
                      type="checkbox"
                      checked={state.settings.allowPlainPinyin}
                      onChange={(e) =>
                        updateSettings({ allowPlainPinyin: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#d93848]"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center justify-between gap-3">
                    <span className="text-ink">Tự phát audio (zh-CN)</span>
                    <input
                      type="checkbox"
                      checked={state.settings.autoPlayAudio}
                      onChange={(e) =>
                        updateSettings({ autoPlayAudio: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#d93848]"
                    />
                  </label>

                  <div className="pt-1">
                    <span className="block text-xs font-medium text-ink-muted">
                      Số từ mới mỗi phiên 10 phút
                    </span>
                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      {([3, 5, 10] as const).map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => updateSettings({ newWordsPerSession: n })}
                          className={`rounded-xl border py-1.5 text-sm font-semibold transition-colors ${
                            state.settings.newWordsPerSession === n
                              ? "border-vermilion bg-rose-wash text-vermilion"
                              : "border-petal-line text-ink-muted hover:text-ink"
                          }`}
                        >
                          {n} từ
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 border-t border-petal-line pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      resetDemoProgress();
                      setSettingsOpen(false);
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-petal-line py-2 text-xs font-semibold text-ink-muted transition-colors hover:bg-rose-wash hover:text-ink"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Đặt lại tiến độ mẫu (localStorage)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation (< 768px) */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-petal-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
      >
        <div className="grid grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
                  isActive ? "text-vermilion font-semibold" : "text-ink-muted"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}

