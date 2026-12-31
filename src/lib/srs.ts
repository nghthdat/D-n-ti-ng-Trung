import type { DueReason, ErrorCategoryKey, SrsStatus, UserProgressItem } from "@/types/lingo";

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function isDueToday(item?: UserProgressItem): boolean {
  if (!item) return false;
  if (item.status === "new") return false;
  return item.next_review_date <= getTodayIso();
}

export type SrsRating = "again" | "hard" | "good";

export function applySrsRating(
  prev: UserProgressItem | undefined,
  vocabId: string,
  rating: SrsRating,
  reason?: DueReason
): UserProgressItem {
  const today = getTodayIso();
  const current: UserProgressItem = prev ?? {
    vocab_id: vocabId,
    status: "new",
    srs_interval_days: 0,
    next_review_date: today,
    forget_count: 0,
    typing_accuracy: 0,
  };

  if (rating === "again") {
    return {
      ...current,
      status: "review",
      srs_interval_days: 1,
      next_review_date: addDaysIso(today, 1),
      forget_count: current.forget_count + 1,
      due_reason: reason ?? current.due_reason ?? "meaning",
    };
  }

  if (rating === "hard") {
    const nextInterval = Math.max(2, Math.round((current.srs_interval_days || 1) * 1.4));
    return {
      ...current,
      status: "learning",
      srs_interval_days: nextInterval,
      next_review_date: addDaysIso(today, nextInterval),
      due_reason: "scheduled",
    };
  }

  const nextInterval =
    current.srs_interval_days <= 1
      ? 4
      : Math.min(30, Math.round(current.srs_interval_days * 2.2));
  const nextStatus: SrsStatus = nextInterval >= 7 ? "mastered" : "learning";
  return {
    ...current,
    status: nextStatus,
    srs_interval_days: nextInterval,
    next_review_date: addDaysIso(today, nextInterval),
    due_reason: undefined,
  };
}

export function computeNextStreak(prevStreak: number, lastStudyDate: string | null): number {
  const today = getTodayIso();
  if (!lastStudyDate) return 1;
  if (lastStudyDate === today) return Math.max(1, prevStreak);
  const yesterday = addDaysIso(today, -1);
  if (lastStudyDate === yesterday) return prevStreak + 1;
  return 1;
}

export function normalizePinyin(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ü/g, "v")
    .replace(/[1-5]/g, "")
    .replace(/\s+/g, "")
    .trim();
}

const TONE_MAP: Record<string, [string, number]> = {
  ā: ["a", 1], á: ["a", 2], ǎ: ["a", 3], à: ["a", 4],
  ē: ["e", 1], é: ["e", 2], ě: ["e", 3], è: ["e", 4],
  ī: ["i", 1], í: ["i", 2], ǐ: ["i", 3], ì: ["i", 4],
  ō: ["o", 1], ó: ["o", 2], ǒ: ["o", 3], ò: ["o", 4],
  ū: ["u", 1], ú: ["u", 2], ǔ: ["u", 3], ù: ["u", 4],
  ǖ: ["v", 1], ǘ: ["v", 2], ǚ: ["v", 3], ǜ: ["v", 4],
  ü: ["v", 5],
};

/**
 * Chuyển Pinyin có dấu (vd: "pǐnpái") hoặc âm tiết có khoảng trắng sang dạng số thanh điệu ("pin3pai2")
 * để chấp nhận cả 2 kiểu gõ phổ biến trên bàn phím máy tính.
 */
export function toToneNumberKey(raw: string): string {
  const lower = raw.toLowerCase().trim();
  const hasToneMark = Array.from(lower).some((ch) => Boolean(TONE_MAP[ch]));

  if (!hasToneMark) {
    return lower.replace(/ü/g, "v").replace(/\s+/g, "");
  }

  // Split by whitespace first; if no spaces (like "pǐnpái"), flush when a vowel tone ends or keep char-by-char
  const compactTokens: string[] = [];
  let buf = "";
  let tone = 5;

  const flush = () => {
    if (!buf) return;
    compactTokens.push(`${buf}${tone}`);
    buf = "";
    tone = 5;
  };

  for (let i = 0; i < lower.length; i += 1) {
    const ch = lower[i];
    if (ch === " ") {
      flush();
      continue;
    }
    if (TONE_MAP[ch]) {
      const [base, t] = TONE_MAP[ch];
      buf += base;
      tone = t;
      // Peek ahead: if next char is a syllable coda (n, g, r, or non-initial vowel), attach it;
      // otherwise flush after n/g/vowel boundary if simple CV+CV pattern.
      continue;
    }
    buf += ch;
  }
  flush();
  return compactTokens.join("");
}

