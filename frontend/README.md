# 📸 Cute Model AI Studio: Hệ Thống Quản Lý Nhân Vật Nhất Quán

**Cute Model AI Studio** là một nền tảng chuyên dụng dành cho các nhà sáng tạo nội dung AI, giúp xây dựng và duy trì tính nhất quán của nhân vật (Character Consistency) trên quy mô lớn. Ứng dụng kết hợp sức mạnh của **Gemini 2.5 Flash Image** với hệ thống lưu trữ đám mây **Supabase** để tạo ra một quy trình sản xuất hình ảnh chuyên nghiệp, ổn định và có thể mở rộng.

---

## 🚀 Tính năng nổi bật (Key Features)

### 1. 🧬 Hệ thống Định danh Nhân vật (Identity System)
- **Identity Lockdown**: Sử dụng kỹ thuật Prompt Engineering nâng cao kết hợp với **Reference Image** để "khóa" các đặc điểm khuôn mặt, sắc tộc và vóc dáng.
- **Identity Calibration**: Tính năng tạo ảnh chân dung chuẩn (Base Portrait) để làm mốc tham chiếu cho các lần tạo sau.
- **Vietnamese Focus**: Tối ưu hóa đặc biệt cho các nét đặc trưng của người Việt Nam (Kinh), tránh hiện tượng "lai" phong cách K-Pop hay C-Pop.

### 2. 🎬 Cinematic Shot Bundles (Gói Góc Quay)
- **Quản lý Góc máy Tập trung**: Cho phép tạo các gói góc chụp (Close-up, Wide Shot, Low Angle...) có thể tái sử dụng cho bất kỳ bối cảnh nào.
- **Batch Shot Generation**: Khi thêm một bối cảnh vào hàng đợi, hệ thống tự động nhân bản bối cảnh đó theo danh sách các góc máy đã chọn, giúp tạo ra một bộ ảnh đa dạng góc nhìn chỉ với 1 click.

### 3. ⚡ Hàng đợi Sản xuất Thông minh (Async Queue)
- **Tự động hóa hoàn toàn**: Đăng ký hàng loạt yêu cầu và để hệ thống tự xử lý ngầm.
- **Cơ chế Pause/Resume**: Cho phép tạm dừng khi cần thiết hoặc tự động dừng khi gặp lỗi Quota (429) để bảo vệ tài khoản.
- **Persistence Queue**: Trạng thái hàng đợi được đồng bộ với Supabase, đảm bảo không mất tiến trình khi F5 hoặc chuyển thiết bị.

### 4. ☁️ Tích hợp Supabase & Cloud Storage
- **Đồng bộ thời gian thực**: Toàn bộ Profile, Scenarios và Settings được lưu trữ trên PostgreSQL.
- **Storage Management**: Hình ảnh được tự động upload lên Supabase Storage thay vì lưu Base64 cục bộ, giúp tăng tốc độ tải trang và tối ưu bộ nhớ trình duyệt.

### 5. 📦 Xuất bản & Di động dữ liệu
- **Export All (ZIP)**: Đóng gói toàn bộ nhân vật và ảnh đã tạo theo cấu trúc thư mục logic.
- **JSON Portability**: Nhập/Xuất Profile nhân vật và Scenarios dưới dạng JSON để chia sẻ với cộng đồng.

---

## 🛠 Quy trình làm việc (Professional Workflow)

1.  **Thiết lập Profile**: Định nghĩa chi tiết các thông số nhân vật (khuôn mặt, vóc dáng, trang phục gốc).
2.  **Hiệu chuẩn (Calibrate)**: Nhấn "Generate Identity" để lấy ảnh tham chiếu đầu tiên.
3.  **Cấu hình Shot Bundles**: Tạo các gói góc máy (ví dụ: "Gói Lookbook" gồm 3 ảnh: Toàn thân, Cận mặt, Nghiêng).
4.  **Lập bối cảnh (Scenario)**: Tạo các bối cảnh (Cafe, Đường phố, Studio) và gán các Shot Bundle tương ứng.
5.  **Sản xuất hàng loạt**: Nhấn "Generate" tại các Scene để đẩy toàn bộ các góc máy vào hàng đợi.
6.  **Quản lý Gallery**: Duyệt ảnh và chọn ảnh đẹp nhất làm Reference Image mới để tinh chỉnh độ nhất quán.

---

## ⚙️ Thông số Kỹ thuật (Tech Stack)

- **Frontend**: React 19, Tailwind CSS (Cyber-dark UI).
- **AI Core**: `gemini-2.5-flash-image` (Tốc độ cao, hỗ trợ ảnh tham chiếu).
- **Backend**: Supabase (Database + Storage + Settings Persistence).
- **Utilities**: JSZip (Đóng gói), FileReader API (Xử lý ảnh).

---

## 💡 Mẹo để đạt độ đồng nhất cao nhất

- **Core Prompt**: Luôn bắt đầu bằng cụm từ "The EXACT same woman" và mô tả chi tiết các đặc điểm không đổi như nốt ruồi, dáng mũi và màu da.
- **Reference Image**: Chỉ nên "Lock" ảnh khi bạn thực sự hài lòng với khuôn mặt. Nếu ảnh mới đẹp hơn, hãy dùng tính năng "Set Identity" trong Preview để cập nhật mốc tham chiếu.
- **Lighting Consistency**: Sử dụng cùng một từ khóa ánh sáng (ví dụ: "Golden hour" hoặc "Soft studio light") cho cả bộ ảnh để duy trì sắc thái da (Skin tone).

---
*Dự án được tối ưu hóa cho các nhà sáng tạo nội dung AI chuyên nghiệp tại Việt Nam.*