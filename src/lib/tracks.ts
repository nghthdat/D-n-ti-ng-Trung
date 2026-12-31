import type { CareerCategory, GoalCategory, HskCategory, TrackOption, VocabItem } from "@/types/lingo";

export const HSK_OPTIONS: TrackOption[] = [
  {
    category: "HSK1",
    label: "HSK 1",
    shortLabel: "HSK 1",
    subtitle: "Nền tảng giao tiếp cơ bản",
    sealChar: "一",
    examDateHint: "500 từ HSK 3.0",
  },
  {
    category: "HSK2",
    label: "HSK 2",
    shortLabel: "HSK 2",
    subtitle: "Sơ cấp thực dụng",
    sealChar: "学",
    examDateHint: "772 từ HSK 3.0 · 42 ngày đến đợt thi",
  },
  {
    category: "HSK3",
    label: "HSK 3",
    shortLabel: "HSK 3",
    subtitle: "Giao tiếp sinh hoạt & học tập",
    sealChar: "通",
    examDateHint: "973 từ HSK 3.0",
  },
  {
    category: "HSK4",
    label: "HSK 4",
    shortLabel: "HSK 4",
    subtitle: "Trung cấp & môi trường công sở",
    sealChar: "达",
    examDateHint: "1.000 từ HSK 3.0",
  },
  {
    category: "HSK5",
    label: "HSK 5",
    shortLabel: "HSK 5",
    subtitle: "Đọc hiểu báo chí & học thuật",
    sealChar: "精",
    examDateHint: "1.071 từ HSK 3.0",
  },
  {
    category: "HSK6",
    label: "HSK 6",
    shortLabel: "HSK 6",
    subtitle: "Thành thạo chuyên sâu",
    sealChar: "博",
    examDateHint: "1.140 từ HSK 3.0",
  },
];

export const CAREER_OPTIONS: TrackOption[] = [
  {
    category: "thuong-mai-xnk",
    label: "Thương mại & XNK",
    shortLabel: "Thương mại",
    subtitle: "Báo giá, hợp đồng, đàm phán",
    sealChar: "贸",
  },
  {
    category: "logistics",
    label: "Logistics",
    shortLabel: "Logistics",
    subtitle: "Vận đơn, kho bãi, chuỗi cung ứng",
    sealChar: "运",
  },
  {
    category: "marketing-sales",
    label: "Marketing & Sales",
    shortLabel: "Marketing",
    subtitle: "Chiến dịch, thương hiệu, chốt đơn",
    sealChar: "销",
  },
  {
    category: "van-phong-hr",
    label: "Văn phòng & HR",
    shortLabel: "Văn phòng",
    subtitle: "Tuyển dụng, email, họp nội bộ",
    sealChar: "聘",
  },
  {
    category: "san-xuat-ky-thuat",
    label: "Sản xuất & Kỹ thuật",
    shortLabel: "Sản xuất",
    subtitle: "Dây chuyền, QA/QC, an toàn",
    sealChar: "工",
  },
  {
    category: "it",
    label: "IT",
    shortLabel: "IT",
    subtitle: "Phần mềm, sản phẩm, báo lỗi",
    sealChar: "码",
  },
  {
    category: "tai-chinh-ke-toan",
    label: "Tài chính - Kế toán",
    shortLabel: "Tài chính",
    subtitle: "Hóa đơn, ngân sách, quyết toán",
    sealChar: "账",
  },
  {
    category: "du-lich-ks",
    label: "Du lịch - KS",
    shortLabel: "Du lịch",
    subtitle: "Lễ tân, đặt phòng, chăm sóc khách",
    sealChar: "旅",
  },
];

export const ALL_TRACK_OPTIONS: Record<HskCategory | CareerCategory, TrackOption> =
  Object.fromEntries(
    [...HSK_OPTIONS, ...CAREER_OPTIONS].map((opt) => [opt.category, opt])
  ) as Record<HskCategory | CareerCategory, TrackOption>;

export function getTrackOption(category: HskCategory | CareerCategory): TrackOption {
  return ALL_TRACK_OPTIONS[category] ?? HSK_OPTIONS[1];
}

const CAREER_CATEGORY_SET = new Set<GoalCategory>(CAREER_OPTIONS.map((o) => o.category));

export function isCareerCategory(category: GoalCategory): boolean {
  return CAREER_CATEGORY_SET.has(category);
}

/**
 * Lấy danh sách từ vựng của một lộ trình.
 * Với 8 ngành nghề, tự động bổ sung bộ từ văn phòng dùng chung (sharedWithCareer)
 * mà không nhân bản dữ liệu và không trùng mặt chữ Hán với từ chuyên ngành đã có.
 */
export function getVocabForCategory(
  vocabBank: VocabItem[],
  category: GoalCategory
): VocabItem[] {
  const direct = vocabBank.filter((v) => v.category === category);
  if (!isCareerCategory(category)) return direct;

  const directHanzi = new Set(direct.map((v) => v.hanzi));
  const shared = vocabBank.filter(
    (v) => v.sharedWithCareer && v.category !== category && !directHanzi.has(v.hanzi)
  );
  return [...direct, ...shared];
}

