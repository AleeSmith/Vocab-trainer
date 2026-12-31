import { connection, NextResponse } from "next/server";
import { rpc } from "@/lib/supabase";

// Admin yoxlaması bazanın özündə aparılır (words-admin.sql)
const reply = async (call: ReturnType<typeof rpc>) => {
  try {
    const { data, error, status } = await call;
    return NextResponse.json(error ? { error } : data ?? { ok: true }, { status: error ? status : 200 });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
};

export async function GET() {
  await connection();
  return reply(rpc("vocab_added_words"));
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!Array.isArray(body?.words) || body.words.length === 0 || body.words.length > 500) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  return reply(rpc("vocab_admin_add_words", { p_category: String(body.category ?? ""), p_words: body.words }));
}

export async function DELETE(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "invalid" }, { status: 400 });
  return reply(rpc("vocab_admin_delete_word", { p_word: id }));
}
