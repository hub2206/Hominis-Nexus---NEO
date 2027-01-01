# Hominis Nexus

Web đọc tiểu thuyết tiếng Việt, có tranh và chú thích. Dùng Node.js 24 với SQLite tích hợp. Không cần cài gói npm.

## GitHub Pages

[Đọc Hominis Nexus](https://hub2206.github.io/Hominis-Nexus---NEO/) trên GitHub Pages. Nguồn triển khai là thư mục gốc của nhánh `main`. Giữ tệp `.nojekyll` để trình đọc nhận nguyên văn Markdown. Chỉ đưa chương đã duyệt vào kho công khai. Giữ số chương gốc trong tên tệp và trong danh sách `data-pages` của `index.html` ở thư mục gốc, theo thứ tự tăng dần. Ví dụ, khi phát hành chương III, thêm `chapters/03.md` và chèn `03` giữa `02` và `05`. Nút chuyển chương đi theo danh sách đã phát hành.

Trên Pages, nút **H** mở trình sửa của GitHub cho chương được chọn. Lưu thay đổi vào `main` để Pages tự triển khai. GitHub quản lý quyền ghi. Chế độ dùng mã riêng và lịch sử SQLite cần máy chủ Node.js. Các chỉnh sửa trong SQLite chỉ xuất hiện trên Pages sau khi đồng bộ tệp chương vào Git.

## Mở trong GitHub Codespaces

Trong terminal của Codespace đang ở nhánh main, chạy

```sh
git pull --ff-only origin main && npm run codespace
```

Lần đầu, nhập mã riêng cho nút **H** khi terminal hỏi. Mã không hiện khi gõ. Có thể dùng Codespaces secret `EDITOR_CODE` thay cho thao tác này. Tệp `.env` nằm ngoài Git.

- Cổng **3000** chỉ cho đọc. Lệnh trên yêu cầu GitHub chia sẻ công khai cổng này. Chỉ gửi địa chỉ 3000 cho độc giả sau khi kiểm tra quyền trong thẻ **Ports**.
- Cổng **3001** dành cho chủ Codespace. Luôn giữ **Private**. Nút **H** ở cuối trang đọc dẫn tới cổng này qua xác thực GitHub. Mã ngắn chỉ là lớp bảo vệ thứ hai.
- Nếu GitHub CLI thiếu quyền thay đổi cổng, đặt 3001 thành Private và 3000 thành Public trong **Ports**. Nếu tổ chức không cho chia sẻ công khai thì cần máy chủ khác.
- Giữ terminal chạy. Khi Codespace ngủ hoặc dừng, web cũng dừng. Khởi động lại bằng `npm run codespace`. Sao lưu trước khi xóa Codespace.

## Bản riêng và máy chủ lâu dài

Trên máy riêng, đặt `EDITOR_CODE` trong `.env`, chạy `HOST=127.0.0.1 npm start`, mở cổng 3000. Nếu chưa đặt mã, trang chỉ cho đọc.

Khi triển khai công khai ngoài Codespaces, chỉ dùng một tiến trình sau proxy HTTPS. Đặt `NODE_ENV=production`, `EDITOR_CODE`, `OWNER_KEY` ngẫu nhiên bí mật từ 32 ký tự và `DATA_DIR` trỏ đến ổ lưu trữ bền vững có quyền ghi. Dùng `npm start`, có thể đặt `PORT`. Thiết bị mới cần khóa chủ sở hữu khi đăng nhập lần đầu. Máy chủ ghi nhớ thiết bị trong 90 ngày. Khi thiếu khóa ở chế độ production, máy chủ chỉ cho đọc. Chỉ đặt `CLIENT_IP_HEADER` nếu proxy luôn thay thế tiêu đề IP đầu vào bằng địa chỉ thật.

## Biên tập

- Chọn **H**, đăng nhập, chọn chương hoặc **Thêm chương**. Dùng **Xem trước** trước khi **Xuất bản**. **Lịch sử** nạp phiên bản cũ để xem hoặc đăng lại. **Tải bản thảo** lưu tệp Markdown của chương đang mở.
- Nội dung gốc là các tệp đánh số trong `chapters/`. Tranh WebP đặt trong `public/art/`. Khi máy chủ khởi động, phiên bản mới nhất đã đăng qua H được ưu tiên theo số chương. Dữ liệu và lịch sử nằm trong `data/book.sqlite` hoặc `DATA_DIR`. Không nằm trong Git. Dừng máy chủ trước khi sao chép tệp SQLite.
- Trước khi chuyển máy hoặc nhờ AI sửa bản gốc, tải các chương đã sửa và đồng bộ vào kho mã để không mất nội dung hoặc dùng trùng số chương. Chỉ đưa bản đã duyệt vào `chapters/`.
- `npm test` chạy kiểm thử trong thư mục tạm. Cần cổng 3001 trống cho phép thử Codespaces.
- `npm run offline` tạo bản chỉ đọc độc lập tại `dist/Hominis-Nexus.html` từ các tệp Markdown trong Git, không kèm dữ liệu riêng hoặc quyền sửa.
