# Góc Tết · Chơi Tết cùng hội bạn

Web app cho nhóm bạn chơi ngày Tết, dùng chủ yếu trên điện thoại. Gồm 3 phần, chung một danh sách người chơi:

- **🎲 Tính điểm**: trò chơi tổng điểm bằng 0, ai được bao nhiêu thì người khác mất đúng bấy nhiêu.
- **🧧 Vòng Quay Lì Xì**: quay, xé bao lì xì, rút thẻ thưởng / phạt / thử thách / đặc biệt, giữ bảo vật.
- **🎋 Bốc Thăm Đầu Năm**: lắc ống xăm xin quẻ đầu năm, đọc to, tạo ảnh story và ảnh ghép cả nhóm.

Mỗi phần chơi được theo hai cách:

- **Chơi một máy**: như cũ, dữ liệu trong `localStorage`, không cần mạng hay tài khoản.
- **Chơi online**: mỗi người một điện thoại, vào chung một phòng (Supabase). Thiếu biến môi trường Supabase thì nút online
  hiện “Chưa cài đặt chế độ online”, phần một máy vẫn chạy bình thường.

Công nghệ: Next.js (App Router) + TypeScript + Tailwind CSS; online dùng Supabase (Postgres, Realtime, Presence, đăng nhập
ẩn danh), `@supabase/supabase-js`, `@supabase/ssr`, `zod`. Giao diện tiếng Việt, mobile-first, nút to, dùng một tay.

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

**🧧 Vòng Quay Lì Xì** (tab Lì xì)
- Vòng quay 8 bao chậm dần, kêu tạch tạch (Web Audio, không cần file âm thanh) rồi dừng; bao phóng to ra giữa, vuốt lên để xé; thẻ lật ra với màu theo loại.
- 32 thẻ trong `lib/lixi.ts`: thưởng, phạt, thử thách, đặc biệt; mỗi thẻ có độ hiếm (thường / hiếm / cực hiếm, trọng số 10 / 4 / 2,5). Bao cực hiếm đổi màu vàng kim, lấp lánh trước khi cho xé.
- Bảo vật: Kim bài miễn phạt, Bùa nhân đôi, Chuyển hoạ. Bị phạt (kể cả thử thách không đạt) hoặc được thưởng mà đang giữ bảo vật phù hợp thì app hỏi có dùng không. Thẻ đặc biệt còn có Đổi vận, Cướp lộc, Quay thêm lượt, Đảo chiều, Lộc trời cho.
- Thử thách có đồng hồ đếm ngược; bật thêm được chế độ cả nhóm bấm 👍 / 👎 để chấm.

**🎋 Bốc Thăm Đầu Năm** (tab Xin quẻ)
- Lắc điện thoại thật (DeviceMotion; iPhone sẽ xin quyền) hoặc bấm nút để lắc ống xăm; que xăm văng ra, tờ quẻ đỏ mở cuộn.
- 120 quẻ viết trọn trong `lib/fortunes-data.ts` và `lib/fortunes-extra-*.ts` (60 quẻ sau có thêm điển tích, gia đạo / sức khoẻ / xuất hành…, và lời chúc Tết như quẻ xăm ở chùa): hạng quẻ, hai câu lục bát, lời giải hài, vận tiền / tình / công việc, số, màu, món ăn may mắn, điều kiêng vui. Không có quẻ xấu.
- Nút loa đọc to quẻ (Web Speech API, giọng tiếng Việt nếu máy có).
- Mỗi người xin lại được 1 lần; xin lại có 30% ra quẻ “Trời đã cho mà còn chê”.
- Ảnh quẻ cỡ story 1080×1920 và ảnh ghép quẻ cả nhóm (vẽ bằng canvas), chia sẻ hoặc tải về.
- Quẻ nội bộ: nhóm tự viết thêm quẻ về nhau, trộn chung vào ống xăm.

**Lịch sử**
- Xem các buổi đã lưu: ngày giờ, tên trò, số ván, tổng điểm cuối và hạng của từng người.
- **Xuất / Nhập JSON** để sao lưu hoặc chuyển sang máy khác.

