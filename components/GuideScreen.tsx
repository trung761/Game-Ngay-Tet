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
            Vào <b>⚙️ Luật</b>: nhập tên trò, thêm người chơi, bấm <b>Lưu thiết lập</b>.
          </li>
          <li>
            Vào <b>🎲 Chơi</b>: mỗi ván bấm tên theo thứ tự về đích, thêm tác động nếu có, bấm <b>Lưu ván</b>.
          </li>
          <li>App tự cộng dồn điểm, đếm số ván và xếp hạng chung.</li>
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
          Ví dụ 4 người: Tín về hạng 4 (<Neg>−10</Neg>), Trung về hạng 1 (<Pos>+10</Pos>). Trong ván có <b>Tác động A (5 điểm)</b>: Tín
          được cộng, Trung bị trừ.
          <br />→ Tín: −10 + 5 = <Neg>−5</Neg> · Trung: +10 − 5 = <Pos>+5</Pos>
        </Example>
      </Section>

      <Section title="2. Thiết lập (màn ⚙️ Luật)">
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

      <Section title="3. Nhập một ván (màn 🎲 Chơi)">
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

      <Section title="6. Lịch sử và sao lưu (màn 📜 Lịch sử)">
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

      <Section title="7. Mẹo dùng trên điện thoại">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b>iPhone (Safari)</b>: bấm nút Chia sẻ → <b>Thêm vào MH chính</b>.
          </li>
          <li>
            <b>Android (Chrome)</b>: bấm menu ⋮ → <b>Thêm vào màn hình chính</b>.
          </li>
          <li>Mở app từ biểu tượng ngoài màn hình chính để dùng toàn màn hình như app thật.</li>
          <li>Một người giữ điện thoại ghi điểm cho cả bàn để dữ liệu không bị lệch.</li>
        </ul>
      </Section>
    </div>
  );
}
