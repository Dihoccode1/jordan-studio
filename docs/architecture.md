# Kiến trúc Jordan Studio

## Phạm vi

Ứng dụng đồ án cửa hàng giày Jordan, một cửa hàng và một kho. React, Tailwind CSS và shadcn/ui ở frontend; JavaScript và Express ở backend; PostgreSQL trên Supabase. Toàn bộ giao dịch thanh toán và vận chuyển là mô phỏng. UI nền trắng tối giản. Không có deadline cố định.

## Cấu trúc và ranh giới

```text
apps/web       React SPA, Vite, giao diện khách hàng và quản trị
apps/api       Express, xác thực, module nghiệp vụ và PostgreSQL
apps/api/db    Migration SQL có phiên bản
apps/api/test  Unit test và kiểm thử tích hợp trên PostgreSQL thật
scripts        Cấu hình triển khai
docs           Thiết kế, hợp đồng API, đối chiếu Use Case
```

```mermaid
flowchart LR
  Browser[React trên Vercel] -->|HTTPS cùng origin qua /api| Proxy[Vercel rewrite]
  Proxy --> Express[Express trên Render]
  Express -->|pg Pool và TLS| DB[(PostgreSQL trên Supabase)]
  Worker[Bộ dọn đơn hết hạn trong Express] --> DB
```

Backend là một ứng dụng chia module. `auth` xác thực, `catalog` sản phẩm và giỏ, `orders` đặt hàng/thanh toán, `admin` nghiệp vụ quản trị, `inventory` nhập–xuất, `reports` thống kê. SQL được tham số hóa. Các giao dịch dùng một kết nối `pg` xuyên suốt BEGIN/COMMIT/ROLLBACK.

## Thiết kế dữ liệu

```mermaid
erDiagram
  users ||--o{ sessions : authenticates
  users ||--o{ orders : places
  users ||--o{ cart_items : owns
  categories ||--o{ products : contains
  products ||--|{ variants : has
  variants ||--o{ cart_items : selected
  orders ||--|{ order_items : snapshots
  variants ||--o{ order_items : purchased
  orders ||--o{ payments : records
  orders ||--o{ order_events : tracks
  vouchers |o--o{ orders : applied
  receipts ||--|{ receipt_items : contains
  variants ||--o{ receipt_items : received
  variants ||--o{ inventory_movements : changes
```

| Bảng                               | Nội dung và ràng buộc chính                                                                          |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------- |
| users                              | Email chuẩn hóa duy nhất; mật khẩu bcrypt; vai trò USER/ADMIN; khóa và bắt buộc đổi mật khẩu         |
| sessions                           | Chỉ lưu SHA-256 của token ngẫu nhiên; hạn dùng và tài khoản                                          |
| categories, products               | Mã/slug duy nhất, hình ảnh, giá vốn bình quân, tỷ lệ lợi nhuận, giảm giá, trạng thái hiển thị        |
| variants                           | SKU duy nhất; size EU và màu; số lượng thực tế, giữ hàng, cân nặng, ngưỡng cảnh báo                  |
| cart_items                         | Một dòng cho mỗi tài khoản và SKU; số lượng 1–99                                                     |
| orders                             | Giá tổng đã chốt, địa chỉ snapshot, phương thức và trạng thái thanh toán, hạn giữ, mốc xuất/giao/hủy |
| order_items                        | Snapshot tên, SKU, size, màu, đơn giá, giá vốn và số lượng                                           |
| vouchers                           | Mã, kiểu giảm, hạn, lượt dùng, đơn tối thiểu và giảm tối đa                                          |
| shipping_rates                     | Khu vực, danh sách tỉnh/thành khớp, phí cơ bản theo g, phí kg vượt mức và phí COD                    |
| receipts, receipt_items            | Phiếu nháp nhiều SKU; chỉ cập nhật kho khi hoàn thành                                                |
| inventory_movements                | Tồn đầu kỳ, nhập kho, xuất bán, hàng trả; không sửa lịch sử                                          |
| payments, order_events, audit_logs | Lịch sử kết quả mô phỏng, thay đổi đơn và thao tác nhạy cảm                                          |
| media                              | Ảnh PNG/JPEG/WebP tối đa 2 MB lưu PostgreSQL để không phụ thuộc ổ đĩa tạm Render                     |

CHECK của biến thể: `stock >= reserved >= 0`. Khả dụng = tồn thực tế − lượng giữ. Không cho nhập trực tiếp tồn trong màn hình sửa sản phẩm; tăng tồn qua phiếu nhập và sổ kho.

## Giao dịch giữ hàng và tính tiền

1. Khóa tài khoản để đồng bộ giỏ và chống tạo trùng request key.
2. Tìm đơn đã có với `(user_id, request_key)`; trả lại đơn đó khi client retry.
3. Khóa sản phẩm/SKU theo thứ tự ID; kiểm tra trạng thái và tồn khả dụng.
4. Khóa voucher nếu có, kiểm tra thời gian/lượt/đơn tối thiểu.
5. Tính tiền phía server và đối chiếu `expected_total`. Nếu giá đổi, trả HTTP 409 để khách xác nhận lại.
6. Tạo đơn và snapshot dòng hàng; tăng lượng giữ, tăng lượt voucher, xóa giỏ và ghi lịch sử trong cùng giao dịch.

