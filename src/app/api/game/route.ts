import { NextResponse } from "next/server";
import { rpc } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const invalid = () => NextResponse.json({ error: "invalid" }, { status: 400 });
const unavailable = () => NextResponse.json({ error: "unavailable" }, { status: 502 });

async function run(name: string, args: Record<string, unknown>) {
  try {
    const { data, error, status } = await rpc(name, args);
    return NextResponse.json(error ? { error } : { result: data }, { status });
  } catch {
    return unavailable();
  }
}

// ?id= oyunun vəziyyəti (hər 1-2 saniyədən bir soruşulur)
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  return UUID.test(id) ? run("vocab_game_state", { p_game: id }) : invalid();
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const action = String(body?.action ?? "");
  const id = String(body?.id ?? "");
  if (action === "create") {
    const words = (Array.isArray(body?.words) ? body.words : []).slice(0, 200).map((w: { en?: unknown; az?: unknown }) => ({ en: String(w?.en ?? ""), az: String(w?.az ?? "") }));
    return run("vocab_game_create", { p_words: words, p_kind: body?.kind === "az2en" ? "az2en" : "en2az", p_seconds: Math.floor(Number(body?.seconds) || 20) });
  }
  if (action === "join") return run("vocab_game_join", { p_pin: String(body?.pin ?? "").slice(0, 10) });
  if (!UUID.test(id)) return invalid();
  const current = Math.floor(Number(body?.current) || 0);
  if (action === "advance") return run("vocab_game_advance", { p_game: id, p_state: String(body?.state ?? ""), p_current: current });
  if (action === "answer") return run("vocab_game_answer", { p_game: id, p_current: current, p_answer: String(body?.answer ?? "").slice(0, 200) });
  return invalid();
}
