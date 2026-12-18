# Tính điểm trò chơi

Web app tính điểm cho nhóm bạn chơi game, dùng chủ yếu trên điện thoại.
Tổng điểm mỗi ván luôn bằng 0: ai được bao nhiêu thì người khác mất đúng bấy nhiêu.

- Next.js (App Router) + TypeScript + Tailwind CSS
- Dữ liệu lưu trong `localStorage` của trình duyệt, không cần đăng nhập, không cần backend
- Giao diện tiếng Việt, mobile-first, nút to, dùng một tay

## Tính năng

**Luật (Thiết lập)**
- Tên trò chơi, hiện ở tiêu đề: "Trò ABC: đã chơi X ván".
- 2–10 người chơi: thêm, xoá, đổi tên, giữ ⠿ để kéo đổi thứ tự. Không cho trùng tên hay tên rỗng. Mỗi người một màu riêng.
- Bảng điểm theo hạng tự sinh theo số người N (k = ⌊N/2⌋, hạng r ≤ k được 5 × (k − r + 1), các hạng cuối bị trừ đối xứng, N lẻ thì hạng giữa 0). Sửa tay được, có dòng Tổng (khác 0 thì báo đỏ, không cho lưu), có nút "Về mặc định". Nút ± để đổi dấu vì bàn phím số trên iPhone không có dấu trừ.
- Danh sách tác động (tên + số điểm dương), tối đa 20.
- Thêm hoặc xoá người chơi khi đã có ván thì phải xác nhận, vì các ván cũ sẽ bị xoá (được chọn lưu vào lịch sử trước). Đổi tên hoặc đổi thứ tự thì không mất ván.

**Chơi**
- Bảng tổng: tổng điểm (dương xanh lá, âm đỏ, bằng 0 trung tính) và hạng chung (bằng điểm thì cùng hạng: 1, 1, 3).
- Nhập ván có hai cách: **Theo thứ tự** (bấm tên theo thứ tự về đích, bấm lại để bỏ) hoặc **Chọn hạng** (mỗi người một hàng nút 1..N, hạng đã có người giữ thì bị khoá).
- Tác động: chọn loại, người được cộng, người bị trừ. Một ván có thể có nhiều tác động.
- Chỉ lưu được ván khi đủ hạng, không trùng hạng, tác động đủ thông tin. Lỗi hiện rõ ràng.
- Danh sách ván (mới nhất ở trên): sửa hoặc xoá, các ván được đánh số lại tự động.
- **Chia sẻ**: tab "Kết quả" tạo đoạn chữ tổng kết điểm và hạng; tab "Luật chơi" gồm điểm theo hạng và các tác động. Copy hoặc gửi vào nhóm chat.
- **Xoá hết ván** (giữ người chơi và luật) và **Buổi mới** (xoá ván, chọn lại người chơi). Cả hai đều hỏi xác nhận và cho lưu vào lịch sử trước.

**Hướng dẫn sử dụng** (tab ❓)
- Hướng dẫn có sẵn trong app để ai cầm máy cũng dùng giống nhau: bắt đầu nhanh, cách tính điểm (có ví dụ), thiết lập, nhập ván, bảng tổng, chia sẻ/xoá/buổi mới, lịch sử/sao lưu, mẹo thêm vào màn hình chính.
- Lần đầu mở app sẽ hiện tab này trước.

**Lịch sử**
- Xem các buổi đã lưu: ngày giờ, tên trò, số ván, tổng điểm cuối và hạng của từng người.
- **Xuất / Nhập JSON** để sao lưu hoặc chuyển sang máy khác.

## Cấu trúc

```
app/                 layout + trang chính
components/          App (thanh tab), PlayScreen, SetupScreen, HistoryScreen, GuideScreen, RoundEditor, Modal
lib/scoring.ts       hàm thuần: bảng điểm mặc định, kiểm tra ván, tính điểm ván, tổng, xếp hạng
lib/storage.ts       đọc/ghi localStorage, có trường version và bước migrate
lib/session.ts       lưu lịch sử, tạo đoạn chữ chia sẻ
lib/*.test.ts        unit test (Vitest)
```

Mỗi ván lưu bảng điểm theo hạng tại thời điểm chơi, nên khi sửa luật thì các ván cũ giữ nguyên điểm.
Mỗi tác động cũng lưu tên và số điểm lúc chơi.

### Nâng cấp dữ liệu

Dữ liệu lưu dưới khoá `tinh-diem-tro-choi` có trường `version`. Khi đổi cấu trúc dữ liệu:
1. Tăng `CURRENT_VERSION` trong `lib/storage.ts`.
2. Thêm một bước vào `migrations` để chuyển dữ liệu từ version cũ lên version mới.
3. Thêm test trong `lib/storage.test.ts`.

File JSON xuất ra cũng đi qua cùng bước migrate khi nhập lại.

Các version hiện có: 1 (bản đầu tiên), 2 (cùng cấu trúc với 1; bản 2 từng có trường `guide`, nay đã bỏ và được lược khi đọc).

## Chạy ở máy

Cần Node.js 20.9 trở lên (có file `.nvmrc`).

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit test
npm run build      # build production
```

Muốn thử trên điện thoại cùng mạng Wi-Fi: chạy `npm run dev`, rồi mở địa chỉ `Network` mà Next.js in ra.

## Deploy lên Vercel

App là trang tĩnh, không cần biến môi trường hay cơ sở dữ liệu.

**Cách 1: qua GitHub (khuyên dùng)**
1. Đẩy code lên GitHub.
2. Vào https://vercel.com/new, đăng nhập bằng GitHub và chọn **Import** repo này.
3. Vercel tự nhận Next.js. Giữ nguyên cấu hình mặc định (Build Command `next build`, Output để trống) và bấm **Deploy**.
4. Từ đó mỗi lần `git push` lên nhánh `main` thì Vercel tự deploy lại. Các nhánh khác có link preview riêng.

**Cách 2: dùng Vercel CLI**
```bash
npm i -g vercel
vercel          # lần đầu: đăng nhập, liên kết project, deploy bản preview
vercel --prod   # deploy bản chính thức
```

**Mẹo trên điện thoại:** mở link Vercel bằng Safari (iPhone) hoặc Chrome (Android) và chọn "Thêm vào Màn hình chính" để dùng như một app.

> Lưu ý: dữ liệu nằm trong trình duyệt của từng máy. Xoá dữ liệu trình duyệt hoặc dùng tab ẩn danh sẽ mất dữ liệu. Nên dùng **Xuất JSON** để sao lưu.
