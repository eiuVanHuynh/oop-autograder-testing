# Report Fact Sheet — nguồn số liệu chuẩn cho `main.pdf`

> Lập cho issue **A1**. Số liệu đếm trên **repo gộp theo A3**: `frontend/` lấy từ nhánh **front-end**, `backend/` lấy từ nhánh **back-end** (hai nhánh có `backend/`, `db/`, `automation/` giống hệt nhau; `docs/diagrams/` giữ từ nhánh front-end). Khác biệt duy nhất ngoài `frontend/`: `.gitignore` của nhánh front-end thêm `.archify/`.
> Khi report và tài liệu khác nhau, **file này thắng**. Khi repo đổi, đếm lại rồi sửa file này trước, sửa report sau.
> Cột "Cách kiểm" cho biết lệnh để đếm lại.

## 1. Số liệu chuẩn

| Hạng mục | Giá trị chuẩn | Cách kiểm |
|---|---|---|
| Số test case | **31** (TC-01 → TC-31) | `grep -c "^| \*\*TC-" docs/testing/test-case-matrix.md` |
| Mã TC khác nhau trong `001_srs_test_cases.sql` | **31**, không có dòng rác `TC-` | `grep -o "'TC-[0-9]*'" db/migrations/001_srs_test_cases.sql \| sort -u \| wc -l` |
| Số FR của SUT | **16** (FR-1 → FR-16) | `docs/testing/fr-mapping.md` |
| Fixture nộp bài | **13** thư mục | `ls automation/fixtures/submissions` |
| Fixture CSV/TXT | **5** (batch1, duplicate, empty, invalid_rows, wrong_format.txt) | `ls automation/fixtures/*.csv automation/fixtures/*.txt` |
| Tổng fixture | **18** (13 + 5) | |
| Bảng DB | **17** | `users, test_suites, test_specs, test_cases, test_steps, test_data, test_runs, test_results, test_evidences, reports, pages, items, page_items, test_templates, run_logs, bugs, rerun_requests` |
| File migration | **16** file (001, 002, 004–017; **không có 003**) | `ls db/migrations` |
| Endpoint đang chạy | **66** (`/api/...`) | `cd backend && npm ci && npm run routes` |
| Endpoint chưa có | `/api/stats`, `/api/reports` **không được mount**; Dashboard tự tính từ `GET /runs`; không tính vào 66 | `backend/src/routes/index.js`, `npm run routes` |
| Test backend | **105** lời gọi `it/test` trong **8** file (số tĩnh, đếm lại 11/12/2026 trên cả nhánh front-end, back-end, dev và main; số pass/fail thật lấy ở B4) | `cd backend && npm test` |
| Frontend `npm run check` | 5 script: steps, runlog, report, searchtags, caseorder. **Đang ĐỎ**: `report.check.mjs` fail ở assert "ảnh có URL thì nhúng thẳng" (dòng 67) – lỗi có sẵn, không phải do tài liệu | `cd frontend && npm run check` |
| View frontend | **14** file | `ls frontend/src/views` |
| Route frontend | **17** route có `path` (+ 2 route layout; 19 phần tử `<Route>`) | `frontend/src/routes/AppRoutes.jsx` |
| Sơ đồ có sẵn | **7** file HTML trong `docs/diagrams/` (chỉ nhánh front-end) + `docs/architecture/diagram.mmd`, `data-flow-capstone.drawio`, `context-and-sequence-diagram.html` | |
| Commit SUT dùng để đối chiếu | `b17d855` | `docs/testing/sut-reference.md` |

Endpoint theo nhóm (tổng 66): catalog 23 · users 9 · runs 9 · templates 6 · ingest 6 · rerun-requests 4 · auth 3 · bugs 2 (`GET /bugs`, `PATCH /bugs/:id`) · results 1 (`POST /results/:id/bugs`) · evidences 1 (`GET /evidences/:token`) · health 1 · meta 1.
README đã sửa thành 66. Con số này đổi mỗi lần thêm route — khi báo cáo thì **đếm lại bằng `npm run routes`**, đừng chép tay.

