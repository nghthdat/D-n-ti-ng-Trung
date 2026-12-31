import { MOCK_EXAMS, PRACTICE_TASKS, VOCAB_BANK } from "@/data/mock-data";
import { parseCsvToObjects } from "@/lib/csv";
import type { MockExamItem, PracticeTask, VocabItem } from "@/types/lingo";

export interface LingoDataset {
  vocabBank: VocabItem[];
  practiceTasks: PracticeTask[];
  mockExams: MockExamItem[];
  source: "mock" | "hsk-json" | "csv";
}

const HSK_JSON_FILES = [
  "/data/hsk/hsk1.json",
  "/data/hsk/hsk2.json",
  "/data/hsk/hsk3.json",
  "/data/hsk/hsk4.json",
  "/data/hsk/hsk5.json",
  "/data/hsk/hsk6.json",
];

const OFFICE_COMMON_JSON = "/data/career/office-common.json";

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

async function fetchLocalVocab(): Promise<VocabItem[] | null> {
  try {
    const [hskResponses, officeRes] = await Promise.all([
      Promise.all(HSK_JSON_FILES.map((url) => fetch(url))),
      fetch(OFFICE_COMMON_JSON),
    ]);
    const hskChunks = hskResponses.every((r) => r.ok)
      ? (await Promise.all(hskResponses.map((r) => r.json() as Promise<VocabItem[]>))).flat()
      : [];
    const officeItems = officeRes.ok
      ? ((await officeRes.json()) as VocabItem[])
      : [];

    if (!hskChunks.length && !officeItems.length) return null;

    const hskVocab = hskChunks.length
      ? hskChunks
      : VOCAB_BANK.filter((v) => v.track === "hsk");
    const careerDirect = VOCAB_BANK.filter((v) => v.track !== "hsk");

    return [...hskVocab, ...careerDirect, ...officeItems];
  } catch {
    return null;
  }
}

/**
 * Thứ tự ưu tiên nguồn dữ liệu:
 * 1. Google Sheets CSV (nếu có biến môi trường NEXT_PUBLIC_*_CSV_URL)
 * 2. Dữ liệu HSK 1–6 (3.0) + từ vựng văn phòng dùng chung cho 8 ngành nghề trong /public/data/
 * 3. Mock data an toàn trong src/data/mock-data.ts
 */
export async function loadLingoDataset(): Promise<LingoDataset> {
  const vocabUrl = process.env.NEXT_PUBLIC_VOCAB_CSV_URL?.trim();
  const tasksUrl = process.env.NEXT_PUBLIC_TASKS_CSV_URL?.trim();
  const examsUrl = process.env.NEXT_PUBLIC_EXAMS_CSV_URL?.trim();

  if (!vocabUrl && !tasksUrl && !examsUrl) {
    const localVocab = await fetchLocalVocab();
    if (localVocab) {
      return {
        vocabBank: localVocab,
        practiceTasks: PRACTICE_TASKS,
        mockExams: MOCK_EXAMS,
        source: "hsk-json",
      };
    }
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

  const localVocab = !csvVocab ? await fetchLocalVocab() : null;
  const fallbackVocab = localVocab ?? VOCAB_BANK;

  const vocabBank: VocabItem[] = csvVocab
    ? (csvVocab as unknown as VocabItem[]).filter((v) => v.id && v.hanzi)
    : fallbackVocab;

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
    vocabBank: vocabBank.length ? vocabBank : fallbackVocab,
    practiceTasks: practiceTasks.length ? practiceTasks : PRACTICE_TASKS,
    mockExams: mockExams.length ? mockExams : MOCK_EXAMS,
    source: csvVocab || csvTasks || csvExams ? "csv" : localVocab ? "hsk-json" : "mock",
  };
}
