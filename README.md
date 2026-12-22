# Hán Ngữ Studio — 汉语学堂

Ứng dụng web học tiếng Trung (HSK 1–2) dành cho người Việt, chạy hoàn toàn không cần cài Node.js hay Python.

## Cách mở ứng dụng

### Cách 1: Mở trực tiếp (nhanh nhất)
Nháy đúp vào file `index.html` để mở bằng trình duyệt (Chrome, Edge, Firefox...).

### Cách 2: Chạy bằng PowerShell server nội bộ
Mở PowerShell tại thư mục dự án và chạy:

```powershell
powershell -ExecutionPolicy Bypass -File .\start-app.ps1
```

Sau đó truy cập: `http://localhost:8765/`

## Cài lên iPhone (như app iOS, dùng được offline)
Ứng dụng đã được tối ưu chuẩn **PWA (Progressive Web App)** kèm icon riêng (`icons/icon-180.png`), `manifest.json`, Service Worker (`sw.js`) lưu offline toàn bộ 300 từ và hỗ trợ vùng an toàn (`safe-area-inset`) cho tai thỏ / Dynamic Island:

1. Đưa cả thư mục `hoc-tieng-trung` lên một host HTTPS miễn phí — nhanh nhất là kéo thả lên **Netlify Drop** (`https://app.netlify.com/drop`), hoặc **Cloudflare Pages / GitHub Pages**.
2. Mở đường link `https://...` vừa tạo bằng **Safari** trên iPhone.
3. Bấm nút **Chia sẻ** (biểu tượng mũi tên đi lên) → **Thêm vào Màn hình chính (Add to Home Screen)** → **Thêm**.
4. Mở app từ màn hình chính: chạy toàn màn hình, lưu tiến độ riêng và học **offline không cần mạng** sau lần mở đầu tiên.

## Tính năng chính
- **Tổng quan**: Chuỗi ngày học (streak), XP, vòng tiến độ mục tiêu ngày, tiến độ riêng từng cấp **HSK 1 (150 từ)** & **HSK 2 (150 từ)** theo chuẩn HSK 2.0 và 8 chủ đề (tổng cộng **300 từ vựng**).
- **Flashcard thông minh (SRS)**: Lật thẻ 3D, tô màu 4 thanh điệu, âm Hán-Việt, mẹo chiết tự, nghe phát âm bình thường/chậm, 4 mức ôn tập (`Quên`, `Khó`, `Nhớ`, `Rất dễ`) và phím tắt (`Space`, `A`, `1–4`, `←/→`).
- **Tập viết chữ Hán**: Khung ô Mễ tự cách (`米字格`), chữ mờ hướng dẫn, chọn màu mực/cỡ bút, Hoàn tác, Xóa và Xem lại nét đã viết.
- **Luyện tập (Quiz)**: 4 chế độ (`Hán tự → Nghĩa`, `Nghĩa → Hán tự`, `Luyện nghe`, `Luyện thanh điệu`), phản hồi tức thì và làm lại câu sai.
- **Phát âm Pinyin**: Biểu đồ SVG 4 thanh điệu chuẩn và bảng Thanh mẫu / Vận mẫu bấm để nghe kèm mẹo đọc tiếng Việt.
- **Từ điển & Hội thoại mẫu**: Tìm kiếm tiếng Trung / Pinyin không dấu / Hán-Việt / Nghĩa Việt, thêm từ vựng tự tạo, 5 đoạn hội thoại thực tế nghe từng câu hoặc toàn bộ.
- **Lưu trữ cục bộ & Sao lưu**: Lưu tự động vào `localStorage`, hỗ trợ xuất/nhập JSON.
