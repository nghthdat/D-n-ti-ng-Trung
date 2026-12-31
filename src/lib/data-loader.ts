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

async function fetchLocalHskVocab(): Promise<VocabItem[] | null> {
  try {
    const responses = await Promise.all(
      HSK_JSON_FILES.map((url) => fetch(url))
    );
    if (responses.some((r) => !r.ok)) return null;
    const chunks = (await Promise.all(
      responses.map((r) => r.json() as Promise<VocabItem[]>)
    )).flat();
    return chunks.length > 0 ? chunks : null;
  } catch {
    return null;
  }
}

/**
 * Thứ tự ưu tiên nguồn dữ liệu:
 * 1. Google Sheets CSV (nếu có biến môi trường NEXT_PUBLIC_*_CSV_URL)
 * 2. Dữ liệu HSK 1–6 (3.0) cục bộ trong /public/data/hsk/*.json + từ vựng ngành nghề mẫu
 * 3. Mock data an toàn trong src/data/mock-data.ts
 */
export async function loadLingoDataset(): Promise<LingoDataset> {
  const vocabUrl = process.env.NEXT_PUBLIC_VOCAB_CSV_URL?.trim();
  const tasksUrl = process.env.NEXT_PUBLIC_TASKS_CSV_URL?.trim();
  const examsUrl = process.env.NEXT_PUBLIC_EXAMS_CSV_URL?.trim();

  if (!vocabUrl && !tasksUrl && !examsUrl) {
    const localHsk = await fetchLocalHskVocab();
    if (localHsk) {
      const careerItems = VOCAB_BANK.filter((v) => v.track !== "hsk");
      return {
        vocabBank: [...localHsk, ...careerItems],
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

  const localHsk = !csvVocab ? await fetchLocalHskVocab() : null;
  const fallbackVocab = localHsk
    ? [...localHsk, ...VOCAB_BANK.filter((v) => v.track !== "hsk")]
    : VOCAB_BANK;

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
    source: csvVocab || csvTasks || csvExams ? "csv" : localHsk ? "hsk-json" : "mock",
  };
}
