"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { MOCK_EXAMS, PRACTICE_TASKS, VOCAB_BANK } from "@/data/mock-data";
import { loadLingoDataset } from "@/lib/data-loader";
import { getVocabForCategory } from "@/lib/tracks";
import {
  addDaysIso,
  applySrsRating,
  computeNextStreak,
  getTodayIso,
  isDueToday,
  type SrsRating,
} from "@/lib/srs";
import type {
  ActiveTrack,
  ErrorCategoryKey,
  GoalCategory,
  LingoPersistedState,
  MockExamItem,
  PracticeTask,
  UserSettings,
  VocabItem,
} from "@/types/lingo";

const STORAGE_KEY = "lingo_state_v3";

function emptyErrors(): Record<ErrorCategoryKey, number> {
  return { homophone: 0, wordOrder: 0, literalTranslation: 0 };
}

function createInitialState(): LingoPersistedState {
  const today = getTodayIso();
  const yesterday = addDaysIso(today, -1);

  return {
    activeTrack: { track: "hsk", category: "HSK2" },
    progressByVocabId: {
      // HSK 3.0 (ánh xạ đúng ID từ bảng HSK 1–2): 学习, 准备, 帮助, 妈妈/妈
      "hsk1-420": {
        vocab_id: "hsk1-420",
        status: "review",
        srs_interval_days: 1,
        next_review_date: today,
        forget_count: 1,
        typing_accuracy: 78,
        due_reason: "meaning",
      },
      "hsk1-486": {
        vocab_id: "hsk1-486",
        status: "mastered",
        srs_interval_days: 8,
        next_review_date: addDaysIso(today, 5),
        forget_count: 0,
        typing_accuracy: 95,
      },
      "hsk2-012": {
        vocab_id: "hsk2-012",
        status: "learning",
        srs_interval_days: 3,
        next_review_date: addDaysIso(today, 2),
        forget_count: 0,
        typing_accuracy: 86,
      },
      "hsk1-224": {
        vocab_id: "hsk1-224",
        status: "review",
        srs_interval_days: 1,
        next_review_date: today,
        forget_count: 2,
        typing_accuracy: 64,
        due_reason: "tone_homophone",
      },
      // Marketing & Sales: 2 / 8 từ đã học (25%, khớp 2 phiên Marketing, 1 từ cần ôn hôm nay)
      "mkt-001": {
        vocab_id: "mkt-001",
        status: "learning",
        srs_interval_days: 3,
        next_review_date: addDaysIso(today, 2),
        forget_count: 0,
        typing_accuracy: 84,
      },
      "mkt-005": {
        vocab_id: "mkt-005",
        status: "review",
        srs_interval_days: 1,
        next_review_date: today,
        forget_count: 1,
        typing_accuracy: 68,
        due_reason: "tone_homophone",
      },
    },
    streak: 7,
    lastStudyDate: yesterday,
    totalMinutesStudied: 58,
    sessionsCompleted: 6, // Tổng = 4 phiên HSK 2 + 2 phiên Marketing & Sales
    sessionsByCategory: {
      HSK2: 4,
      "marketing-sales": 2,
    },
    errorCounts: {
      homophone: 4,
      wordOrder: 2,
      literalTranslation: 1,
    },
    errorCountsByCategory: {
      HSK2: {
        homophone: 2,
        wordOrder: 1,
        literalTranslation: 1,
      },
      "marketing-sales": {
        homophone: 2,
        wordOrder: 1,
        literalTranslation: 0,
      },
    },
    masteredChunkIds: [],
    settings: {
      allowPlainPinyin: false, // Mặc định kiểm tra thanh điệu để tránh bỏ sót lỗi pǐnpái
      newWordsPerSession: 5,
      autoPlayAudio: true,
    },
    examHistory: [],
  };
}

interface LingoContextValue {
  hydrated: boolean;
  dataSource: "mock" | "hsk-json" | "csv";
  vocabBank: VocabItem[];
  practiceTasks: PracticeTask[];
  mockExams: MockExamItem[];
  state: LingoPersistedState;
  activeVocab: VocabItem[];
  activeTasks: PracticeTask[];
  activeSessionsCompleted: number;
  activeErrorCounts: Record<ErrorCategoryKey, number>;
  dueReviewVocab: VocabItem[];
  setActiveTrack: (next: ActiveTrack) => void;
  rateVocab: (vocabId: string, rating: SrsRating) => void;
  recordTypingAttempt: (vocabId: string, isCorrect: boolean, isHomophoneMistake?: boolean) => void;
  recordError: (key: ErrorCategoryKey) => void;
  completeSession: (minutesSpent: number) => void;
  recordExamResult: (examId: string, score: number, total: number, wrongVocabIds: string[]) => void;
  toggleChunkMastered: (chunkId: string) => void;
  updateSettings: (partial: Partial<UserSettings>) => void;
  resetDemoProgress: () => void;
}

