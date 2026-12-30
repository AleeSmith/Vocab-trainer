import { describe, expect, it } from "vitest";
import { ASKED_KEY, canAsk, deviceType, parseFeedback, parseText, rememberAsked, shouldAsk, textLength } from "./feedback";

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 30);
const good = { kind: "problem", message: "Səs işləmir", page: "/listen?x=1#a", device: "phone", width: 375, guestId: "player-12345" };

describe("rəyin yoxlanması", () => {
  it("düzgün rəyi qəbul edir, parametrləri atır, istifadəçi ID-sini saxlamır", () => {
    expect(parseFeedback({ ...good, user_id: "x", userId: "x" })).toEqual({
      kind: "problem", rating: null, message: "Səs işləmir", page: "/listen", device: "phone", width: 375, guestId: "player-12345",
    });
  });

  it("mətnin uzunluğunu yoxlayır: 5-1000 simvol", () => {
    for (const message of ["", "  ab  ", "1234", "a".repeat(1001), 7]) expect(parseFeedback({ ...good, message })).toBeNull();
    expect(parseFeedback({ ...good, message: "12345" })).not.toBeNull();
    expect(parseFeedback({ ...good, message: "a".repeat(1000) })).not.toBeNull();
    expect(textLength(" 👍👍 ")).toBe(2);
  });

  it("növ, cihaz, en və səhifə yanlışdırsa rədd edir", () => {
    for (const patch of [{ kind: "spam" }, { kind: "toString" }, { device: "tv" }, { width: 0 }, { width: 1.5 }, { page: "https://x.az" }, { page: "" }]) {
      expect(parseFeedback({ ...good, ...patch })).toBeNull();
    }
    expect(parseFeedback(null)).toBeNull();
  });

  it("qiymətdə mətn istəyə bağlıdır, amma qiymət mütləqdir", () => {
    expect(parseFeedback({ ...good, kind: "rating", rating: -1, message: "" })).toMatchObject({ rating: -1, message: null });
    expect(parseFeedback({ ...good, kind: "rating", rating: 5 })).toBeNull();
    expect(parseFeedback({ ...good, rating: 1 })).toMatchObject({ rating: null });
  });

  it("sonradan əlavə olunan mətni yoxlayır", () => {
    const id = "00000000-0000-0000-0000-000000000001";
    expect(parseText({ id, message: " çətin idi ", guestId: "qısa" })).toEqual({ id, message: "çətin idi", guestId: null });
    expect(parseText({ id, message: " " })).toBeNull();
    expect(parseText({ id: "1", message: "salam" })).toBeNull();
  });

  it("cihaz növünü təyin edir", () => {
    expect(deviceType(375, 812, true)).toBe("phone");
    expect(deviceType(820, 1180, true)).toBe("tablet");
    expect(deviceType(1280, 800, false)).toBe("computer");
  });
});

describe("30 gün qaydası", () => {
  it("10 cavabdan azında soruşulmur", () => {
    expect(shouldAsk(9, null, now)).toBe(false);
    expect(shouldAsk(10, null, now)).toBe(true);
  });

  it("cavabdan və ya bağlanandan sonra 30 gün çıxmır", () => {
    expect(shouldAsk(20, now - 29 * DAY, now)).toBe(false);
    expect(shouldAsk(20, now - 30 * DAY, now)).toBe(true);
  });

  it("vaxtı yaddaşda saxlayır", () => {
    const data = new Map<string, string>();
    const store = () => ({ getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) });
    expect(canAsk(10, store, now)).toBe(true);
    rememberAsked(store, now);
    expect(data.get(ASKED_KEY)).toBe(String(now));
    expect(canAsk(10, store, now + DAY)).toBe(false);
    expect(canAsk(10, store, now + 31 * DAY)).toBe(true);
  });

  it("yaddaş xəta verərsə sınmır və soruşmur", () => {
    const broken = () => { throw new Error("blocked"); };
    expect(canAsk(10, broken, now)).toBe(false);
    expect(() => rememberAsked(broken, now)).not.toThrow();
  });
});
