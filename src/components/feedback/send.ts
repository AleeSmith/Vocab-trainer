// Brauzer tərəfi: rəyi serverə göndərmək
import { deviceType, ERRORS, type Kind } from "@/lib/feedback";

const PLAYER_ID_KEY = "vocab_player_id"; // page.tsx ilə eyni açar
let memoryId = "";

function guestId() {
  try {
    const saved = localStorage.getItem(PLAYER_ID_KEY);
    if (saved) return saved;
    const fresh = crypto.randomUUID();
    localStorage.setItem(PLAYER_ID_KEY, fresh);
    return fresh;
  } catch {
    return (memoryId ||= `player-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  }
}

async function request(method: "POST" | "PATCH", body: object): Promise<{ id?: string; error?: string }> {
  try {
    const res = await fetch("/api/feedback", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (res.ok) return data;
    return { error: data.error === "inactive" ? ERRORS.inactive : data.error === "limit" ? ERRORS.limit : ERRORS.failed };
  } catch {
    return { error: ERRORS.failed };
  }
}

export function sendFeedback(kind: Kind, message: string, rating: 1 | -1 | null = null) {
  const touch = window.matchMedia("(pointer: coarse)").matches;
  return request("POST", {
    kind,
    message,
    rating,
    page: window.location.pathname,
    device: deviceType(window.innerWidth, window.innerHeight, touch),
    width: window.innerWidth,
    guestId: guestId(),
  });
}

export const addFeedbackText = (id: string, message: string) => request("PATCH", { id, message, guestId: guestId() });
