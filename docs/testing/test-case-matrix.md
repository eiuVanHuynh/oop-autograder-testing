# Test Case Matrix: Hệ thống Nộp bài & Chấm điểm Tự động

> **Đối tượng kiểm thử (SUT):** website OOP AutoGrader (`https://oop-autograder.vercel.app`) – **không phải** repo này.
> Repo này là nền tảng test automation chạy các kịch bản bên dưới (xem [`../architecture/SRS.md`](../architecture/SRS.md)).
>
> **Bộ mã chuẩn: `TC-01` → `TC-31` (31 test case).** Các tài liệu cũ ghi "TC-01 → TC-44" là sai, đã được sửa.
> `Source Reference` trỏ tới mục trong tài liệu đặc tả kỹ thuật của **SUT**, không phải `SRS.md` của repo này.

## Trạng thái tự động hóa (cập nhật 02/12/2026)

Mọi TC chạy qua **một** spec diễn giải chung `automation/tests/srs/plan.spec.js`, đọc `test_steps`/`test_data` từ DB.
Steps nằm ở `010_seed_auth_postgres.sql` (TC-01, 02, 03, 04, 05, 07) và `017_smoke_templates.sql` (các TC còn lại).
Từ vựng step: `NAVIGATE`, `FILL`, `CLICK`, `VERIFY`, `WAIT`, `UPLOAD`, `DOWNLOAD`; `{{num}}` trong target/data = 6 số cố định trong một lần chạy.

| TC | Trạng thái | Kiểm được gì (và chưa kiểm được gì) |
| --- | --- | --- |
| 01, 02 | ready | Đăng nhập đúng, đăng nhập sai |
| 03, 04, 05, 06, 07 | **bỏ qua**, chạy tay | Google không cho phép automation; TC-06/07 cần hộp thư thật để nhận email reset: `docs/manual-tests/` |
| 08, 10, 11 | ready | Tự tạo user `2099{{num}}`, sửa tên / đặt mật khẩu, rồi xoá user. IRN 7 số của seed không sửa được (form đòi 10 số) |
| 09 | ready | CSV ở Quarters chỉ **ghi danh** user có sẵn, không tạo tài khoản: SUT báo `5 not found in the system` |
| 12 | ready | Khoá rồi khôi phục `2099002` |
| 13, 14, 21, 22 | ready | Chọn lab, nộp `valid_full` (tổng 83/100), mở tab Declaration, trang lịch sử |
| 15 | ready | Thư mục sai tên bị **từ chối cả bài** (`Invalid folder structure`), khác kỳ vọng "chỉ challenge sai bị 0 điểm" |
| 14, 16–20 | ready | Rubric `AUTOTEST Lab 1` = Import solution từ `automation/fixtures/solution_lab1` + operational testcase `AUTOTEST isHonor` (`new Student("S1","An",3.5)` rồi `isHonor() == true`). Điểm: `valid_full` 83 (challenge 1 = 84); TC-16 MMD 45/100; TC-17 Declaration 90/100; TC-18 logic sai → 51/100; TC-19 thiếu diagram → 66/100; TC-20 thiếu challenge_2 → 0/100, tổng 42 |
| 23, 24, 25 | ready | Tạo/xoá lab; class + field; quan hệ MMD; đều lưu và xoá lab tạm ở cuối |
| 26, 27 | ready | TC-26: lab tạm, lưu cấu trúc, tạo testcase FIELD_STATE (field chọn từ danh sách). TC-27: thả `Student.java` tham chiếu, Run all, kỳ vọng FAILED (không có `Student()`) |
| 28, 29 | ready | Dashboard hiện thống kê; bấm dòng sinh viên ở trang Score mở lịch sử nộp. **Chưa** kiểm làm mới real-time |
| 30 | ready | Tải về PDF, SVG, Excel (file không rỗng); chưa kiểm nội dung file |
| 31 | ready | Sinh viên vào `/lecturer-users` bị đưa về trang sinh viên |

SUT giới hạn request theo IP (khoảng 30 lần đọc / 5 giây) và 30 bài nộp mỗi ngày mỗi sinh viên. Bộ chạy nghỉ `CASE_GAP_MS` (mặc định 6000 ms) giữa các case.
Dữ liệu cần có sẵn trong SUT: quarter hiện tại, lab `AUTOTEST Lab 1`, sinh viên `2099001`/`2099002`, giảng viên `2099900`.

Selector, route và thông báo lỗi thật của SUT: [`sut-reference.md`](./sut-reference.md).

TC-03, TC-04, TC-05, TC-06, TC-07 phụ thuộc tài khoản Google và hộp thư test (TC-03, TC-05 cần lecturer tạo user bằng Users > Add New User và thêm vào quarter hiện tại trước) → tạm kiểm thử thủ công, xem mục X3 trong
[`../database/phan-cong-db-va-du-lieu.md`](../database/phan-cong-db-va-du-lieu.md).


