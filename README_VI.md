# MyHug Music Connect

Điều khiển YouTube Music đang mở trên máy tính Windows từ điện thoại cùng mạng nội bộ. Nhạc tiếp tục phát trong YouTube Music chính thức.

## Cài đặt lần đầu

1. Cài Node.js LTS 20 trở lên từ trang chính thức [nodejs.org](https://nodejs.org/).
2. Chạy `SETUP.cmd` trong thư mục dự án. Script cài dependency và build server, giao diện web cùng extension.
3. Mở `chrome://extensions` trong Chrome hoặc `edge://extensions` trong Edge.
4. Bật Developer mode, chọn **Load unpacked**, rồi chọn thư mục `extension` trong dự án.
5. Mở `https://music.youtube.com` và đăng nhập nếu cần. Giữ tab mở.

## Khởi chạy và kết nối điện thoại

1. Chạy `START.cmd`. Dashboard mở ở `http://127.0.0.1:47831/dashboard`.
2. Dashboard hiển thị địa chỉ LAN, QR và PIN dùng một lần. Quét QR trên Safari/Chrome điện thoại cùng Wi-Fi để ghép nối trực tiếp. QR dùng một lần, hết hạn sau 5 phút. Nếu nhập địa chỉ LAN thủ công, dùng PIN dự phòng.
3. Khi extension và trình phát kết nối, nút phát/tạm dừng, bài trước/sau, timeline, âm lượng và mute điều khiển YouTube Music.
4. Chạy `STOP.cmd` để dừng đúng tiến trình server MyHug.

Server dùng HTTP và WebSocket không mã hóa trên LAN. Chỉ chạy trên mạng riêng đáng tin cậy. Server không mở port router và không tự thêm quy tắc Windows Firewall. Nếu Windows Firewall chặn truy cập từ điện thoại, cần tự cho phép Node.js trên **Private networks** trong Windows Security. Không bật quyền mạng công cộng.

## Trạng thái và giới hạn hiện tại

- Đã triển khai ghép nối PIN có hạn, token phiên ngẫu nhiên, giới hạn thử PIN, xác thực lệnh và kiểm tra Host/Origin.
- Extension dùng quyền alarms để tự thử kết nối lại và host YouTube Music cùng loopback. Không đọc cookie hoặc thông tin đăng nhập.
- Điều khiển play/pause, previous/next, seek, volume và mute qua media element hoặc nút giao diện.
- Có tìm kiếm qua trang kết quả YouTube Music trên PC và chọn bài để phát. Tìm kiếm chuyển trang YTM trên PC. Chức năng này cần xác nhận trên phiên YTM thực tế sau khi reload extension. Queue, shuffle, repeat và like chưa được triển khai.
- Chưa xác minh selector trên phiên YouTube Music thực tế hoặc kiểm thử trên điện thoại thật. YTM có thể thay đổi DOM, nên cần kiểm tra sau khi extension được nạp.
- Automated tests hiện bao phủ allowlist lệnh và validation cơ bản. Không có test tích hợp browser/YouTube Music.

## Khắc phục nhanh

- Extension offline: mở `chrome://extensions` hoặc `edge://extensions`, kiểm tra MyHug đã bật; tải lại tab YouTube Music.
- Không thấy bài hát: phát một bài trong tab YTM và xác nhận extension được phép chạy trên `music.youtube.com`.
- Điện thoại không mở được địa chỉ LAN: xác nhận hai thiết bị cùng Wi-Fi và Windows Firewall cho phép Node.js trên mạng Private. Không tắt Firewall.
- PIN hết hạn: tải lại dashboard để lấy PIN mới.


