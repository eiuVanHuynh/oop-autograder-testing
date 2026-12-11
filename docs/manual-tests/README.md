# Biên bản kiểm thử thủ công (X3)

Môi trường: https://oop-autograder-test.vercel.app/
Các TC này chưa tự động hóa được bằng Playwright. Mỗi TC có một file `TC-xx.md`; ảnh chụp để trong `evidence/`, đặt tên `TC-xx_buoc<N>.png` (ảnh của lần test trước: `evidence/lan-truoc/`).

| TC | Lý do chưa tự động | Cần có để làm | Trạng thái |
|---|---|---|---|
| TC-03 | Google OAuth, không có test hook | Email trường `@eiu.edu.vn` đã được giảng viên tạo user + thêm vào quarter hiện tại | **Fail** (DF-01) |
| TC-04 | Google OAuth, không có test hook | 1 Gmail ngoài trường | **Fail** (DF-02) |
| TC-05 | Cần đăng nhập Google lần đầu | Như TC-03, và **chưa từng** đăng nhập Google | **Blocked** (phụ thuộc DF-01: Google đăng nhập lỗi, không tới được /setup-account) |
| TC-06 | Cần nhận email reset | Email trường nhận được thư | **Pass** (lần trước Blocked, DF-03 đã đóng) |
| TC-07 | Cần link reset trong email | Link từ TC-06 | **Pass** (lần trước Blocked, DF-03 đã đóng) |

**Chuẩn bị cho TC-03/05:** lecturer vào Users -> Add New User (STUDENT, IRN, Full Name, Email @eiu.edu.vn, Password) -> Quarters -> thêm user vào quarter hiện tại. Không làm bước này thì Google báo "Unable to sign in with Google".

Thứ tự nên làm: TC-04 -> TC-05 -> TC-03; TC-06 -> TC-07.
Làm xong thì xóa user (Users -> thùng rác) để lần sau còn là "lần đầu".

Điền cột Trạng thái: `Pass` / `Fail` / `Blocked: <lý do>`.
Kết quả tổng hợp: `docs/testing/test-case-traceability.xlsx`.
Dữ liệu tạo ra khi test theo `docs/test-data-rules.md` và được dọn theo mục 5 của file đó.
