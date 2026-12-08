# Test Plan: Hệ thống Nộp bài & Chấm điểm Tự động

## 1. Tổng quan & Mục tiêu
> **Cập nhật 08/12/2026:** test lại TC-06, TC-07 (Pass; DF-03 đã đóng); TC-03 Fail (DF-01, xác nhận với user hợp lệ); TC-05 Blocked do DF-01; thêm điều kiện chuẩn bị cho TC-03/05 (lecturer tạo user và thêm vào quarter).
>
> **Cập nhật 07/12/2026:** sửa mã TC (bộ chuẩn `TC-01` → `TC-31`, không phải TC-44), sửa phạm vi nhập CSV, thêm trạng thái **Blocked / Not run**, thêm mục 5 (xử lý khi web cần test báo *busy*) và mục 6 (theo dõi kết quả).

Tài liệu này xác định chiến lược, phạm vi, môi trường và tiêu chí kiểm thử cho hệ thống **Quản lý Nộp bài và Chấm điểm Tự động**. Mục tiêu là đảm bảo toàn bộ các phân hệ từ xác thực, nộp bài, cơ chế chấm tự động 3 trụ cột đến giao diện quản lý của giảng viên hoạt động chính xác theo đúng tài liệu đặc tả kỹ thuật.

## 2. Phạm vi Kiểm thử (Test Scope)
Hệ thống được chia thành 3 module chính để kiểm thử:
- **Module 1: Xác thực & Quản lý Người dùng**
  - Đăng nhập trực tiếp bằng mã định danh (IRN) và mật khẩu (có mã băm).
  - Xác thực qua Google OAuth giới hạn nghiêm ngặt domain `@eiu.edu.vn` (user phải do giảng viên tạo trước bằng Users > Add New User và thêm vào quarter hiện tại).
  - Luồng thiết lập tài khoản lần đầu cho Google User và khôi phục mật khẩu qua email (token 15 phút).
  - Quản lý tài khoản của giảng viên (thêm đơn lẻ, ghi danh hàng loạt sinh viên có sẵn vào quarter qua CSV ở trang `Quarters` — SUT **không tạo tài khoản** bằng CSV, cập nhật, reset mật khẩu, xóa mềm - soft delete).
- **Module 2: Nộp bài & Chấm điểm của Sinh viên**
  - Chọn lab từ dashboard (hiển thị số lần nộp và điểm cao nhất).
  - Kéo thả thư mục (`webkitRelativePath`) theo cấu trúc chuẩn `<<IRN>>_<<Name>>_lab_N/challenge_N`.
  - Kiểm thử 3 trụ cột chấm điểm:
    - *Trụ cột 1:* Phân tích sơ đồ MMD (Mermaid diagram).
    - *Trụ cột 2:* Kiểm tra khai báo lớp qua Reflection (Class Declaration) với điểm phần trăm (partial credit).
    - *Trụ cột 3:* Thực thi testcase vận hành (Operational Testcases) trả về trạng thái pass/fail hoặc I/O chi tiết.
  - Tổng hợp điểm, xử lý thiếu trụ cột/thử thách và xem lịch sử nộp bài.
- **Module 3: Quản lý của Giảng viên**
  - Quản lý cấu trúc Lab và Rubric (tạo/xóa lab, challenge, lớp).
  - Định nghĩa quan hệ MMD, cấu hình chi tiết class (modifiers, fields, methods, constructors) và testcase vận hành (Dry-run).
  - Bảng điều khiển trực tiếp (Lecturer Dashboard), ma trận điểm (Grade Matrix) và tính năng xuất dữ liệu (Excel, PDF, SVG).
  - Phân quyền bảo mật (Role-based access control, chặn sinh viên truy cập route/API giảng viên).

## 3. Môi trường & Công cụ Kiểm thử
- **Frontend UI Testing:** Trình duyệt web (Chrome, Firefox, Edge), công cụ tự động hóa UI là Playwright (một spec diễn giải chung `automation/tests/srs/plan.spec.js`, đọc `test_steps`/`test_data` từ DB) hoặc kiểm thử thủ công cho các TC không tự động hóa được (TC-03, 04, 05, 06, 07), theo ma trận `TC-01` → `TC-31`.
- **Backend & Grading Engine Testing:** Môi trường Java Runtime, `javax.tools.JavaCompiler`, Reflection API để biên dịch trong bộ nhớ.
- **Database & Auth:** Cơ sở dữ liệu lưu trữ tài khoản, token, cấu trúc rubric và phân quyền JWT.
- **Giới hạn của SUT ảnh hưởng lịch chạy:** SUT giới hạn request theo IP (khoảng 30 lần đọc / 5 giây) và 30 bài nộp mỗi ngày mỗi sinh viên. Bộ chạy nghỉ `CASE_GAP_MS` (mặc định 6000 ms) giữa các case. Hết hạn mức nộp bài trong ngày thì các TC nộp bài (TC-13 → TC-22) phải chạy sang ngày sau.
- **Dữ liệu cần có sẵn trong SUT:** quarter hiện tại, lab `AUTOTEST Lab 1`, sinh viên `2099001`/`2099002`, giảng viên `2099900`.

