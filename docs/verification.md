# Kết quả kiểm tra

## Build và kiểm thử tự động

- Vite production build thành công. Tách mã quản trị khỏi bundle cửa hàng bằng lazy loading.
- 12 kiểm thử backend vượt qua trên PostgreSQL thật, database `jordan_test` riêng.
- Đã kiểm tra quyền Admin/quyền sở hữu đơn; hai khách mua đôi cuối; idempotency khi tạo đơn; snapshot giá; từ chối tổng tiền client sai; thanh toán thất bại và đơn hết hạn; xuất kho một lần; hủy và nhận hàng trả thực tế; giá vốn bình quân; chuyển khoản xác nhận thủ công; khóa tài khoản và bắt buộc đổi mật khẩu tạm.
- OpenAPI 3.1 mô tả 43 đường dẫn và 51 operation không trùng operationId.

## Kiểm tra luồng trên trình duyệt

Luồng local đã thực hiện bằng UI: đăng nhập khách → chọn size 42 → thêm giỏ → checkout, voucher và phí ship → tạo đơn → thanh toán mô phỏng → đăng nhập Admin → xác nhận → xuất kho → giao thành công → xem báo cáo. Doanh thu tiền hàng sau voucher và phí ship được tách đúng.

Trên bản online đã xác minh trang chủ, ảnh sản phẩm, đăng nhập Admin và dashboard lấy số liệu Supabase. Đã kiểm tra bố cục desktop và không tràn ngang ở breakpoint mobile. Cookie HttpOnly được dùng qua rewrite cùng origin.

## Kiểm tra Vercel đến Render đến Supabase

- Frontend và backend được deploy từ repository riêng tư, nhánh `codex/jordan-studio`.
- `/api/health` trả 200 ở cả Render và domain Vercel.
- 17 request smoke test online qua domain Vercel đã vượt qua: đăng nhập khách/Admin; từ chối quyền khách vào quản trị; tra cứu giày; giỏ; tính tiền; tạo/retry cùng đơn; thanh toán; xác nhận/xuất/giao; báo cáo; nhập bổ sung và từ chối hoàn thành phiếu lần hai.
- Yêu cầu ghi từ Origin không được phép trả 403.
- Role database runtime không có quyền CREATE schema, không sở hữu bảng; anon không đọc được users. Kết nối TLS xác minh CA và hostname thành công.

## Phạm vi mô phỏng

Không có giao dịch ngân hàng hay vận đơn thật. QR chuyển khoản chứa mã đơn và số tiền dạng dữ liệu demo, không phải VietQR. Dữ liệu khởi tạo gồm 4 mẫu giày, 36 SKU và biểu phí Admin sửa được. Danh sách quản trị và sổ kho có giới hạn số bản ghi như mô tả ở tài liệu kiến trúc. Bộ dọn đơn hết hạn hoạt động khi backend đang chạy hoặc được đánh thức, không phải hệ thống lập lịch độc lập.
