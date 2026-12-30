import { NextResponse } from "next/server";
import { parseFeedback, parseText, STATUSES, KIND_NAMES } from "@/lib/feedback";
import { config, getSession, rpc, supabaseFetch } from "@/lib/supabase";

const reply = (error: string, status: number) => NextResponse.json({ error }, { status });

// Rəy qonaqdan da qəbul olunur, ona görə rpc() yox: sessiya varsa onun tokeni, yoxsa anon sorğu
async function send(name: string, args: Record<string, unknown>) {
  if (!config()) return { error: reply("inactive", 503) };
  const session = await getSession();
  const res = await supabaseFetch(`/rest/v1/rpc/${name}`, { method: "POST", body: JSON.stringify(args) }, session?.token);
  const text = await res.text();
  if (res.ok) return { data: JSON.parse(text || "null") as unknown };
  console.error(`${name} failed:`, res.status, text);
  // PGRST202: funksiya yoxdur, yəni feedback.sql hələ işə salınmayıb
  if (text.includes("PGRST202")) return { error: reply("inactive", 503) };
  if (text.includes("VF429")) return { error: reply("limit", 429) };
  return { error: reply("failed", 502) };
}

export async function POST(req: Request) {
  const feedback = parseFeedback(await req.json().catch(() => null));
  if (!feedback) return reply("invalid", 400);
  try {
    const { data, error } = await send("vocab_send_feedback", {
      p_kind: feedback.kind, p_rating: feedback.rating, p_message: feedback.message,
      p_page: feedback.page, p_device: feedback.device, p_width: feedback.width, p_guest: feedback.guestId,
    });
    return error ?? NextResponse.json({ id: data });
  } catch {
    return reply("failed", 502);
  }
}

// Qiymətə sonradan mətn əlavə etmək
export async function PATCH(req: Request) {
  const text = parseText(await req.json().catch(() => null));
  if (!text) return reply("invalid", 400);
  try {
    const { data, error } = await send("vocab_add_feedback_text", { p_id: text.id, p_message: text.message, p_guest: text.guestId });
    if (error) return error;
    return data === true ? NextResponse.json({ ok: true }) : reply("failed", 409);
  } catch {
    return reply("failed", 502);
  }
}

// Admin: siyahı (?kind=&status=&page=). İcazəni baza yoxlayır
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const kind = params.get("kind") ?? "";
  const status = params.get("status") ?? "";
  try {
    const { data, error, status: code } = await rpc("vocab_admin_feedback", {
      p_kind: Object.hasOwn(KIND_NAMES, kind) ? kind : null,
      p_status: STATUSES.some(([s]) => s === status) ? status : null,
      p_page: Math.max(0, Math.floor(Number(params.get("page")) || 0)),
    });
    return NextResponse.json(error ? { error } : data, { status: code });
  } catch {
    return reply("unavailable", 502);
  }
}

// Admin: statusu dəyişmək
export async function PUT(req: Request) {
  const body = await req.json().catch(() => null);
  if (typeof body?.id !== "string" || !STATUSES.some(([s]) => s === body.status)) return reply("invalid", 400);
  try {
    const { error, status } = await rpc("vocab_feedback_status", { p_id: body.id, p_status: body.status });
    return NextResponse.json(error ? { error } : { ok: true }, { status });
  } catch {
    return reply("unavailable", 502);
  }
}