const LingoContext = createContext<LingoContextValue | null>(null);

export function LingoProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<LingoPersistedState>(createInitialState);
  const [hydrated, setHydrated] = useState(false);
  const [vocabBank, setVocabBank] = useState<VocabItem[]>(VOCAB_BANK);
  const [practiceTasks, setPracticeTasks] = useState<PracticeTask[]>(PRACTICE_TASKS);
  const [mockExams, setMockExams] = useState<MockExamItem[]>(MOCK_EXAMS);
  const [dataSource, setDataSource] = useState<"mock" | "hsk-json" | "csv">("mock");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LingoPersistedState>;
        const base = createInitialState();
        setState({
          ...base,
          ...parsed,
          activeTrack: parsed.activeTrack ?? base.activeTrack,
          progressByVocabId: parsed.progressByVocabId ?? base.progressByVocabId,
          sessionsByCategory: {
            ...base.sessionsByCategory,
            ...(parsed.sessionsByCategory ?? {}),
          },
          errorCounts: { ...base.errorCounts, ...(parsed.errorCounts ?? {}) },
          errorCountsByCategory: {
            ...base.errorCountsByCategory,
            ...(parsed.errorCountsByCategory ?? {}),
          },
          masteredChunkIds: Array.isArray(parsed.masteredChunkIds)
            ? parsed.masteredChunkIds
            : [],
          settings: { ...base.settings, ...(parsed.settings ?? {}) },
          examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : [],
        });
      }
    } catch {
      // ignore corrupted storage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadLingoDataset().then((dataset) => {
      if (cancelled) return;
      setVocabBank(dataset.vocabBank);
      setPracticeTasks(dataset.practiceTasks);
      setMockExams(dataset.mockExams);
      setDataSource(dataset.source);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state, hydrated]);

  const setActiveTrack = useCallback((next: ActiveTrack) => {
    setState((prev) => ({ ...prev, activeTrack: next }));
  }, []);

  const incrementError = (
    prev: LingoPersistedState,
    key: ErrorCategoryKey,
    category?: GoalCategory
  ) => {
    const cat = category ?? prev.activeTrack.category;
    const prevCat = prev.errorCountsByCategory[cat] ?? emptyErrors();
    return {
      errorCounts: { ...prev.errorCounts, [key]: prev.errorCounts[key] + 1 },
      errorCountsByCategory: {
        ...prev.errorCountsByCategory,
        [cat]: { ...prevCat, [key]: prevCat[key] + 1 },
      },
    };
  };

  const rateVocab = useCallback((vocabId: string, rating: SrsRating) => {
    setState((prev) => {
      const updated = applySrsRating(
        prev.progressByVocabId[vocabId],
        vocabId,
        rating,
        rating === "again" ? "meaning" : undefined
      );
      const errPatch =
        rating === "again"
          ? incrementError(prev, "literalTranslation")
          : {};
      return {
        ...prev,
        ...errPatch,
        progressByVocabId: {
          ...prev.progressByVocabId,
          [vocabId]: updated,
        },
      };
    });
  }, []);

  const recordTypingAttempt = useCallback(
    (vocabId: string, isCorrect: boolean, isHomophoneMistake = false) => {
      setState((prev) => {
        const today = getTodayIso();
        const existing = prev.progressByVocabId[vocabId] ?? {
          vocab_id: vocabId,
          status: "learning" as const,
          srs_interval_days: 1,
          next_review_date: addDaysIso(today, 1),
          forget_count: 0,
          typing_accuracy: isCorrect ? 100 : 0,
        };
        const nextAccuracy = Math.round(
          existing.typing_accuracy > 0
            ? existing.typing_accuracy * 0.65 + (isCorrect ? 100 : 0) * 0.35
            : isCorrect
              ? 100
              : 35
        );
        const errPatch = isHomophoneMistake
          ? incrementError(prev, "homophone")
          : {};
        return {
          ...prev,
          ...errPatch,
          progressByVocabId: {
            ...prev.progressByVocabId,
            [vocabId]: {
              ...existing,
              status:
                !isCorrect && isHomophoneMistake
                  ? "review"
                  : existing.status === "new"
                    ? "learning"
                    : existing.status,
              next_review_date:
                !isCorrect && isHomophoneMistake ? today : existing.next_review_date,
              due_reason:
                !isCorrect && isHomophoneMistake ? "tone_homophone" : existing.due_reason,
              typing_accuracy: nextAccuracy,
            },
          },
        };
      });
    },
    []
  );

  const recordError = useCallback((key: ErrorCategoryKey) => {
    setState((prev) => ({
      ...prev,
      ...incrementError(prev, key),
    }));
  }, []);

  const completeSession = useCallback((minutesSpent: number) => {
    setState((prev) => {
      const today = getTodayIso();
      const cat = prev.activeTrack.category;
      const prevCatSessions = prev.sessionsByCategory[cat] ?? 0;
      return {
        ...prev,
        streak: computeNextStreak(prev.streak, prev.lastStudyDate),
        lastStudyDate: today,
        sessionsCompleted: prev.sessionsCompleted + 1,
        sessionsByCategory: {
          ...prev.sessionsByCategory,
          [cat]: prevCatSessions + 1,
        },
        totalMinutesStudied: prev.totalMinutesStudied + Math.max(1, Math.round(minutesSpent)),
      };
    });
  }, []);

  const recordExamResult = useCallback(
    (examId: string, score: number, total: number, wrongVocabIds: string[]) => {
      setState((prev) => {
        const today = getTodayIso();
        const nextProgress = { ...prev.progressByVocabId };
        wrongVocabIds.forEach((vid) => {
          nextProgress[vid] = applySrsRating(nextProgress[vid], vid, "again", "exam_wrong");
        });
        return {
          ...prev,
          progressByVocabId: nextProgress,
          streak: computeNextStreak(prev.streak, prev.lastStudyDate),
          lastStudyDate: today,
          examHistory: [
            { examId, date: today, score, total },
            ...prev.examHistory.slice(0, 19),
          ],
        };
      });
    },
    []
  );

  const toggleChunkMastered = useCallback((chunkId: string) => {
    setState((prev) => {
      const exists = prev.masteredChunkIds.includes(chunkId);
      return {
        ...prev,
        masteredChunkIds: exists
          ? prev.masteredChunkIds.filter((id) => id !== chunkId)
          : [...prev.masteredChunkIds, chunkId],
      };
    });
  }, []);

  const updateSettings = useCallback((partial: Partial<UserSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  }, []);

  const resetDemoProgress = useCallback(() => {
    const fresh = createInitialState();
    setState(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
  }, []);

  const activeVocab = useMemo(
    () => getVocabForCategory(vocabBank, state.activeTrack.category),
    [vocabBank, state.activeTrack.category]
  );

  const activeTasks = useMemo(
    () => practiceTasks.filter((t) => t.category === state.activeTrack.category),
    [practiceTasks, state.activeTrack.category]
  );

  const activeSessionsCompleted = useMemo(
    () => state.sessionsByCategory[state.activeTrack.category] ?? 0,
    [state.sessionsByCategory, state.activeTrack.category]
  );

  const activeErrorCounts = useMemo(
    () => state.errorCountsByCategory[state.activeTrack.category] ?? emptyErrors(),
    [state.errorCountsByCategory, state.activeTrack.category]
  );

  const dueReviewVocab = useMemo(
    () => vocabBank.filter((v) => isDueToday(state.progressByVocabId[v.id])),
    [vocabBank, state.progressByVocabId]
  );

  const value = useMemo<LingoContextValue>(
    () => ({
      hydrated,
      dataSource,
      vocabBank,
      practiceTasks,
      mockExams,
      state,
      activeVocab,
      activeTasks,
      activeSessionsCompleted,
      activeErrorCounts,
      dueReviewVocab,
      setActiveTrack,
      rateVocab,
      recordTypingAttempt,
      recordError,
      completeSession,
      recordExamResult,
      toggleChunkMastered,
      updateSettings,
      resetDemoProgress,
    }),
    [
      hydrated,
      dataSource,
      vocabBank,
      practiceTasks,
      mockExams,
      state,
      activeVocab,
      activeTasks,
      activeSessionsCompleted,
      activeErrorCounts,
      dueReviewVocab,
      setActiveTrack,
      rateVocab,
      recordTypingAttempt,
      recordError,
      completeSession,
      recordExamResult,
      toggleChunkMastered,
      updateSettings,
      resetDemoProgress,
    ]
  );

  return <LingoContext.Provider value={value}>{children}</LingoContext.Provider>;
}

export function useLingo(): LingoContextValue {
  const ctx = useContext(LingoContext);
  if (!ctx) throw new Error("useLingo must be used inside LingoProvider");
  return ctx;
}
