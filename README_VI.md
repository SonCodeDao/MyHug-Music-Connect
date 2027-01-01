# MyHug Music Connect

Điều khiển YouTube Music trên app desktop MyHug từ trình duyệt điện thoại cùng mạng nội bộ. Nhạc vẫn phát bằng YouTube Music chính thức trong Chrome do MyHug quản lý.

## Cài đặt lần đầu

1. Cài Node.js LTS 20 trở lên và Google Chrome.
2. Chạy `SETUP.cmd` trong thư mục dự án để build app desktop và web mobile.
3. Chạy `START.cmd`. MyHug sẽ mở một cửa sổ Chrome riêng cho YouTube Music. Đăng nhập YTM một lần trong cửa sổ đó; phiên này được lưu riêng với Chrome thường.

## Khởi chạy và kết nối điện thoại

1. Dashboard mở ở `http://127.0.0.1:47831/dashboard`.
2. Dashboard hiển thị địa chỉ LAN, QR và PIN dự phòng. Quét QR trên Safari/Chrome điện thoại cùng Wi-Fi để ghép nối trực tiếp, không cần nhập PIN. QR dùng một lần, hết hạn sau 5 phút. Nếu mở địa chỉ LAN thủ công, nhập PIN trên dashboard.
3. Khi app desktop và YTM kết nối, web trên điện thoại có thể tìm bài, xem queue/playlist, chọn bài và điều khiển phát.
4. Chạy `STOP.cmd` để dừng đúng tiến trình server MyHug.

Server dùng HTTP và WebSocket không mã hóa trên LAN. Chỉ chạy trên mạng riêng đáng tin cậy. Server không mở port router và không tự thêm quy tắc Windows Firewall. Nếu Windows Firewall chặn truy cập từ điện thoại, cần tự cho phép Node.js trên **Private networks** trong Windows Security. Không bật quyền mạng công cộng.

## Trạng thái và giới hạn hiện tại

- Đã triển khai ghép nối QR/PIN có hạn, token phiên ngẫu nhiên, giới hạn thử PIN, xác thực lệnh và kiểm tra Host/Origin. Quét QR ghép nối trực tiếp; PIN chỉ dùng khi mở địa chỉ LAN thủ công.
- App desktop khởi chạy Chrome riêng với hồ sơ MyHug để mở YouTube Music; lần đầu cần đăng nhập trong cửa sổ này. Không cần cài extension.
- Điều khiển play/pause, previous/next, seek, volume và mute qua media element, thanh âm lượng thật của thanh trình phát YouTube Music và nút giao diện. Âm lượng được điều khiển bằng chính slider của YouTube Music nên giữ nguyên khi đổi bài.
- Tìm kiếm trực tiếp trên YTM đã được kiểm tra. Web điện thoại có thể phát kết quả, thêm vào queue, mở queue/playlist và có nút trộn bài, lặp lại, thích. Queue và playlist cá nhân cần đăng nhập để kiểm tra trong phiên thật.
- Artwork Google được yêu cầu ở kích thước 1200×1200 khi URL hỗ trợ tham số kích thước; ảnh nhỏ hơn 180px được hiển thị thu nhỏ để không bị nhòe. Nền lấy từ artwork hiện tại, có gradient dự phòng và chuyển mượt khi đổi bài.
- Giao diện dùng logo MH ở header, dark mode, responsive iPhone/Android với safe area, tôn trọng prefers-reduced-motion. Một badge trạng thái báo app desktop và YTM đã kết nối.
- Điều khiển YTM phụ thuộc DOM mà YouTube Music render và có thể cần cập nhật khi YTM đổi giao diện.
- Chưa kiểm thử trên điện thoại thật. YTM có thể thay đổi DOM, nên cần cập nhật bộ điều khiển khi giao diện đổi.
- Automated tests hiện bao phủ allowlist lệnh và validation cơ bản. Không có test tích hợp browser/YouTube Music.

## Khắc phục nhanh

- Không thấy YTM: kiểm tra cửa sổ Chrome riêng do MyHug mở; đăng nhập và phát một bài.
- Không thấy playlist cá nhân: đăng nhập trong cửa sổ Chrome riêng do MyHug mở, rồi thử lại.
- Điện thoại không mở được địa chỉ LAN: xác nhận hai thiết bị cùng Wi-Fi và Windows Firewall cho phép Node.js trên mạng Private. Không tắt Firewall.
- PIN hết hạn: tải lại dashboard để lấy PIN mới.