/**
 * So sánh Pinyin có kiểm tra thanh điệu.
 * Hỗ trợ: dấu Unicode ("pǐnpái") hoặc số thanh điệu ("pin3pai2", "pin3 pai2").
 * Trả về chi tiết lỗi để phản hồi rõ ràng nếu gõ đúng chữ cái nhưng thiếu/sai thanh điệu.
 */
export function evaluateTypingAnswer(
  input: string,
  targetHanzi: string,
  targetPinyinTone: string,
  targetPinyinPlain: string,
  allowPlainPinyin: boolean
): {
  isCorrect: boolean;
  reason?: "missing_tone" | "wrong_tone" | "wrong_word";
} {
  const raw = input.trim();
  if (!raw) return { isCorrect: false, reason: "wrong_word" };

  if (raw === targetHanzi) return { isCorrect: true };

  const normIn = normalizePinyin(raw);
  const normTarget = normalizePinyin(targetPinyinPlain);

  // Check if base letters don't match at all
  if (normIn !== normTarget) {
    return { isCorrect: false, reason: "wrong_word" };
  }

  // If plain pinyin is allowed, base letters match -> pass
  if (allowPlainPinyin) {
    return { isCorrect: true };
  }

  // Strict tone mode: require either exact Unicode tone marks OR matching tone digits!
  const cleanInUnicode = raw.toLowerCase().replace(/\s+/g, "");
  const cleanTargetUnicode = targetPinyinTone.toLowerCase().replace(/\s+/g, "");
  if (cleanInUnicode === cleanTargetUnicode) {
    return { isCorrect: true };
  }

  const hasDigits = /[1-5]/.test(raw);
  const hasMarks = Array.from(raw.toLowerCase()).some((ch) => Boolean(TONE_MAP[ch]));

  if (!hasDigits && !hasMarks) {
    return { isCorrect: false, reason: "missing_tone" };
  }

  // Compare tone sequence extracted from input vs target
  const targetTones = extractToneSequence(targetPinyinTone);
  const inputTones = extractToneSequence(raw);
  if (
    targetTones.length > 0 &&
    targetTones.length === inputTones.length &&
    targetTones.every((t, idx) => t === inputTones[idx])
  ) {
    return { isCorrect: true };
  }

  // Also allow matching clean tone-numbered string if spaces differ
  if (toToneNumberKey(raw) === toToneNumberKey(targetPinyinTone)) {
    return { isCorrect: true };
  }

  return { isCorrect: false, reason: "wrong_tone" };
}

export function extractToneSequence(pinyin: string): number[] {
  const lower = pinyin.toLowerCase();
  const tones: number[] = [];
  for (const ch of lower) {
    if (TONE_MAP[ch]) {
      tones.push(TONE_MAP[ch][1]);
    } else if (/[1-5]/.test(ch)) {
      tones.push(Number(ch));
    }
  }
  return tones;
}

export function describeTonePattern(pinyinTone: string): string {
  const tones = extractToneSequence(pinyinTone);
  if (!tones.length) return "";
  return tones.map((t) => (t === 5 ? "thanh nhẹ" : `thanh ${t}`)).join(" + ");
}

export const DUE_REASON_META: Record<DueReason, { label: string; detail: string }> = {
  tone_homophone: {
    label: "Nhầm thanh điệu / đồng âm",
    detail: "Lần trước bạn gõ thiếu hoặc nhầm thanh điệu của từ này.",
  },
  meaning: {
    label: "Quên nghĩa",
    detail: "Lần ôn trước bạn chọn Quên khi xem mặt chữ Hán.",
  },
  exam_wrong: {
    label: "Sai trong đề thi",
    detail: "Từ này được đẩy tự động từ câu làm sai trong mục Luyện thi.",
  },
  scheduled: {
    label: "Đến lịch ôn SRS",
    detail: "Ôn đúng hạn giúp ghi nhớ dài hạn vào trí nhớ chủ động.",
  },
};

export const ERROR_CATEGORY_META: Record<
  ErrorCategoryKey,
  { label: string; tip: string; ctaHref: string; ctaLabel: string }
> = {
  homophone: {
    label: "Nhầm chữ đồng âm",
    tip: "Luyện Pinyin-to-Hanzi bắt buộc thanh điệu và nghe từng âm tiết.",
    ctaHref: "/typing",
    ctaLabel: "Mở phòng Luyện gõ",
  },
  wordOrder: {
    label: "Sai trật tự từ",
    tip: "Ghép câu có khối nhiễu và luyện mẫu Thời gian · Địa điểm · 把 câu.",
    ctaHref: "/#sentence-builder",
    ctaLabel: "Luyện sắp xếp câu",
  },
  literalTranslation: {
    label: "Dịch từng từ",
    tip: "Luyện đọc cụm cố định (Chunking) theo Báo cáo KPI, Chốt đơn, Ngân sách.",
    ctaHref: "/chunking",
    ctaLabel: "Mở luyện cụm từ",
  },
};
