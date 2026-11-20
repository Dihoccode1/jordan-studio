# Đối chiếu 14 Use Case

| UC   | Triển khai                                                                         | Điểm truy cập                    |
| ---- | ---------------------------------------------------------------------------------- | -------------------------------- |
| UC01 | Đăng ký, đăng nhập email, đăng xuất, thông tin và địa chỉ mặc định, đổi mật khẩu   | /login, /account                 |
| UC02 | Danh mục, chi tiết, từ khóa, khoảng giá, sắp xếp, phân trang                       | /shop, /product/:slug            |
| UC03 | Giỏ có đăng nhập, thêm/cập nhật/xóa SKU theo size/màu                              | /cart                            |
| UC04 | Kiểm tra lại giá/tồn, địa chỉ người nhận, voucher, phí ship, snapshot và giữ hàng  | /checkout                        |
| UC05 | COD, báo chuyển khoản/Admin xác nhận, cổng thành công/thất bại, hoàn tiền mô phỏng | /orders/:id                      |
| UC06 | Đơn mới trước, xem chi tiết/lịch sử, quyền sở hữu, hủy PENDING                     | /orders                          |
| UC07 | Đăng nhập quản trị riêng, kiểm tra vai trò                                         | /admin/login                     |
| UC08 | Tạo khách hàng, khóa/mở khóa, đặt mật khẩu tạm và thu hồi phiên                    | /admin/users                     |
| UC09 | Danh mục, sản phẩm, ảnh URL hoặc upload, thêm SKU, ẩn/xóa có kiểm tra lịch sử      | /admin/products                  |
| UC10 | Phiếu nhiều SKU, tìm SKU/phiếu, sửa nháp, hoàn thành tính giá bình quân            | /admin/receipts                  |
| UC11 | Giá vốn, tỷ lệ lợi nhuận, giảm sản phẩm, giá bán, quản trị voucher                 | /admin/products, /admin/vouchers |
| UC12 | Lọc ngày/trạng thái/từ khóa, sắp phường/xã, xác nhận/xuất/giao/hủy/trả/hoàn tiền   | /admin/orders                    |
| UC13 | Tồn hiện tại/quá khứ, lượng giữ, lịch sử nhập–xuất, ngưỡng cảnh báo                | /admin/inventory                 |
| UC14 | Doanh thu ngày/tháng/năm, nhập/xuất, bán chạy, tồn nhiều, xuất CSV                 | /admin/reports                   |

Thanh toán/vận chuyển được mô phỏng theo quyết định đã chốt. Không gửi email, không kết nối tài khoản ngân hàng, không tạo vận đơn thật. Giảm giá sản phẩm là phần cấu hình triển khai có thể đặt 0; voucher có thể tắt. Bộ dữ liệu mẫu và mức phí ship mẫu không phải báo giá hay biểu phí của hãng.
