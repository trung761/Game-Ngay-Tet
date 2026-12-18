import { describe, expect, it } from "vitest";
import {
  WISHES,
  budget,
  cleanDenoms,
  drawMoney,
  formatVnd,
  initialMoney,
  pickWish,
  remainingCount,
  sanitizeMoney,
  shortVnd,
  spokenVnd,
  takeEnvelope,
  wheelSlots,
} from "./lixi-money";

describe("định dạng tiền", () => {
  it("hiển thị và đọc", () => {
    expect(formatVnd(50000)).toBe("50.000đ");
    expect(formatVnd(1500000)).toBe("1.500.000đ");
    expect(shortVnd(50000)).toBe("50K");
    expect(shortVnd(1000000)).toBe("1TR");
    expect(shortVnd(1500000)).toBe("1,5TR");
    expect(spokenVnd(50000)).toBe("50 nghìn đồng");
    expect(spokenVnd(1500000)).toBe("1 triệu 500 nghìn đồng");
  });
});

describe("mệnh giá", () => {
  it("gộp trùng, bỏ giá trị lạ, sắp xếp", () => {
    expect(
      cleanDenoms([
        { amount: 50000, count: 2 },
        { amount: 10000, count: 1 },
        { amount: 50000, count: 3 },
        { amount: 5, count: 1 },
        { amount: NaN, count: 1 },
        { amount: 20000, count: -1 },
      ]),
    ).toEqual([
      { amount: 10000, count: 1 },
      { amount: 50000, count: 5 },
    ]);
  });
  it("vòng quay lặp mệnh giá cho đủ ô, bỏ mệnh giá 0 bao", () => {
    expect(wheelSlots([{ amount: 1, count: 1 }, { amount: 2, count: 0 }])).toHaveLength(12);
    expect(wheelSlots(initialMoney().denoms)).toHaveLength(12);
    expect(wheelSlots([])).toEqual([]);
  });
  it("tổng tiền cần chuẩn bị", () => {
    expect(budget([{ amount: 10000, count: 3 }, { amount: 50000, count: 2 }])).toBe(130000);
  });
});

describe("quay", () => {
  it("ô trên vòng khớp với mệnh giá bốc ra", () => {
    const s = initialMoney();
    const slots = wheelSlots(s.denoms);
    for (const r of [0, 0.1, 0.5, 0.8, 0.999]) {
      const d = drawMoney(s, () => r)!;
      expect(slots[d.slot]).toBe(d.amount);
    }
  });
  it("số bao có hạn: bốc hết thì trả null, không bao giờ ra mệnh giá đã hết", () => {
    let s = { ...initialMoney(), denoms: [{ amount: 10000, count: 2 }, { amount: 500000, count: 1 }] };
    s = { ...s, left: { "10000": 2, "500000": 1 } };
    const got: number[] = [];
    for (let i = 0; i < 3; i++) {
      const d = drawMoney(s, Math.random)!;
      got.push(d.amount);
      s = takeEnvelope(s, d.amount);
    }
    expect(got.sort()).toEqual([10000, 10000, 500000].sort());
    expect(remainingCount(s)).toBe(0);
    expect(drawMoney(s)).toBeNull();
  });
  it("không giới hạn: không trừ bao", () => {
    const s = { ...initialMoney(), limited: false };
    expect(takeEnvelope(s, 10000)).toBe(s);
  });
});

describe("lời chúc", () => {
  it("chọn theo mệnh giá và tránh câu vừa dùng", () => {
    expect([...WISHES.big, ...WISHES.all]).toContain(pickWish(500000, () => 0));
    expect([...WISHES.small, ...WISHES.all]).toContain(pickWish(10000, () => 0));
    const first = pickWish(10000, () => 0);
    expect(pickWish(10000, () => 0, [first])).not.toBe(first);
  });
});

describe("đọc dữ liệu đã lưu", () => {
  it("dữ liệu hỏng thì về mặc định, số bao còn không vượt quá số bao", () => {
    expect(sanitizeMoney(null)).toEqual(initialMoney());
    const s = sanitizeMoney({ denoms: [{ amount: 20000, count: 2 }], left: { "20000": 9 }, limited: "x", turn: -1, log: [1] });
    expect(s.left).toEqual({ "20000": 2 });
    expect(s.limited).toBe(true);
    expect(s.turn).toBe(0);
    expect(s.log).toEqual([]);
  });
});
