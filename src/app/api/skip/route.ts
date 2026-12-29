import { NextResponse } from "next/server";
import { rpc } from "@/lib/supabase";

// «Keç» ilə ötürülən sual (yalnız hesabı olanlar üçün yazılır)
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const word = Number(body?.word_id);
  if (!Number.isInteger(word) || word <= 0) return NextResponse.json({ error: "invalid" }, { status: 400 });
  try {
    const { error, status } = await rpc("vocab_add_skip", { p_word: word, p_en: String(body?.word_en ?? "").slice(0, 80) });
    return NextResponse.json(error ? { error } : { ok: true }, { status });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
