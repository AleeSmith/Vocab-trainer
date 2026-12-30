// Rəy sisteminin ortaq məntiqi: növlər, yoxlamalar və «30 gün» qaydası (brauzerdə və serverdə işləyir)
export const KINDS = [["problem", "Problem"], ["suggestion", "Təklif"], ["other", "Digər"]] as const;
export type Kind = (typeof KINDS)[number][0] | "rating";
export const HINTS: Record<string, string> = {
  problem: "Nə etmək istəyirdiniz və nə baş verdi?",
  suggestion: "Saytda nəyi görmək istərdiniz?",
  other: "Fikrinizi yazın.",
};
export const KIND_NAMES: Record<Kind, string> = { problem: "Problem", suggestion: "Təklif", other: "Digər", rating: "Qiymət" };
export const DEVICE_NAMES = { phone: "telefon", tablet: "planşet", computer: "kompüter" } as const;
export type Device = keyof typeof DEVICE_NAMES;
export const STATUSES = [["new", "Yeni"], ["seen", "Baxıldı"], ["done", "Həll olundu"]] as const;
export type Status = (typeof STATUSES)[number][0];

export const MIN_TEXT = 5;
export const MAX_TEXT = 1000;
export const MIN_ANSWERS = 10; // bu qədər cavabdan sonra «Məşq necə keçdi?» soruşulur
export const SNOOZE_DAYS = 30;
export const ASKED_KEY = "vocab_feedback_asked";

export const ERRORS = {
  inactive: "Rəy göndərmək hələ aktiv deyil",
  limit: "Bir saatda göndərilə bilən rəy sayı doldu. Bir az sonra yenidən yoxlayın.",
  failed: "Göndərmək alınmadı. Yenidən cəhd edin.",
};

// Bazadakı char_length kimi simvolları sayır (emoji bir simvoldur)
export const textLength = (text: string) => [...text.trim()].length;

export function deviceType(width: number, height: number, touch: boolean): Device {
  if (touch) return Math.min(width, height) < 600 ? "phone" : "tablet";
  return width < 640 ? "phone" : "computer";
}

export type Feedback = {
  kind: Kind;
  rating: 1 | -1 | null;
  message: string | null;
  page: string;
  device: Device;
  width: number;
  guestId: string | null;
};

const guestOk = (id: unknown): id is string => typeof id === "string" && id.length >= 8 && id.length <= 100;

// Brauzerdən gələn bütün sahələri yoxlayır; yanlışdırsa null. İstifadəçi ID-si heç vaxt qəbul edilmir
export function parseFeedback(body: unknown): Feedback | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const kind = b.kind as Kind;
  if (!Object.hasOwn(KIND_NAMES, String(b.kind))) return null;
  const rating = kind === "rating" ? b.rating : null;
  if (kind === "rating" && rating !== 1 && rating !== -1) return null;
  if (b.message != null && typeof b.message !== "string") return null;
  const message = typeof b.message === "string" ? b.message.trim() : "";
  const length = textLength(message);
  if (length > MAX_TEXT || (kind !== "rating" && length < MIN_TEXT) || message.includes("\0")) return null;
  // Yalnız səhifənin yolu: parametrlər və # hissəsi atılır
  const page = typeof b.page === "string" ? b.page.split(/[?#]/)[0] : "";
  if (!/^\/[\w\-./]{0,199}$/.test(page)) return null;
  if (!Object.hasOwn(DEVICE_NAMES, String(b.device))) return null;
  const width = Number(b.width);
  if (!Number.isInteger(width) || width < 1 || width > 20000) return null;
  return {
    kind,
    rating: rating as Feedback["rating"],
    message: message || null,
    page,
    device: b.device as Device,
    width,
    guestId: guestOk(b.guestId) ? b.guestId : null,
  };
}

export function parseText(body: unknown): { id: string; message: string; guestId: string | null } | null {
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.id !== "string" || !/^[0-9a-f-]{36}$/i.test(b.id) || typeof b.message !== "string") return null;
  const message = b.message.trim();
  const length = textLength(message);
  if (length < 1 || length > MAX_TEXT || message.includes("\0")) return null;
  return { id: b.id, message, guestId: guestOk(b.guestId) ? b.guestId : null };
}

// Sual yalnız kifayət qədər cavabdan sonra və son 30 gündə soruşulmayıbsa verilir
export function shouldAsk(answers: number, askedAt: number | null, now: number) {
  if (answers < MIN_ANSWERS) return false;
  return askedAt === null || now - askedAt >= SNOOZE_DAYS * 86_400_000;
}

type Store = Pick<Storage, "getItem" | "setItem">;

// Yaddaş bağlıdırsa soruşulmur: əks halda hər dəfə təkrar çıxardı
export function canAsk(answers: number, store: () => Store = () => localStorage, now = Date.now()) {
  try {
    const saved = Number(store().getItem(ASKED_KEY));
    return shouldAsk(answers, saved > 0 ? saved : null, now);
  } catch {
    return false;
  }
}

export function rememberAsked(store: () => Store = () => localStorage, now = Date.now()) {
  try {
    store().setItem(ASKED_KEY, String(now));
  } catch {
    // Yaddaş bağlıdır
  }
}