| Test ID | Phân hệ / Module | Test Title | Test Button / Action | Field Input / Data | Expected Result / Navigation / Auth | Source Reference |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Xác thực & Quản lý Người dùng | Đăng nhập IRN & Mật khẩu | Click nút "Sign In" | Mã sinh viên/giảng viên (IRN) và mật khẩu hợp lệ | Xác thực mã băm mật khẩu, thiết lập phiên làm việc và chuyển hướng đến dashboard tương ứng. | Section 3.2.1 (FR-1), 3.4.2.1.2, 4.2.1 |
| **TC-02** | Xác thực & Quản lý Người dùng | Đăng nhập thất bại (Sai thông tin) | Click nút "Sign In" | IRN hoặc mật khẩu không chính xác | Từ chối xác thực, hiển thị thông báo lỗi và giữ nguyên ở trang đăng nhập. | Section 3.2.1 (FR-1), 3.4.2.1.2, 4.2.1 |
| **TC-03** | Xác thực & Quản lý Người dùng | Đăng nhập Google OAuth (Domain EIU) | Click nút "Sign in with Google" | Tài khoản Google thuộc domain `@eiu.edu.vn`, đã được lecturer tạo user và thêm vào quarter hiện tại | Xác thực thành công qua OAuth, chuyển hướng trực tiếp đến dashboard theo vai trò. | Section 3.2.1 (FR-1, FR-2), 3.4.2.1.1, 4.2.1 |
| **TC-04** | Xác thực & Quản lý Người dùng | Từ chối Google OAuth (Sai domain) | Click nút "Sign in with Google" | Tài khoản Google ngoài domain trường (vd: `@gmail.com`) | Chặn truy cập. ⚠️ Giao diện hiện `Unable to sign in with Google. Please try again.` – **không** nhắc tới domain. Backend chặn bằng `allowed-domain: eiu.edu.vn` nhưng message bị frontend nuốt. | Section 3.2.1 (FR-2), 4.2.1 |
| **TC-05** | Xác thực & Quản lý Người dùng | Thiết lập tài khoản Google lần đầu | Click **`Complete Setup`** | Người dùng mới đăng nhập Google lần đầu; form chỉ có **`IRN`** · **`Password`** · **`Confirm Password`** (`FirstTimeSetupUI.jsx:126-185`). ⚠️ Ma trận cũ ghi thêm `Name` và `Ngày sinh (tùy chọn)` – **cả hai đều không có**; Ngày sinh đã bị xóa khỏi toàn bộ SUT (`grep -rn dateOfBirth` = 0 dòng ở `backend/src/main/java` và `frontend/src`, SUT `b17d855`) | Liên kết tài khoản Google, tạo hồ sơ và chuyển hướng vào dashboard. ⚠️ Chưa kiểm chứng được (08/12/2026): đăng nhập Google luôn lỗi (DF-01) nên không tới được trang này. | Section 3.2.1 (FR-3), 3.4.2.1.1, 4.2.1 |
| **TC-06** | Xác thực & Quản lý Người dùng | Yêu cầu khôi phục mật khẩu qua email | Click "Forgot Password" -> Gửi liên kết | Địa chỉ email trường hợp lệ đã đăng ký | Tạo token đặt lại mật khẩu, gửi email xác nhận và hiển thị thông báo trên giao diện. | Section 3.2.1 (FR-4), 3.4.2.2, 4.2.1 |
| **TC-07** | Xác thực & Quản lý Người dùng | Đặt lại mật khẩu qua liên kết email | Mở link trong email -> Nhập mật khẩu mới -> Submit | Mật khẩu mới và xác nhận mật khẩu khớp nhau | Cập nhật mật khẩu thành công, chuyển hướng người dùng về trang đăng nhập. | Section 3.2.1 (FR-4), 3.4.2.2 |
| **TC-08** | Xác thực & Quản lý Người dùng | Giảng viên thêm tài khoản đơn lẻ | Click nút thêm sinh viên/tạo user | Mã IRN, Tên, Email và Vai trò (Role) | Tạo tài khoản thành công và hiển thị trong danh sách Quản lý Người dùng. | Section 3.4.2.5.1, 4.2.13 |
| **TC-09** | Xác thực & Quản lý Người dùng | Ghi danh hàng loạt sinh viên qua CSV | Trang **`Quarters`** → tải tệp lên | Tệp CSV với cột `irn`/`studentid`/`mssv` · `email` · `fullname`/`name` (`studentImport.js:1-23`) | ⚠️ **Không tạo được tài khoản bằng CSV.** Luồng có thật là `POST /api/lecturer/terms/{id}/students/import` → chỉ **ghi danh user đã tồn tại** vào quarter, không khớp thì đếm vào `notFound` (`TermService.java:285-291`). Backend có `POST /api/users/bulk` (`UserController.java:69`) nhưng **không chỗ nào ở frontend gọi** nó, và `/user-management` không có ô tải CSV. Kết quả đúng: báo số ghi danh thành công / đã có trong quarter / không tìm thấy | Section 3.4.2.5.1, 4.2.13 |
| **TC-10** | Xác thực & Quản lý Người dùng | Giảng viên cập nhật thông tin user | Click Edit trên dòng user -> Click Save | Chỉnh sửa Tên, Email, IRN hoặc Vai trò. ⚠️ **Không còn ô Ngày sinh** – `normalizeUser` thay bằng `currentQuarter` (`UserManagement.jsx:54`), `UserService.createUser` đã bỏ `setDateOfBirth` | Cập nhật thông tin trong cơ sở dữ liệu thành công qua giao diện. | Section 3.4.2.5.2, 4.2.13 |
| **TC-11** | Xác thực & Quản lý Người dùng | Giảng viên đổi mật khẩu trực tiếp | Click Reset Password cho user cụ thể | Mật khẩu mới cho tài khoản được chọn | Cập nhật mật khẩu trực tiếp cho tài khoản từ trang Quản lý Người dùng. | Section 4.2.13 |
| **TC-12** | Xác thực & Quản lý Người dùng | Vô hiệu hóa tài khoản (Soft-delete) | Click Delete trên dòng user -> Xác nhận | Tài khoản người dùng đang hoạt động | Chuyển trạng thái tài khoản thành không hoạt động (inactive) thay vì xóa vĩnh viễn. | Section 3.4.2.5.2, 4.2.13 |
| **TC-13** | Nộp bài & Chấm điểm (Sinh viên) | Chọn bài tập (Lab) từ Dashboard | Click vào Card bài tập | Thẻ bài tập (Lab card) | Điều hướng đến khu vực nộp bài, hiển thị số lần nộp và điểm cao nhất. | Section 3.2.2 (FR-5), 4.2.2 |
| **TC-14** | Nộp bài & Chấm điểm (Sinh viên) | Nộp thư mục bài làm qua Dropzone | Kéo thả thư mục vào vùng Dropzone | Thư mục chuẩn `<<IRN>>_<<Name>>_lab_N/challenge_N` chứa file `.java` và `.mmd` | Phân tích đường dẫn tương đối, tự động biên dịch, chấm điểm và hiển thị tổng điểm. | Section 3.2.2 (FR-6, FR-7), 3.4.2.3, 3.7, 4.2.2 |
| **TC-15** | Nộp bài & Chấm điểm (Sinh viên) | Xử lý thư mục sai định dạng tên | Kéo thả thư mục vào Dropzone | Thư mục hoặc thư mục con sai quy chuẩn đặt tên | Các thử thách không khớp tên nhận 0 điểm, hệ thống vẫn chấm các file hợp lệ còn lại. | Section 3.6.4, 3.7 |
| **TC-16** | Nộp bài & Chấm điểm (Sinh viên) | Đánh giá Trụ cột 1 (Sơ đồ MMD) | Tải lên qua Dropzone | Tệp `.mmd` có quan hệ lớp sai lệch một phần | Thành phần sai trong sơ đồ nhận 0 điểm, các phần đúng được chấm theo rubric. | Section 3.2.2 (FR-8), 3.2.4 (FR-14), 3.6.1 |
| **TC-17** | Nộp bài & Chấm điểm (Sinh viên) | Đánh giá Trụ cột 2 (Declaration Test) | Tải lên qua Dropzone | Mã nguồn `.java` khớp thuộc tính một phần (vd: sai access modifier) | So sánh qua Reflection và cấp điểm phần trăm một phần (partial credit). | Section 3.2.2 (FR-8), 3.2.4 (FR-14, FR-15), 3.6.2 |
| **TC-18** | Nộp bài & Chấm điểm (Sinh viên) | Đánh giá Trụ cột 3 (Operational Testcases) | Tải lên qua Dropzone | Mã nguồn đã biên dịch được đánh giá với các assertion động | Thực thi code qua Reflection, xác thực kết quả và trả về trạng thái pass/fail. | Section 3.2.2 (FR-8), 3.2.4 (FR-14), 3.6.3 |
| **TC-19** | Nộp bài & Chấm điểm (Sinh viên) | Tính điểm Lab khi thiếu trụ cột rubric | Tải lên bài nộp | Thử thách được cấu hình thiếu trụ cột MMD trong rubric | Bỏ qua trụ cột bị thiếu, tự động gom điểm từ các trụ cột còn lại. | Section 3.6.4 |
| **TC-20** | Nộp bài & Chấm điểm (Sinh viên) | Xử lý thử thách bị bỏ quên trong Lab | Tải lên bài nộp | Bài nộp thiếu thư mục con của một challenge (vd thiếu `challenge_2`) | Thử thách thiếu nhận 0 điểm, tổng điểm Lab phản ánh trọng số toàn bộ thử thách. | Section 3.6.4 |
| **TC-21** | Nộp bài & Chấm điểm (Sinh viên) | Xem phản hồi chi tiết theo từng trụ cột | Click các tab kết quả (Declaration, MMD, Testcase) | Kết quả chấm bài hoàn tất | Hiển thị chi tiết lỗi cụ thể và phân rã điểm số từng trụ cột trên giao diện. | Section 3.2.2 (FR-8), 3.4.2.3 |
| **TC-22** | Nộp bài & Chấm điểm (Sinh viên) | Xem lịch sử nộp bài (Submission History) | Click menu/liên kết Lịch sử nộp bài | Bản ghi lịch sử nộp bài cá nhân | Liệt kê danh sách các lần nộp theo thời gian, thời điểm nộp và điểm số từng thử thách. | Section 3.2.2 (FR-9), 3.2.4 (FR-16), 4.2.6 |
| **TC-23** | Quản lý của Giảng viên | Tạo và xóa cấu trúc Lab trong rubric | Click Create/Delete Lab trên sidebar thanh bên | Tên Lab và chi tiết cấu trúc | Thêm hoặc gỡ bỏ nút Lab khỏi cây phân cấp, cập nhật giao diện chính. | Section 4.2.9 |
| **TC-24** | Quản lý của Giảng viên | Định nghĩa cấu trúc lớp và thành phần | Chọn Class -> Click Add Field/Method/Constructor | Các modifier, kiểu dữ liệu, tham số phương thức, cờ abstract | Lưu và cập nhật quy tắc khai báo lớp trong giao diện `ClassDetailPanel`. | Section 3.2.3 (FR-10), 3.4.2.4, 4.2.10 |
| **TC-25** | Quản lý của Giảng viên | Định nghĩa quan hệ sơ đồ UML MMD | Click tab **MMD Relationships** -> Add Relationship | Lớp nguồn (Source), Loại quan hệ, Lớp đích (Target) | Lưu quy tắc quan hệ MMD dùng cho việc đánh giá sơ đồ cấu trúc `.mmd`. | Section 3.4.2.4, 4.2.10 |
| **TC-26** | Quản lý của Giảng viên | Cấu hình test case vận hành & hiển thị | Click tab Operational Testcases -> Add Testcase | Tên method, tham số đầu vào, kết quả mong đợi, cấu hình hiển thị (Example/Hidden) | Lưu test case; phân biệt hiển thị đầy đủ I/O (Example) hoặc chỉ ẩn kết quả pass/fail (Hidden). | Section 3.2.3 (FR-10), 3.4.2.4, 4.2.12 |
| **TC-27** | Quản lý của Giảng viên | Chạy thử test case (Dry-run) với mã nguồn mẫu | Click nút Dry-run | Tệp mã nguồn Java tham chuẩn | Thực thi các test case vận hành với mã nguồn tham chiếu và trả kết quả thành công/thất bại. | Section 4.2.12 |
| **TC-28** | Quản lý của Giảng viên | Theo dõi bảng điều khiển chấm bài trực tiếp | Chọn Lab -> Xem Dashboard | Dữ liệu bài nộp trực tiếp từ sinh viên | Hiển thị tổng số bài nộp, điểm trung bình, biểu đồ cột phân phối và tự động làm mới real-time. | Section 3.2.3 (FR-11), 4.2.7 |
| **TC-29** | Quản lý của Giảng viên | Xem ma trận điểm và lịch sử sinh viên | Click vào dòng sinh viên trong Grade Matrix | Ma trận điểm 2 chiều giữa sinh viên và các bài tập | Làm nổi bật hàng sinh viên được chọn và điều hướng mở chi tiết lịch sử nộp bài. | Section 4.2.8 |
| **TC-30** | Quản lý của Giảng viên | Xuất dữ liệu ma trận điểm và danh sách | Click nút Export -> Chọn định dạng | Định dạng tệp xuất (Excel, PDF, SVG) | Hệ thống khởi tạo và tải xuống tệp báo cáo điểm số đúng theo định dạng yêu cầu. | Section 3.2.3 (FR-13), 4.2.8 |
| **TC-31** | Quản lý của Giảng viên | Kiểm soát truy cập phân quyền theo Role | Đăng nhập tài khoản Student -> Truy cập route giảng viên | Token phiên làm việc của sinh viên | Hệ thống chặn truy cập, trả về lỗi 403 (Forbidden) đối với các chức năng độc quyền của giảng viên. | Section 3.2.3 (FR-16), 3.4.1, 4.2.1 |
