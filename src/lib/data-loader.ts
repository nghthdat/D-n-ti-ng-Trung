import { MOCK_EXAMS, PRACTICE_TASKS, VOCAB_BANK } from "@/data/mock-data";
import { parseCsvToObjects } from "@/lib/csv";
import type { MockExamItem, PracticeTask, VocabItem } from "@/types/lingo";

export interface LingoDataset {
  vocabBank: VocabItem[];
  practiceTasks: PracticeTask[];
  mockExams: MockExamItem[];
  source: "mock" | "csv";
}

async function fetchCsv<T extends Record<string, unknown>>(url: string): Promise<T[] | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const text = await res.text();
    const parsed = parseCsvToObjects<T>(text);
    return parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Tự động đọc dữ liệu từ Google Sheets CSV nếu các biến môi trường đã được thiết lập.
 * Nếu để trống hoặc tải lỗi, tự động rơi về mock data an toàn.
 */
export async function loadLingoDataset(): Promise<LingoDataset> {
  const vocabUrl = process.env.NEXT_PUBLIC_VOCAB_CSV_URL?.trim();
  const tasksUrl = process.env.NEXT_PUBLIC_TASKS_CSV_URL?.trim();
  const examsUrl = process.env.NEXT_PUBLIC_EXAMS_CSV_URL?.trim();

  if (!vocabUrl && !tasksUrl && !examsUrl) {
    return {
      vocabBank: VOCAB_BANK,
      practiceTasks: PRACTICE_TASKS,
      mockExams: MOCK_EXAMS,
      source: "mock",
    };
  }

  const [csvVocab, csvTasks, csvExams] = await Promise.all([
    vocabUrl ? fetchCsv<Record<string, unknown>>(vocabUrl) : Promise.resolve(null),
    tasksUrl ? fetchCsv<Record<string, unknown>>(tasksUrl) : Promise.resolve(null),
    examsUrl ? fetchCsv<Record<string, unknown>>(examsUrl) : Promise.resolve(null),
  ]);

  const vocabBank: VocabItem[] = csvVocab
    ? (csvVocab as unknown as VocabItem[]).filter((v) => v.id && v.hanzi)
    : VOCAB_BANK;

  const practiceTasks: PracticeTask[] = csvTasks
    ? (csvTasks as unknown as PracticeTask[]).filter((t) => t.task_id && t.prompt_text)
    : PRACTICE_TASKS;

  const mockExams: MockExamItem[] = csvExams
    ? csvExams
        .map((e) => ({
          ...(e as unknown as MockExamItem),
          question_no: Number(e.question_no) || 1,
        }))
        .filter((e) => e.exam_id && e.question_text)
    : MOCK_EXAMS;

  return {
    vocabBank: vocabBank.length ? vocabBank : VOCAB_BANK,
    practiceTasks: practiceTasks.length ? practiceTasks : PRACTICE_TASKS,
    mockExams: mockExams.length ? mockExams : MOCK_EXAMS,
    source: csvVocab || csvTasks || csvExams ? "csv" : "mock",
  };
}

