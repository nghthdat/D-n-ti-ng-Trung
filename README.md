# Lingo — Website tự học tiếng Trung đa luồng

Ứng dụng tự học tiếng Trung theo từng phiên 10 phút, xây dựng bằng **Next.js (App Router)**, **TypeScript** và **Tailwind CSS v4**.

## Tính năng chính
- **Track Switcher 2 cấp:** Chuyển nhanh giữa **Luyện thi HSK (HSK 1–6)** và **8 nhóm ngành nghề** (Thương mại & XNK, Logistics, Marketing & Sales, Văn phòng & HR, Sản xuất & Kỹ thuật, IT, Tài chính - Kế toán, Du lịch - KS).
- **Dashboard tương tác:** Hero Card tiến độ + chuỗi ngày học, lưới 2×2 hoạt động ngay tại chỗ (`Luyện gõ phản xạ`, `Sentence Builder`, `Grammar in Context`, `Luyện thi HSK / AI Roleplay` tự đổi theo luồng) và thanh `Sổ theo dõi lỗi học tập`.
- **Focus Mode (`/session`):** Ẩn điều hướng chính, giữ nút thoát, thanh tiến độ và đồng hồ 10 phút. Chạy liên hoàn: **Flashcard SRS** (ẩn Pinyin mặc định, lật bằng `Space`) → **Nạp từ mới** (Web Speech API `zh-CN`) → **Luyện gõ Pinyin / Hán** → **Tổng kết**.
- **Trang phụ đầy đủ:** `/topics` (Kho chủ đề), `/typing` (Phòng luyện gõ 3 chế độ), `/vocab` (Sổ tay từ vựng lọc trạng thái SRS), `/exams` (Luyện thi HSK chữa bài & tự đẩy từ sai vào SRS).
- **Lưu trữ v1.0:** Tiến độ SRS, chuỗi ngày học, độ chính xác gõ, thống kê lỗi và cài đặt đều lưu trong `localStorage`.

## Chạy cục bộ
```bash
npm install
npm run dev
```

## Thay mock data bằng Google Sheets CSV
1. Trên Google Sheets, tạo 3 sheet theo đúng cột của `src/data/mock-data.ts`:
   - `vocab_bank`: `id, track, category, sub_category, hanzi, pinyin_tone, pinyin_plain, meaning_vi, pos, example_zh, example_vi, cloze_zh, homophone_hint`
   - `practice_tasks`: `task_id, track, category, task_type, target_vocab_id, prompt_text, options_json, answer_key, explanation_vi`
   - `mock_exams`: `exam_id, level, exam_mode, section, question_no, audio_url, question_text, options_json, correct_answer, explanation_vi, related_vocab_id`
2. Publish từng sheet sang CSV (`File -> Share -> Publish to web -> CSV`).
3. Sao chép `.env.example` thành `.env.local` và dán URL vào:
   ```env
   NEXT_PUBLIC_VOCAB_CSV_URL=https://...
   NEXT_PUBLIC_TASKS_CSV_URL=https://...
   NEXT_PUBLIC_EXAMS_CSV_URL=https://...
   ```
   Nếu để trống hoặc tải lỗi, app sẽ tự động fallback về mock data trong `src/data/mock-data.ts`.