## Cấu trúc

```
app/                 layout + trang chính
components/          App (thanh tab), màn Tính điểm, LixiScreen/Wheel/Reveal, FortuneScreen, GuideScreen, Modal
lib/scoring.ts       hàm thuần: bảng điểm mặc định, kiểm tra ván, tính điểm ván, tổng, xếp hạng
lib/lixi.ts          bộ thẻ lì xì, bốc thẻ theo độ hiếm, bảo vật, lượt chơi
lib/fortune*.ts      bộ quẻ, bốc quẻ / xin lại, chữ đọc to, vẽ ảnh story và ảnh ghép
lib/sound.ts         hiệu ứng âm thanh tự tổng hợp
lib/storage.ts       đọc/ghi localStorage, có trường version và bước migrate
lib/session.ts       lưu lịch sử, tạo đoạn chữ chia sẻ
lib/*.test.ts        unit test (Vitest)

app/p/[code]         trang một phòng online (/p/TET27)
app/api/...          Route Handlers làm “trọng tài” cho chế độ online
components/online/   useRoom (đồng bộ, presence, kết nối lại), màn phòng, 3 trò online
lib/online/engine.ts lõi chung cho mọi trò online: kiểu dữ liệu, vào/rời/mời ra/nhận chủ phòng (hàm thuần)
lib/online/games/    luật online riêng từng trò: score.ts, wheel.ts, fortune.ts
lib/online/server.ts đọc dữ liệu, xác thực, giới hạn tần suất, ghi qua RPC (chỉ chạy trên server)
supabase/migrations/ SQL tạo bảng, RLS, Realtime, hàm ghi và dọn rác
supabase/tests/      kiểm tra migration + RLS trên Postgres trong bộ nhớ (PGlite)
```

Mỗi ván lưu bảng điểm theo hạng tại thời điểm chơi, nên khi sửa luật thì các ván cũ giữ nguyên điểm.
Mỗi tác động cũng lưu tên và số điểm lúc chơi.

### Nâng cấp dữ liệu

Dữ liệu lưu dưới khoá `tinh-diem-tro-choi` có trường `version`. Khi đổi cấu trúc dữ liệu:
1. Tăng `CURRENT_VERSION` trong `lib/storage.ts`.
2. Thêm một bước vào `migrations` để chuyển dữ liệu từ version cũ lên version mới.
3. Thêm test trong `lib/storage.test.ts`.

File JSON xuất ra cũng đi qua cùng bước migrate khi nhập lại.

Các version hiện có: 1 (bản đầu tiên), 2 (cùng cấu trúc với 1; bản 2 từng có trường `guide`, nay đã bỏ và được lược khi đọc), 3 (thêm `lixi` và `fortune`).

## Chế độ online

### Cách hoạt động

- Máy người chơi **chỉ đọc**. Mọi thao tác (tạo/vào phòng, nhập ván, quay, xin quẻ...) gọi `POST /api/rooms/[code]/action`.
  Server kiểm tra đúng người, đúng phòng, đúng lượt, rồi ghi bằng service key qua hàm SQL `apply_room_action`:
  khớp `rooms.version` + mọi thay đổi nằm trong **một giao dịch**.
- **Kết quả ngẫu nhiên do server quyết định** bằng `crypto` của Node: thẻ lì xì, ô dừng của vòng quay, quẻ.
  Bao lì xì chưa xé thì thẻ nằm ở bảng `wheel_secrets` (RLS không cho ai đọc), vòng quay chỉ nhận ô dừng và mốc bắt đầu.
- Thao tác cần “đúng lượt” (quay, chốt lượt, hoàn tác, xoá hết...) gửi kèm `version` máy đang thấy; lệch thì trả
  409 “Vừa có người khác cập nhật” và máy tải lại trạng thái.
- Mỗi thao tác đều tăng `rooms.version`, nên mỗi máy chỉ nghe Realtime trên **đúng một dòng** `rooms` của phòng mình
  (RLS lọc), có tín hiệu thì đọc lại toàn bộ trạng thái qua `GET /api/rooms/[code]`. Có thêm đọc lại mỗi 15 giây phòng khi
  rớt tín hiệu. Presence trên kênh `room:{code}` cho chấm xanh/xám và “… đang quay / đang nhập ván”.
