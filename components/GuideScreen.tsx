"use client";

import type { ReactNode } from "react";

function Section({ title, children, open }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details className="group rounded-2xl bg-white shadow-sm" open={open}>
      <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-2 px-3 font-semibold [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <span className="text-slate-400 transition group-open:rotate-180">▾</span>
      </summary>
      <div className="space-y-2 border-t border-slate-100 px-3 pb-3 pt-2 text-[15px] leading-relaxed text-slate-700">{children}</div>
    </details>
  );
}

function Example({ children }: { children: ReactNode }) {
  return <div className="rounded-lg bg-slate-50 p-2.5 text-sm">{children}</div>;
}

const Pos = ({ children }: { children: ReactNode }) => <b className="text-green-700">{children}</b>;
const Neg = ({ children }: { children: ReactNode }) => <b className="text-red-700">{children}</b>;

export function GuideScreen({ onGoSetup, onGoPlay }: { onGoSetup: () => void; onGoPlay: () => void }) {
  return (
    <div className="flex flex-col gap-2">
      <section className="rounded-2xl bg-blue-600 p-4 text-white shadow-sm">
        <h2 className="mb-2 text-lg font-bold">Bắt đầu nhanh</h2>
        <ol className="list-decimal space-y-1 pl-5 text-[15px]">
          <li>
            Vào <b>🎲 Tính điểm → Luật</b>: nhập tên trò, thêm người chơi, bấm <b>Lưu thiết lập</b>.
          </li>
          <li>
            Vào <b>Tính điểm → Chơi</b>: mỗi ván bấm tên theo thứ tự về đích, thêm tác động nếu có, bấm <b>Lưu ván</b>.
          </li>
          <li>App tự cộng dồn điểm, đếm số ván và xếp hạng chung.</li>
          <li>
            Chơi thêm: <b>🧧 Lì xì</b> (vòng quay, xé bao, rút thẻ) và <b>🎋 Xin quẻ</b> (lắc ống xăm xin quẻ đầu năm).
          </li>
        </ol>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button onClick={onGoSetup} className="h-11 rounded-xl bg-white/95 font-semibold text-blue-700 active:bg-white">
            ⚙️ Mở Luật
          </button>
          <button onClick={onGoPlay} className="h-11 rounded-xl bg-white/20 font-semibold text-white active:bg-white/30">
            🎲 Mở Chơi
          </button>
        </div>
      </section>

      <Section title="1. Cách tính điểm" open>
        <p>
          Tổng điểm của cả bàn trong mỗi ván luôn bằng <b>0</b>: ai được bao nhiêu thì người khác mất đúng bấy nhiêu.
        </p>
        <p>
          <b>Điểm một người trong ván</b> = điểm theo hạng + điểm từ tác động (được cộng − bị trừ).
        </p>
        <p>
          <b>Điểm theo hạng</b> mặc định: nửa trên được cộng, nửa dưới bị trừ đối xứng, mỗi bậc cách nhau 5 điểm. Số người lẻ thì người
          đứng giữa được 0.
        </p>
        <Example>
          4 người: hạng 1 <Pos>+10</Pos>, hạng 2 <Pos>+5</Pos>, hạng 3 <Neg>−5</Neg>, hạng 4 <Neg>−10</Neg>
          <br />5 người: <Pos>+10</Pos>, <Pos>+5</Pos>, 0, <Neg>−5</Neg>, <Neg>−10</Neg>
          <br />8 người: <Pos>+20</Pos>, <Pos>+15</Pos>, <Pos>+10</Pos>, <Pos>+5</Pos>, <Neg>−5</Neg>, <Neg>−10</Neg>, <Neg>−15</Neg>,{" "}
          <Neg>−20</Neg>
        </Example>
        <p>
          <b>Tác động</b>: một người tác động lên người khác. Người được cộng nhận <Pos>+điểm</Pos>, người bị trừ mất <Neg>−điểm</Neg>{" "}
          bằng đúng số đó. Một ván có thể có nhiều tác động.
        </p>
        <Example>
          Ví dụ 4 người A, B, C, D: A về hạng 4 (<Neg>−10</Neg>), B về hạng 1 (<Pos>+10</Pos>). Trong ván có <b>Tác động X (5 điểm)</b>: A
          được cộng, B bị trừ.
          <br />→ A: −10 + 5 = <Neg>−5</Neg> · B: +10 − 5 = <Pos>+5</Pos>
        </Example>
      </Section>

      <Section title="2. Thiết lập (Tính điểm → Luật)">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b>Tên trò chơi</b> hiện ở tiêu đề: “Trò ABC: đã chơi X ván”.
          </li>
          <li>
            <b>Người chơi</b>: từ 2 đến 10 người. Bấm <b>+ Thêm người chơi</b>, bấm ✕ để xoá. Giữ biểu tượng <b>⠿</b> rồi kéo để đổi thứ
            tự. Không được trùng tên hay để trống. Mỗi người có một màu riêng, dùng ở mọi chỗ để dễ nhận ra.
          </li>
          <li>
            <b>Điểm theo hạng</b>: tự sinh theo số người, sửa tay được. Bấm <b>±</b> để đổi dấu (bàn phím số trên iPhone không có dấu
            trừ). Dòng <b>Tổng</b> phải bằng 0 mới lưu được. Bấm <b>Về mặc định</b> để sinh lại.
          </li>
          <li>
            <b>Các loại tác động</b>: mỗi dòng gồm tên và số điểm (số dương), tối đa 20 dòng.
          </li>
          <li>
            Xong thì bấm <b>Lưu thiết lập</b>.
          </li>
        </ul>
        <p className="rounded-lg bg-amber-50 p-2.5 text-sm text-amber-900">
          ⚠️ Thêm hoặc xoá người chơi khi đã có ván thì các ván cũ phải xoá (vì hạng cũ không còn đúng). App sẽ hỏi lại và cho lưu vào lịch
          sử trước. Đổi tên hoặc đổi thứ tự thì không mất ván. Sửa bảng điểm theo hạng chỉ áp dụng cho các ván sau, ván cũ giữ nguyên điểm.
        </p>
      </Section>

      <Section title="3. Nhập một ván (Tính điểm → Chơi)">
        <p>
          <b>Bước 1: chọn hạng.</b> Có 2 cách, đổi bằng nút ở góc:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b>Theo thứ tự</b>: bấm tên từng người theo thứ tự về đích. Người bấm đầu tiên là hạng 1, tiếp theo là hạng 2… Bấm lại vào
            một người để bỏ hạng của người đó.
          </li>
          <li>
            <b>Chọn hạng</b>: mỗi người một hàng nút 1..N. Hạng đã có người chọn sẽ bị khoá (gạch ngang) ở những người còn lại. Bấm lại
            hạng của mình để bỏ.
          </li>
        </ul>
        <p>
          <b>Bước 2: tác động</b> (không bắt buộc). Bấm <b>+ Thêm tác động</b>, chọn loại, chọn người <Pos>được cộng</Pos> và người{" "}
          <Neg>bị trừ</Neg> (phải là hai người khác nhau). Thêm bao nhiêu tác động cũng được.
        </p>
        <p>
          <b>Bước 3:</b> bấm <b>Lưu ván</b>. Nút chỉ bấm được khi ai cũng có hạng, không trùng hạng và mỗi tác động đủ thông tin. Nếu thiếu,
          app báo lỗi ngay phía trên nút (ví dụ “Thiếu hạng”, “Tác động 1: thiếu người”). Bấm <b>Làm lại</b> để nhập lại từ đầu.
        </p>
        <p>Trong lúc chọn, điểm tạm tính của từng người hiện ngay dưới tên.</p>
      </Section>

      <Section title="4. Bảng tổng và các ván đã chơi">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Trên cùng màn Chơi là <b>bảng tổng</b>: mỗi người một thẻ với tổng điểm và hạng chung. Nền <Pos>xanh</Pos> là đang dương, nền{" "}
            <Neg>đỏ</Neg> là đang âm.
          </li>
          <li>
            <b>Hạng chung</b> xếp theo tổng điểm. Bằng điểm thì cùng hạng, ví dụ 1, 1, 3. Chưa có ván nào thì để trống.
          </li>
          <li>
            Bấm <b>📋 Luật đang dùng</b> để xem nhanh điểm theo hạng và các tác động.
          </li>
          <li>
            Kéo xuống dưới là <b>danh sách các ván</b>, ván mới nhất ở trên. Bấm <b>Sửa</b> để sửa (kiểm tra lại như lúc nhập), bấm{" "}
            <b>Xoá</b> để xoá. Các ván được đánh số lại và tổng điểm tự tính lại.
          </li>
        </ul>
      </Section>

      <Section title="5. Chia sẻ, xoá ván, buổi mới">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b>📤 Chia sẻ</b>: tab <b>Kết quả</b> tạo đoạn chữ tổng kết (ai bao nhiêu điểm, hạng mấy); tab <b>Luật chơi</b> gửi điểm theo
            hạng và các tác động để cả nhóm thống nhất. Bấm <b>Sao chép</b> rồi dán vào nhóm chat.
          </li>
          <li>
            <b>🗑 Xoá hết ván</b>: xoá mọi ván, giữ nguyên người chơi và luật.
          </li>
          <li>
            <b>✨ Buổi mới</b>: xoá các ván rồi chuyển sang màn Luật để chọn lại người chơi.
          </li>
          <li>
            Trước khi xoá, app hỏi có <b>lưu buổi chơi vào lịch sử</b> không. Nên chọn lưu để xem lại sau.
          </li>
        </ul>
      </Section>

      <Section title="6. Lịch sử và sao lưu (Tính điểm → Lịch sử)">
        <ul className="list-disc space-y-1 pl-5">
          <li>Xem lại các buổi đã lưu: ngày giờ, tên trò, số ván, điểm cuối và hạng của từng người.</li>
          <li>
            <b>Lưu buổi này vào lịch sử</b>: lưu buổi đang chơi mà không cần xoá ván.
          </li>
          <li>
            <b>Xuất JSON</b>: tải dữ liệu về thành file để sao lưu. <b>Nhập JSON</b>: mở file đó trên máy khác để chơi tiếp (dữ liệu trên
            máy đó sẽ bị thay thế).
          </li>
        </ul>
        <p className="rounded-lg bg-amber-50 p-2.5 text-sm text-amber-900">
          ⚠️ Dữ liệu chỉ lưu trong trình duyệt của máy đang dùng. Xoá dữ liệu trình duyệt hoặc dùng tab ẩn danh sẽ mất hết. Nên xuất JSON
          thường xuyên.
        </p>
      </Section>

      <Section title="7. 🧧 Vòng Quay Lì Xì">
        <ul className="list-disc space-y-1 pl-5">
          <li>Dùng chung danh sách người chơi với phần Tính điểm. Đầu màn hình ghi ai đang tới lượt.</li>
          <li>
            Bấm <b>QUAY LÌ XÌ</b>: vòng quay chậm dần, kêu tạch tạch rồi dừng. Bao lì xì phóng to ra giữa màn hình.
          </li>
          <li>
            <b>Vuốt bao lên</b> để xé (hoặc chạm dòng chữ bên dưới). Thẻ lật ra, màu theo loại: <Pos>xanh</Pos> thưởng, <Neg>đỏ</Neg> phạt,{" "}
            <b className="text-blue-700">xanh dương</b> thử thách, <b className="text-purple-700">tím</b> đặc biệt.
          </li>
          <li>
            Bao <b>cực hiếm</b> đổi sang màu vàng kim và lấp lánh vài giây trước khi cho xé. Mỗi thẻ có độ hiếm riêng: ★ thường, ★★
            hiếm, ★★★ cực hiếm.
          </li>
          <li>
            <b>Bảo vật</b> được cất vào túi để dùng sau: 🛡️ Kim bài miễn phạt, ✨ Bùa nhân đôi (thưởng ×2), 🔄 Chuyển hoạ (đẩy hình phạt
            sang người khác). Khi bị phạt hoặc được thưởng mà đang giữ bảo vật phù hợp, app sẽ hỏi có muốn dùng không.
          </li>
          <li>
            <b>Thử thách</b> có đồng hồ đếm ngược. Bật “Cả nhóm bấm 👍 / 👎” trong Tuỳ chọn để mọi người cùng chấm; nhiều 👍 hơn (hoặc
            bằng) là đạt. Không đạt thì nhận hình phạt ghi trên thẻ.
          </li>
          <li>
            Bấm <b>Xem bộ thẻ</b> để xem cả 32 thẻ. <b>Chơi lại từ đầu</b> xoá bảo vật và nhật ký các lượt.
          </li>
          <li>
            <b>💵 Quay mệnh giá</b> (chọn ở đầu màn hình, chơi một máy): vòng quay ra số tiền lì xì, chạm để mở bao, kèm một lời chúc Tết
            (bấm <b>Lời chúc khác</b> để đổi, <b>Đọc lời chúc</b> để máy đọc to). Không cần thêm người chơi; có người chơi thì app xoay
            vòng từng người nhận.
          </li>
          <li>
            Ở <b>Mệnh giá và số bao</b>, chỉnh từng mệnh giá và số bao. Bật <b>Số bao có hạn</b> thì giống chuẩn bị sẵn bao thật: quay ra
            bao nào bớt bao đó, hết là thôi, app tính luôn tổng tiền cần chuẩn bị. Tắt đi thì số bao chỉ là tỉ lệ ra.
          </li>
        </ul>
      </Section>

      <Section title="8. 🎋 Bốc Thăm Đầu Năm">
        <ul className="list-disc space-y-1 pl-5">
          <li>Chọn người xin quẻ (chưa có người chơi thì app xin cho “Bạn”).</li>
          <li>
            Bấm <b>LẮC ỐNG XĂM</b>, hoặc bấm <b>Bật lắc điện thoại thật</b> rồi lắc máy (iPhone sẽ hỏi quyền dùng cảm biến chuyển động).
            Một que xăm văng ra, rồi tờ quẻ đỏ mở cuộn.
          </li>
          <li>
            Mỗi quẻ có hạng, hai câu lục bát, lời giải, vận tiền / tình / công việc, số, màu, món ăn may mắn và một điều kiêng vui.
            Không có quẻ xấu.
          </li>
          <li>
            <b>🔊 Đọc to</b>: điện thoại đọc quẻ cho cả nhóm nghe. Chọn tốc độ 1× / 1,25× / 1,5×. Nếu app đã cài giọng Viettel AI thì ô{" "}
            <b>Giọng</b> có thêm giọng miền Nam, Huế, Bắc (mặc định Diễm My, miền Nam); quẻ nội bộ và lúc mạng lỗi thì đọc bằng giọng có
            sẵn của máy.
          </li>
          <li>
            <b>Không phục, xin lại</b>: mỗi người được xin lại 1 lần. Nhưng cẩn thận, có thể ra quẻ “Trời đã cho mà còn chê”.
          </li>
          <li>
            <b>📸 Ảnh story</b> tạo ảnh quẻ cỡ story để đăng. <b>🖼️ Ảnh ghép cả nhóm</b> ghép quẻ của mọi người để gửi nhóm chat.
          </li>
          <li>
            <b>Quẻ nội bộ</b>: nhóm tự viết thêm quẻ về nhau, bật “Trộn quẻ nội bộ” để chúng nằm chung ống xăm với 120 quẻ có sẵn.
          </li>
        </ul>
      </Section>

      <Section title="9. 🌐 Chơi online (mỗi người một điện thoại)">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Ở <b>Trang chủ</b>, mỗi trò có 2 nút: <b>Chơi một máy</b> (như cũ, lưu trên máy) và <b>Chơi online</b> (vào chung một phòng).
          </li>
          <li>
            Người tạo phòng là <b>chủ phòng</b>. Bấm <b>Mời</b> để gửi mã 5 ký tự, link hoặc mã QR. Người khác bấm <b>Vào phòng bằng mã</b>{" "}
            hoặc mở link, nhập tên là vào (tối đa 10 người, tên tối đa 20 ký tự).
          </li>
          <li>
            <b>Tính điểm</b>: mặc định chỉ chủ phòng nhập và sửa ván; chủ phòng bật được “Ai cũng được nhập” trong <b>Sửa luật phòng</b>.
            Bảng tổng của mọi máy cập nhật ngay. Hai người cùng sửa một ván thì người lưu sau được báo để tải lại ván.
          </li>
          <li>
            <b>Lì xì</b>: tới lượt ai thì chỉ máy người đó có nút QUAY, máy khác xem vòng quay chạy cùng lúc. Người quay tự xé bao và chọn;
            thử thách “cả nhóm chấm” thì mỗi người bấm 👍 / 👎 trên máy mình. Chủ phòng có nút hoàn tác lượt vừa rồi và bỏ qua lượt người
            đang offline.
          </li>
          <li>
            <b>Xin quẻ</b>: ai nấy tự lắc trên máy mình; quẻ không trùng trong phòng và hiện ngay trong “Quẻ cả nhóm” của mọi người.
          </li>
          <li>
            Thẻ lì xì, quẻ và lượt chơi do máy chủ bốc, nên không ai “chỉnh” được kết quả. Bao lì xì chỉ lộ nội dung khi đã xé.
          </li>
          <li>
            Chấm xanh cạnh tên = đang online. Rớt mạng thì app hiện <b>Đang kết nối lại…</b> rồi tự đồng bộ. Mở lại trang là tự quay về
            phòng đang chơi. Chủ phòng mất kết nối quá 60 giây thì người kế tiếp thấy nút <b>Nhận làm chủ phòng</b>.
          </li>
          <li>Phòng tự xoá sau 2 ngày không ai chơi. Muốn giữ kết quả tính điểm thì bấm <b>Lưu vào máy này</b>.</li>
        </ul>
      </Section>

      <Section title="10. Mẹo dùng trên điện thoại">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b>iPhone (Safari)</b>: bấm nút Chia sẻ → <b>Thêm vào MH chính</b>.
          </li>
          <li>
            <b>Android (Chrome)</b>: bấm menu ⋮ → <b>Thêm vào màn hình chính</b>.
          </li>
          <li>Mở app từ biểu tượng ngoài màn hình chính để dùng toàn màn hình như app thật.</li>
          <li>Chơi một máy: một người giữ điện thoại ghi điểm cho cả bàn. Muốn mỗi người xem trên máy mình thì dùng Chơi online.</li>
        </ul>
      </Section>
    </div>
  );
}
