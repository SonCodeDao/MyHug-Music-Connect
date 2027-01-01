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

- Đã triển khai ghép nối PIN có hạn, token phiên ngẫu nhiên, giới hạn thử PIN, xác thực lệnh và kiểm tra Host/Origin. Dashboard chỉ hiển thị QR ghép nối trực tiếp, không hiện PIN dự phòng; điện thoại chỉ cần nhập PIN khi không quét được QR.
- Extension dùng quyền alarms để tự thử kết nối lại và host YouTube Music cùng loopback. Không đọc cookie hoặc thông tin đăng nhập. Server tự xóa trạng thái bài hát cũ khi extension hoặc tab YouTube Music mất kết nối để điện thoại không hiển thị bài cũ như đang phát.
- Điều khiển play/pause, previous/next, seek, volume và mute qua media element, thanh âm lượng thật của thanh trình phát YouTube Music và nút giao diện. Âm lượng được điều khiển bằng chính slider của YouTube Music nên giữ nguyên khi đổi bài.
- Tìm kiếm mở trang kết quả thật của YouTube Music trên PC, đọc tên bài, nghệ sĩ, artwork và phát đúng bài khi chọn. Pause/seek/volume có acknowledgement, timeout và thông báo lỗi riêng; thanh kéo được debounce trước khi gửi lệnh.
- Artwork lấy từ thanh trình phát được nâng lên bản 544×544 khi URL hỗ trợ tham số kích thước; ảnh nhỏ hơn 180px được hiển thị thu nhỏ để không bị nhòe. Nền lấy từ artwork hiện tại, có gradient dự phòng và chuyển mượt khi đổi bài.
- Giao diện dùng logo MH ở header, dark mode, responsive iPhone/Android với safe area, tôn trọng prefers-reduced-motion. Một badge trạng thái phân biệt mất kết nối máy tính, chưa thấy extension, chưa mở YouTube Music và trình phát sẵn sàng.
- Tìm kiếm đọc kết quả đã render trong trang YouTube Music trên PC; bấm một kết quả sẽ phát bài thật trong YTM. App có thể yêu cầu đọc queue đang mở và playlist từ Library; chọn mục gửi lệnh cho tab YTM phát thật. Các mục này phụ thuộc DOM mà YTM render và cần reload extension sau khi build.
- Shuffle, repeat và like chưa được kiểm chứng/triển khai trong giao diện điện thoại.
- Chưa kiểm thử trên điện thoại thật. YTM có thể thay đổi DOM, nên cần kiểm tra sau khi extension được nạp lại.
- Automated tests hiện bao phủ allowlist lệnh và validation cơ bản. Không có test tích hợp browser/YouTube Music.

## Khắc phục nhanh

- Extension offline: mở `chrome://extensions` hoặc `edge://extensions`, kiểm tra MyHug đã bật; tải lại tab YouTube Music.
- Không thấy bài hát: phát một bài trong tab YTM và xác nhận extension được phép chạy trên `music.youtube.com`.
- Điện thoại không mở được địa chỉ LAN: xác nhận hai thiết bị cùng Wi-Fi và Windows Firewall cho phép Node.js trên mạng Private. Không tắt Firewall.
- PIN hết hạn: tải lại dashboard để lấy PIN mới.