- Ván, lượt quay, quẻ được tính lại từ dữ liệu gốc (không lưu điểm cộng dồn); bảng `events` ghi nhật ký mọi việc.
- Dùng lại hàm thuần của bản một máy: `lib/scoring.ts`, `lib/lixi.ts` (`drawSpin`, `resolveCard`), `lib/fortune.ts`.
- Thêm trò online mới: viết một `GameRules` trong `lib/online/games/` (tạo phòng, các thao tác, dựng trạng thái) và thêm vào
  `GAMES`. Phòng, người chơi, đồng bộ, vào lại, chủ phòng dùng chung.
- Chống phá: tối đa 6 lần tạo phòng / 20 lần vào phòng mỗi 10 phút trên mỗi danh tính, phòng tối đa 10 người, tên tối đa 20 ký tự.
- Dọn rác: phòng hết hạn 2 ngày sau lần hoạt động cuối. Vercel Cron gọi `/api/cron/cleanup` mỗi ngày (`vercel.json`),
  ngoài ra mỗi lần tạo phòng cũng dọn.

### Cài đặt Supabase

1. Tạo project ở https://supabase.com.
2. **SQL Editor** → dán toàn bộ file `supabase/migrations/20261218000000_online.sql` → **Run**.
   (Hoặc dùng Supabase CLI: `supabase link` rồi `supabase db push`.)
3. **Authentication → Sign In / Providers** → bật **Allow anonymous sign-ins**.
   Nên bật thêm CAPTCHA hoặc giữ giới hạn tần suất mặc định của Auth để tránh bị tạo danh tính hàng loạt.
4. **Project Settings → API Keys**: lấy URL, publishable key (hoặc anon key) và secret key (hoặc service_role key).
5. Chép `.env.example` thành `.env.local` và điền vào. Trên Vercel: **Settings → Environment Variables**, thêm đúng các biến đó
   rồi deploy lại.

| Biến | Dùng ở | Ghi chú |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | máy + server | `https://<project>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` hoặc `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | máy + server | khoá công khai |
| `SUPABASE_SERVICE_ROLE_KEY` hoặc `SUPABASE_SECRET_KEY` | **chỉ server** | không bao giờ đặt tiền tố `NEXT_PUBLIC_` |
| `CRON_SECRET` | server | tuỳ chọn; Vercel Cron gửi kèm để gọi dọn rác |

Service key chỉ được import trong `lib/supabase/admin.ts`, file này có `import "server-only"` nên build sẽ báo lỗi nếu lỡ
dùng trong component chạy trên trình duyệt.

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

Phần một máy không cần biến môi trường hay cơ sở dữ liệu. Muốn bật chơi online thì làm thêm phần
[Cài đặt Supabase](#cài-đặt-supabase) và thêm biến môi trường trên Vercel.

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

> Lưu ý: dữ liệu chơi một máy nằm trong trình duyệt của từng máy. Xoá dữ liệu trình duyệt hoặc dùng tab ẩn danh sẽ mất dữ liệu. Nên dùng **Xuất JSON** để sao lưu.

## Giọng đọc Viettel AI (tuỳ chọn)

- Thêm `VIETTEL_TTS_TOKEN` (lấy ở https://viettelai.vn/dashboard/token) vào `.env.local` và vào Environment Variables trên Vercel, rồi Redeploy. Không có token thì app dùng giọng có sẵn của điện thoại.
- Máy chủ (`/api/tts`) chỉ đọc quẻ có sẵn hoặc lời chúc lì xì có sẵn cộng tên người (tối đa 20 ký tự), không nhận chữ tuỳ ý. Giới hạn 20 lần / 10 phút mỗi IP và `TTS_DAILY_LIMIT` (mặc định 200) lần mỗi ngày cho cả app. File MP3 được CDN lưu lại nên đọc lại cùng quẻ, cùng tên, cùng giọng không tốn thêm ký tự.