### Phiên bản công cụ (lấy từ file khoá, không lấy từ trí nhớ)

| Thành phần | Phiên bản | Nguồn |
|---|---|---|
| Playwright (`@playwright/test`, bộ test) | **1.63.0** (`package.json` ghi `^1.63.0`) | `automation/package-lock.json` |
| Playwright (`playwright`, dependency của backend cho `RUNNER=playwright`) | **^1.64.1** – **lệch với `automation/`** | `backend/package.json` |
| Node trên GitHub Actions | **20** | `.github/workflows/run-tests.yml` |
| Frontend nền tảng | React **^19.2.8**, Vite **^8.3.0**, Tailwind **^3.4.19**, axios ^1.20.0 | `frontend/package.json` |
| Backend nền tảng | Express **^4.21.2**, `pg` ^8.13.1, `jsonwebtoken` ^9.0.2 | `backend/package.json` |
| Database | PostgreSQL (Supabase), không phải MySQL | `db/schema/`, issue C6 |

Ghi chú trạng thái: phần "Quyết định" ở mục 3 và 5 phản ánh lựa chọn của nhóm ngày 28/11/2026.

Lần đếm lại gần nhất: nhánh `original/dev/back-end` tại commit `8bf1aeb` (28/11/2026), chạy thật `npm run routes`.
Đổi so với bản trước đó — migration 14→15, bảng DB 16→17, endpoint 61→66, test backend 86→101 (6→8 file) —
**toàn bộ do tính năng "Request chạy lại" (issue #97)**: migration `016_rerun_requests.sql` tạo bảng
`rerun_requests`, thêm 5 endpoint (`POST /runs/:id/rerun-requests` + 4 endpoint `/rerun-requests`) và
2 file test (`rerun-requests.test.js`, `rerun-requests-http.test.js`).

> ⚠️ Bản fact sheet trước tự mâu thuẫn: mục 1 ghi 61 endpoint, mục 4 ghi 55, mục 5 ghi "README 54, thực tế 55".
> Số đúng tại commit trên là **66**. Khi sửa file này, sửa **cả ba chỗ** (mục 1, mục 4, mục 5).

Cập nhật 11/12/2026: thêm migration `017_smoke_templates.sql` (nạp lại steps/data cho 24 TC và 6 template để bấm Run) → tổng 16 file migration; test backend 101→105 (đếm tĩnh); các số khác (66 endpoint, 17 bảng) giữ nguyên.

Lưu ý: React 19 là của **nền tảng test**. "React 18 / Spring Boot 3.2.2" trong report 2.1.1 là mô tả **SUT**, repo này không kiểm chứng được (issue E2).

## 2. Trạng thái test case × dữ liệu steps (cho A2/E9)

Cập nhật 11/12/2026 theo `db/migrations/017_smoke_templates.sql`: migration này xoá và nạp lại steps/data của TC-08 → TC-31 (24 TC) và đặt `test_status = 'ready'`; cùng với TC-01, TC-02 (từ 010) là **26 TC có steps cho runner**. TC-03 → TC-07 giữ chạy tay. Header của 017 ghi steps được sinh từ khung chạy thử trên SUT local; **chưa có run record hay evidence nào được cung cấp**, nên trạng thái "ready" chỉ là steps đã định nghĩa, không phải Pass.

| Nhóm | TC | Steps | Cách chạy | Ghi chú |
|---|---|---|---|---|
| Auth & User | TC-01, 02, 08–12 | Có (010, 017) | Tự động qua `plan.spec.js` | 7 TC |
| Auth thủ công | TC-03, 04, 05, 06, 07 | Có (010) | Thủ công (OAuth/email) | 5 TC, biên bản trong `docs/manual-tests/`; TC-06 vừa có steps DB vừa chạy tay |
| Submission | TC-13–22 | Có (017) | Tự động, chưa có evidence chạy | 10 TC; điểm kỳ vọng phụ thuộc rubric `AUTOTEST Lab 1` |
| Lecturer | TC-23–27 | Có (017), thay steps sai của 004 | Tự động, chưa có evidence chạy | 5 TC |
| Lecturer | TC-28, 29, 30 | Có (017), thay steps của 004 | Tự động, chưa có evidence chạy | 3 TC |
| Role guard | TC-31 | Có (017) | Tự động | 1 TC; nhóm Lecturer theo ma trận |

Tóm tắt: 31 TC = 26 có steps cho runner (TC-01, 02, 08–31) + 5 chạy tay (TC-03–07). Không còn TC thiếu steps; migration `003` vẫn **không tồn tại** (đã được 017 thay thế về mặt dữ liệu).
Trạng thái Pass/Fail **chưa có số liệu thật** cho tới khi xong B2/B3, nên report chưa được ghi tỷ lệ pass. Riêng 5 TC chạy tay có kết quả trong `docs/manual-tests/` (TC-06, 07 Pass; TC-03, 04 Fail; TC-05 Blocked).

## 3. Kết quả kiểm chứng 9 mâu thuẫn của A1

| # | Mâu thuẫn | Kết luận | Sửa trong report |
|---|---|---|---|
| 1 | Playwright `v1.64.1` (6.1) | **Đúng là mâu thuẫn.** Khoá ở `1.63.0` (`package.json` ghi `^1.63.0`) | 6.1 và 4.4.1: ghi **1.63.0** |
| 2 | Doc nhắc `auth.spec.js`, `submission.spec.js`, `tests/lecturer/` | **Đúng.** Chỉ có `automation/tests/srs/plan.spec.js` (đọc `test_steps` từ DB) | 4.1.5, 5.2.1, 5.4.2, 6.2.1: bỏ tên spec riêng; mô tả "một spec diễn giải chung `plan.spec.js`". Doc `test-case-matrix.md` dòng 13–15 cũng cần sửa |
| 3 | 5.2.1: TC-13–22 "automated với hard-coded steps" | **Đúng là mâu thuẫn.** Không có spec hard-code; `003_submission_steps_data.sql` không tồn tại. *(Tại thời điểm A1 chưa có steps; nay đã có trong 017, xem mục 2.)* | 5.2.1: "chưa có steps trong DB, chưa chạy" |
| 4 | 5.2.1 xếp TC-31 vào nhóm Lecturer | **Đúng.** Steps của TC-31 nằm trong `002_auth_steps_data.sql` | 5.2.1: TC-31 thuộc nhóm "steps trong `002`" (tự động) dù về nghiệp vụ vẫn là Lecturer |
| 5 | `004` còn mã TC-34..TC-38 | **Chỉ đúng một phần.** Chúng chỉ nằm trong **comment** đầu file, không có dòng `test_cases` nào mang mã này. Vấn đề thật: steps của TC-23–27 trong `004` là luồng Sinh viên, gắn nhầm mã (file `007_fix_tc_code_conflict.sql` mà comment hứa viết không tồn tại). *(Nay 017 nạp lại steps TC-23–27 theo nghiệp vụ giảng viên.)* | Report vẫn dùng **31 TC**; 5.2.1 ghi TC-23–27 "steps chưa đúng nghiệp vụ, chưa chạy". Việc sửa dữ liệu thuộc C2 |
| 6 | FR-3 mô tả "tên, IRN, ngày sinh, mật khẩu" (3.2.2/5.2.2) | **Đúng.** Form chỉ có IRN, Password, Confirm Password (`test-case-matrix.md` dòng 29). `fr-mapping.md` dòng 14 cũng còn ghi sai | 3.2.2, 5.2.2: "IRN, Password, Confirm Password". Sửa luôn `fr-mapping.md` |
| 7 | Typo `TC04` (5.3.2) | **Không thấy trong PDF** (hiện "TC-04", xuống dòng ở dấu gạch) | Tìm `TC04` trong file nguồn và thay bằng `TC-04` |
| 8 | 4.1.4 "Supabase Storage buckets cho screenshot" | **Đúng tại thời điểm kiểm tra.** `ingest.routes.js` dòng 30 ghi evidence bị bỏ có chủ đích; không có upload nào trong `backend/src` | **Quyết định: làm evidence (B1a).** Report giữ các câu "screenshot evidence". Sau khi B1 xong, kiểm lại 4.1.4, 4.1.5, 4.2.3, 5.1.2, 6.1 khớp cách lưu ảnh thật (nếu không dùng Supabase Storage thì sửa 4.1.4) |
| 9 | 4.3.1 "Bug Tracker" | **Đúng.** Không có view/route nào về bug (14 view, 17 route); backend có bảng `bugs` + 3 endpoint (`GET /bugs`, `PATCH /bugs/:id`, `POST /results/:id/bugs`) | **Quyết định: không làm giao diện (C3b).** Đã bỏ Bug Tracker khỏi 4.3.1; 1.4.1, 3.1.2, 4.4.2 chỉ nói "defect-reporting API"; **không đưa giao diện Bug Tracker vào Future Works (6.2.2)** (đã ngoài phạm vi, không phải việc để làm sau) |

## 4. Số liệu để report dùng (đối chiếu nhanh)

Report phải dùng đúng: **31 TC**, **16 FR**, **18 fixtures** (13 + 5), **17 bảng DB**, **66 endpoint**, **14 view / 17 route**, Playwright **1.63.0**, Node **20**, nhóm TC theo mục 2.

## 5. Phát hiện ngoài phạm vi A1 (chuyển cho issue khác)

- **C2 — ĐÃ XỬ LÝ bởi migration 017:** steps TC-23–27 được nạp lại theo nghiệp vụ giảng viên (mục 3, dòng 5). Chưa có run evidence.
- **C5 — ĐÃ XONG (issue #97, commit `69470be`…`8bf1aeb`).** Chốt khác với dự kiến ban đầu: Dev **không** tự rerun. Dev gửi yêu cầu (`POST /runs/:id/rerun-requests`), Admin/Tester duyệt (`/rerun-requests/:id/approve|reject`), Admin đặt lại trạng thái (`PATCH /rerun-requests/:id`); **duyệt không tự chạy test**, người duyệt vẫn bấm Run Test. Report mục 3.1.1 phải viết theo hành vi này — xem `docs/backend/api-endpoints.md` mục 6 và Phụ lục A.
- **C4:** `/api/stats` và `/api/reports` **không được mount** (`api-endpoints.md` mục 3 và 7 đã ghi rõ ⚪, Dashboard tự tính từ `GET /runs`). README ghi 54 endpoint → đã sửa thành 66.
- **A2:** không tìm thấy dòng rác `TC-` trong `001`; có đúng 31 mã TC-01..TC-31.
- **Report:** `main.pdf` hiện chỉ có phần khung; việc sửa phải áp vào file nguồn (LaTeX/Overleaf).

## 6. Nhật ký kiểm tra

- Nguồn: repo gộp (`frontend/` từ nhánh front-end, `backend/` từ nhánh back-end, đã `diff -r` xác nhận khớp nhánh gốc) và `main.pdf` (23 trang).
- `npm run routes` chạy thật sau `npm ci` trong `backend/` (28/11/2026 → 66 endpoint).
- `cd frontend && npm run check` chạy thật 28/11/2026: **fail** ở `report.check.mjs` (xem mục 1). Chưa chạy `backend npm test` và Playwright (thuộc B2/B4).
