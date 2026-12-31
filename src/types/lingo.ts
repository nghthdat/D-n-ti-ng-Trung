export type TrackType = "hsk" | "career";

export type HskCategory = "HSK1" | "HSK2" | "HSK3" | "HSK4" | "HSK5" | "HSK6";

export type CareerCategory =
  | "thuong-mai-xnk"
  | "logistics"
  | "marketing-sales"
  | "van-phong-hr"
  | "san-xuat-ky-thuat"
  | "it"
  | "tai-chinh-ke-toan"
  | "du-lich-ks";

export type GoalCategory = HskCategory | CareerCategory;

export interface ActiveTrack {
  track: TrackType;
  category: GoalCategory;
}

export interface TrackOption {
  category: GoalCategory;
  label: string;
  shortLabel: string;
  subtitle: string;
  sealChar: string;
  examDateHint?: string;
}

export interface HomophoneContrast {
  pairLabel: string;
  wrongZh: string;
  rightZh: string;
  noteVi: string;
}

export interface VocabItem {
  id: string;
  track: TrackType;
  category: GoalCategory;
  sharedWithCareer?: boolean;
  sub_category: string;
  hanzi: string;
  han_viet?: string;
  pinyin_tone: string;
  pinyin_plain: string;
  meaning_vi: string;
  pos: string;
  example_zh: string;
  example_pinyin?: string;
  example_vi: string;
  cloze_zh: string;
  homophone_hint: string;
  homophone_contrast?: HomophoneContrast;
}

export type PracticeTaskType = "sentence_builder" | "mcq" | "writing" | "roleplay";

export interface RoleplayScore {
  naturalness: number; // 1..5
  politeness: number; // 1..5
  marketingFit: number; // 1..5
}

export interface RoleplayOption {
  label: string;
  replyZh: string;
  replyPinyin: string;
  replyVi: string;
  feedback: string;
  scores?: RoleplayScore;
}

export interface PracticeTask {
  task_id: string;
  track: TrackType;
  category: GoalCategory;
  task_type: PracticeTaskType;
  target_vocab_id: string;
  prompt_text: string;
  options_json: string;
  answer_key: string;
  explanation_vi: string;
  answer_pinyin?: string;
}

export type ExamMode = "drill" | "mini" | "full";
export type ExamSection = "listening" | "reading" | "writing";

export interface MockExamItem {
  exam_id: string;
  level: HskCategory;
  exam_mode: ExamMode;
  section: ExamSection;
  question_no: number;
  audio_url: string;
  question_text: string;
  options_json: string;
  correct_answer: string;
  explanation_vi: string;
  related_vocab_id: string;
}

export type SrsStatus = "new" | "learning" | "review" | "mastered";

export type DueReason =
  | "tone_homophone"
  | "meaning"
  | "exam_wrong"
  | "scheduled";

export interface UserProgressItem {
  vocab_id: string;
  status: SrsStatus;
  srs_interval_days: number;
  next_review_date: string; // YYYY-MM-DD
  forget_count: number;
  typing_accuracy: number; // 0..100
  due_reason?: DueReason;
}

export type ErrorCategoryKey = "homophone" | "wordOrder" | "literalTranslation";

export interface UserSettings {
  allowPlainPinyin: boolean;
  newWordsPerSession: 3 | 5 | 10;
  autoPlayAudio: boolean;
}

export interface ChunkItem {
  id: string;
  situation: "kpi" | "closing" | "budget";
  chunk_zh: string;
  pinyin: string;
  meaning_vi: string;
  literal_trap_vi: string;
  example_zh: string;
  example_vi: string;
}

export interface LingoPersistedState {
  activeTrack: ActiveTrack;
  progressByVocabId: Record<string, UserProgressItem>;
  streak: number;
  lastStudyDate: string | null;
  totalMinutesStudied: number;
  sessionsCompleted: number;
  sessionsByCategory: Partial<Record<GoalCategory, number>>;
  errorCounts: Record<ErrorCategoryKey, number>;
  errorCountsByCategory: Partial<Record<GoalCategory, Record<ErrorCategoryKey, number>>>;
  masteredChunkIds: string[];
  settings: UserSettings;
  examHistory: {
    examId: string;
    date: string;
    score: number;
    total: number;
  }[];
}