## 4. Tiêu chí Pass / Fail (Acceptance Criteria)
- **Tiêu chí Đạt (Pass):** 
  - Tất cả các kịch bản kiểm thử chức năng (Functional) trả về kết quả khớp hoàn toàn với hành vi mong đợi trong ma trận Test Case.
  - Cơ chế chấm điểm tự động 3 trụ cột đánh giá đúng logic, phân phối điểm phần trăm chính xác và xử lý ngoại lệ mượt mà khi sai định dạng thư mục.
  - Phân quyền bảo mật hoạt động tuyệt đối (domain `@eiu.edu.vn` và chặn mã lỗi 403 đối với sinh viên).
- **Tiêu chí Không đạt (Fail):** 
  - Xảy ra lỗi hệ thống (Crash, Exception không bắt được) trong quá trình biên dịch code hoặc gọi API.
  - Lộ thông tin testcase ẩn (Hidden testcase) ra phía sinh viên.
  - Sai lệch dữ liệu điểm số giữa kết quả chấm tự động và cơ sở dữ liệu.
- **Tiêu chí Bị chặn (Blocked):** TC không thực thi được tới bước kiểm tra kết quả vì điều kiện **ngoài tầm kiểm soát của nhóm test** (xem mục 5): web cần test báo *busy* hoặc lỗi 5xx, hết thời gian chờ, không gửi được email reset, không có tài khoản Google test. Hoặc TC bị chặn bởi một defect đang mở nằm trên đường tới bước kiểm tra (ví dụ TC-05 phụ thuộc DF-01). Blocked **không phải Fail** và không tính vào tỷ lệ pass; phải ghi lý do và bằng chứng.
- **Tiêu chí Chưa chạy (Not run):** chưa có lần chạy nào được ghi lại. Không được coi là Pass.

## 5. Xử lý khi web cần test không sẵn sàng (busy / quá tải)

Áp dụng khi SUT trả `Server Busy`, 5xx, 429 hoặc timeout trước khi TC kịp kiểm tra kết quả mong đợi.

| Tình huống quan sát được | Kết quả ghi | Việc cần làm |
| --- | --- | --- |
| Lỗi *busy* / 5xx / 429 / timeout ở bước điều hướng hoặc đăng nhập, **trước** bước `VERIFY` của TC | **Blocked** | Thử lại tối đa **2 lần**, cách nhau ít nhất 1 phút (không bấm dồn để khỏi tự gây quá tải / chạm giới hạn 30 request / 5 giây). Vẫn lỗi thì ghi Blocked |
| SUT phản hồi bình thường nhưng nội dung khác kỳ vọng | **Fail** | Ghi defect, kèm ảnh chụp |
| Lỗi thất thường (lần này lỗi, lần sau qua) | Kết quả của lần chạy sau cùng | Ghi chú đã gặp lỗi gián đoạn và số lần thử lại |
| Chưa thử được lần nào do SUT đang ngưng | **Not run** | Giữ nguyên, xếp lịch chạy lại |

Với mỗi TC Blocked, bắt buộc ghi: thời điểm, thông báo nguyên văn, môi trường (URL SUT), số lần thử lại, ảnh chụp màn hình (thủ công: `docs/manual-tests/evidence/TC-xx_buoc<N>.png`; tự động: evidence của run).

**Biện pháp giảm thiểu**
1. Chạy ngoài giờ cao điểm; tăng `CASE_GAP_MS` (ví dụ 10000 ms) khi SUT chậm.
2. Chạy theo thứ tự ưu tiên khi chỉ có ít thời gian: TC-01, 02, 31 (đăng nhập, phân quyền) → TC-13, 14 (nộp bài) → TC-23, 28 (giảng viên) → phần còn lại.
3. Không chạy cả bộ 26 TC tự động liên tục; chạy theo template nhóm (`SUT Smoke - Authentication`, `Users`, `Student`, `Lecturer`) để lỗi busy chỉ ảnh hưởng một nhóm.
4. Nếu SUT trên web vẫn không phục hồi, dùng SUT dựng local (ma trận đã chạy thử trên SUT local) và **ghi rõ môi trường** trong kết quả; kết quả trên local không thay thế kết quả trên web cần test.
5. Khi SUT hoạt động lại, chạy lại **chỉ các TC đang Blocked / Not run** rồi cập nhật bảng theo dõi.
6. Report ghi trung thực số TC Blocked / Not run, không tính chúng là Pass.

Các TC phụ thuộc dịch vụ ngoài (Google OAuth, email) đang chạy thủ công và có thể Blocked: TC-03, 04, 05, 06, 07 (`docs/manual-tests/`). Tình trạng 08/12/2026: TC-03 Fail, TC-04 Fail, TC-05 Blocked (DF-01), TC-06 Pass, TC-07 Pass.

## 6. Theo dõi kết quả
Bảng nguồn cho Chapter 3, 5 và Phụ lục: `test-case-traceability.xlsx` (cột TC, module, FR, cách chạy, steps trong DB, kết quả Pass / Fail / Blocked / Not run, defect, evidence). Cập nhật bảng sau mỗi lần chạy.
