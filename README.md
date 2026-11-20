# Jordan Studio

Cửa hàng Jordan full stack bằng **JavaScript**, **React + Vite + Tailwind CSS + shadcn/ui**, **Express** và **PostgreSQL**. Hai vai trò User/Admin; tồn theo size EU và màu. Thanh toán và giao hàng mô phỏng.

## Bản demo trực tuyến

- Cửa hàng: https://jordan-studio-eight.vercel.app
- Quản trị: https://jordan-studio-eight.vercel.app/admin
- API: https://jordan-studio-api.onrender.com/api/health
- Source riêng tư: https://github.com/Dihoccode1/jordan-studio

Thông tin đăng nhập online được lưu riêng tại `.local/demo-online-access.txt` trên máy đã dựng dự án, không được commit. Tài khoản Admin là `admin@jordan.local`, khách demo là `user@jordan.local`. Các nút thanh toán và QR chỉ dùng mô phỏng, không chuyển tiền thật.

## Bắt đầu

Yêu cầu Node >=22.12, npm và PostgreSQL. Từ thư mục gốc:

```sh
npm ci
```

Sao chép `apps/api/.env.example` thành `apps/api/.env.local`, đặt `DATABASE_URL`, `SEED_ADMIN_PASSWORD`, `SEED_CUSTOMER_PASSWORD`. Các mật khẩu chỉ dùng cho dữ liệu demo; không đưa vào Git.

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

Frontend: http://127.0.0.1:5173. API: http://127.0.0.1:4000/api/health. Admin: http://127.0.0.1:5173/admin. Tài khoản Admin theo `SEED_ADMIN_EMAIL`, khách demo là `user@jordan.local`; mật khẩu theo biến seed. Seed không ghi đè dữ liệu/mật khẩu đã tồn tại.

Trong môi trường đã dựng ở máy này, PostgreSQL riêng của dự án dùng cổng **55432** và data directory `.local/postgres`; tài khoản demo được lưu tại `.local/demo-access.txt`. Tệp này bị Git bỏ qua. Nếu server PostgreSQL đã dừng, chạy từ gốc dự án trong PowerShell:

```powershell
& 'C:/Program Files/PostgreSQL/18/bin/pg_ctl.exe' -D '.local/postgres' -l '.local/postgres.log' -o '-p 55432 -h 127.0.0.1' start
```

Trên máy khác có thể dùng `compose.yaml` với biến `POSTGRES_PASSWORD` do bạn đặt, hoặc một PostgreSQL có sẵn. Không dùng thông số cổng/tài khoản trust cục bộ cho môi trường public.

## Kiểm thử và build

```sh
npm run build
npm test
```

Kiểm thử tích hợp yêu cầu `TEST_DATABASE_URL` riêng với tên database kết thúc `_test` và hai biến mật khẩu seed. Bộ test xóa và khởi tạo lại **schema public của database kiểm thử**. Không trỏ vào database thật. Test sẽ từ chối database không có hậu tố `_test`.

## Tài liệu kỹ thuật

- [Kiến trúc và mô hình dữ liệu](docs/architecture.md)
- [Hợp đồng API OpenAPI](docs/openapi.json)
- [Đối chiếu 14 Use Case](docs/use-case-coverage.md)
- [Nguồn ảnh](docs/assets.md)
- Migration SQL: `apps/api/db`

## Triển khai Supabase và Render

1. Dùng một Supabase project riêng. Lấy kết nối PostgreSQL dạng session pooler nếu môi trường Render không có IPv6. Không dùng anon key làm DATABASE_URL. Tạo cấu hình bí mật trực tiếp tại Render.
2. Deploy backend từ repository này với `render.yaml`. Nó chỉ tạo một web service, không tạo database Render. Đặt `DATABASE_URL`, `WEB_ORIGIN` là origin frontend HTTPS, `DB_SSL=true`. Build chỉ cài workspace API; start chạy server. Áp dụng migration trước bằng kết nối quản trị, tách khỏi tài khoản runtime.
3. Migration RLS chặn truy cập trực tiếp từ anon/authenticated. Backend dùng role runtime chỉ có quyền đọc/ghi đúng 17 bảng ứng dụng và policy RLS tương ứng; không cấp quyền tạo schema hay sở hữu bảng. Không seed vào project dùng chung hoặc tự ý ghi đè dữ liệu.
4. Seed lần đầu bằng Render Shell với biến `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_CUSTOMER_PASSWORD` riêng của demo. Không đưa mật khẩu seed vào frontend.

## Triển khai Vercel

Sau khi có URL Render thực tế:

```sh
node scripts/configure-vercel.mjs https://YOUR-API.onrender.com
```

Script ghi `vercel.json` với rewrite `/api/*` sang Render, trước fallback React Router. Commit cấu hình đó. Trên Vercel chọn root là **gốc repository**, build `npm run build`, output `apps/web/dist`. Để trống `VITE_API_URL` để dùng cùng origin. `WEB_ORIGIN` ở Render phải khớp origin Vercel. Không thêm dấu `/` ở cuối danh sách origin.

`vercel.json` ban đầu chỉ có fallback SPA; **phải cấu hình URL backend trước khi deploy bản dùng đầy đủ API**. Không dùng URL localhost trong môi trường public. `VITE_API_URL` chỉ là tùy chọn gọi thẳng backend; cách này cần CORS và cookie cross-site, nên ưu tiên rewrite cùng origin.

## Chạy thử luồng nghiệp vụ

1. Đăng nhập khách, chọn size còn hàng và thêm giỏ.
2. Nhập địa chỉ checkout, thử `WELCOME10`, tính phí rồi xác nhận.
3. COD: Admin xác nhận → xuất kho → giao thành công. Gateway: khách mô phỏng thanh toán trước, sau đó Admin xử lý. Bank: khách báo đã chuyển, Admin xác nhận nhận tiền.
4. Kiểm tra số lượng giữ/xuất, lịch sử đơn và báo cáo doanh thu.
5. Tạo phiếu nhập nhiều SKU, lưu nháp, sửa và hoàn thành; kiểm tra giá bình quân và tồn.

Mức phí mẫu: TP.HCM 25.000đ/2kg, Hà Nội 35.000đ/2kg, địa chỉ khác 40.000đ/2kg; kg thêm 5.000/7.000/8.000đ. Admin sửa tại mục Phí vận chuyển. Đây là **mức phí mô phỏng**, không phải biểu phí vận chuyển Việt Nam.