Giá bán cơ bản = làm tròn giá vốn × (1 + tỷ lệ lợi nhuận). Áp dụng giảm giá sản phẩm rồi voucher. Tiền hàng sau voucher + phí ship = tổng thanh toán. Phí ship = phí cơ bản + ceil(kg vượt mức) × phí thêm + phí COD (nếu chọn COD). Mọi số tiền checkout được làm tròn VND, không nhận tổng tiền do client tự tính.

Giá vốn bình quân được tính trên tổng tồn thực tế của tất cả SKU thuộc sản phẩm, cộng số lượng và giá trị phiếu nhập. Làm tròn VND khi hoàn thành phiếu. Sổ tồn và giá vốn được cập nhật cùng giao dịch; phiếu hoàn thành không thể sửa hoặc hoàn thành lần hai.

## Trạng thái và thanh toán

```mermaid
stateDiagram-v2
  [*] --> PENDING: tạo đơn và giữ hàng
  PENDING --> CONFIRMED: Admin xác nhận
  PENDING --> CANCELLED: User hoặc Admin hủy, hoặc hết hạn
  CONFIRMED --> DELIVERED: đã xuất kho và giao thành công
  CONFIRMED --> CANCELLED: hủy trước xuất, hoặc xác nhận nhận hàng trả
  DELIVERED --> [*]
  CANCELLED --> [*]
```

Xuất hàng được lưu bằng `shipped_at`, không thêm trạng thái thứ năm. Xuất kho giảm đồng thời `stock` và `reserved`; khóa đơn và chỉ mục duy nhất trên sổ kho chống xuất trùng. User chỉ hủy đơn PENDING. Admin hủy trước xuất; sau xuất phải xác nhận hàng thực tế quay về cùng ghi chú trước khi tăng lại tồn. Đơn đã giao không được hủy bằng luồng thông thường.

COD không có hạn thanh toán trước. Giao thành công đồng thời ghi nhận PAID. BANK: khách báo chuyển khoản chỉ chuyển PENDING; Admin xác nhận thủ công. GATEWAY: nút mô phỏng thành công/thất bại tạo bản ghi thanh toán với transaction key duy nhất. Không tích hợp ngân hàng thật.

Đơn BANK/GATEWAY chưa thanh toán hết hạn sau 15 phút. Bộ dọn chạy mỗi 30 giây, khi mở chức năng đơn và kiểm tra lại trong lúc thanh toán. Khi Render tạm dừng, việc dọn thực hiện khi server hoạt động lại; không cam kết dọn đúng giây thứ 900. Đơn đã thanh toán không tự hết hạn. Đơn đã trả tiền rồi bị hủy chuyển REFUND_PENDING; Admin hoàn tiền mô phỏng để chuyển REFUNDED.

## Quyết định triển khai được cụ thể hóa

- Doanh thu tiền hàng = subtotal − voucher của đơn DELIVERED và PAID; không gồm phí ship. Báo cáo tách phí ship và tổng tiền thu. Lọc theo ngày giao tại Asia/Ho_Chi_Minh.
- Sản phẩm bán chạy xếp theo số lượng trên các đơn đủ điều kiện doanh thu. Doanh số gộp ở bảng sản phẩm chưa phân bổ voucher.
- Tồn quá khứ lấy tổng sổ kho tới thời điểm chọn. Lượng giữ hiện tại không được áp ngược cho quá khứ.
- Phiếu nhập dùng giá vốn cấp sản phẩm, tồn kho cấp SKU. Ảnh dùng chung cấp sản phẩm. Mỗi phối màu có thể có nhiều size.
- Giới hạn đồ án: 1 đơn tối đa 2 tỷ VND, 99 đôi mỗi SKU trong giỏ; danh sách quản trị giới hạn 500 bản ghi, lịch sử kho giới hạn 500. Mở rộng phân trang quản trị nếu vận hành ở quy mô lớn hơn.

## Bảo mật

Cookie HttpOnly, Secure khi production; không lưu token trong localStorage. Kiểm tra phiên và tình trạng khóa mỗi request. CORS allowlist và kiểm tra Origin cho request ghi dữ liệu. Vercel rewrite cùng origin giúp không phụ thuộc cookie bên thứ ba. Không đưa DATABASE_URL vào biến VITE_.

Mật khẩu băm bcrypt, đăng nhập giới hạn tần suất. Khóa/đặt lại mật khẩu thu hồi phiên; khách phải đổi mật khẩu tạm trước khi giao dịch. RLS bật trên các bảng ứng dụng, thu hồi quyền anon/authenticated của Supabase; Express dùng role runtime riêng chỉ có USAGE schema và SELECT/INSERT/UPDATE/DELETE trên 17 bảng ứng dụng, cùng policy RLS dành riêng cho role này; không sở hữu bảng hoặc có quyền DDL. Migration chạy qua kết nối quản trị. Không mở Data API trực tiếp cho trình duyệt. TLS không vô hiệu hóa xác minh chứng chỉ.

Ảnh tải lên kiểm tra MIME, chữ ký file và dung lượng. Dữ liệu nhập được kiểm tra tại frontend lẫn API; không nhận role, user_id hay giá từ khách để quyết định nghiệp vụ.
