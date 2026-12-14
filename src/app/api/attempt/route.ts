import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      player_id,
      nickname,
      deck,
      word_id,
      word_en,
      selected_option,
      is_correct,
    } = body;

    if (!player_id || !nickname || !word_en) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: "Supabase env variables not configured" },
        { status: 500 }
      );
    }

    const response = await fetch(`${supabaseUrl}/rest/v1/quiz_attempts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        player_id: String(player_id).slice(0, 100),
        nickname: String(nickname).trim().slice(0, 50),
        deck: String(deck || "").slice(0, 100),
        word_id: Number(word_id) || 0,
        word_en: String(word_en).slice(0, 100),
        selected_option: String(selected_option || "").slice(0, 200),
        is_correct: Boolean(is_correct),
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json({ error: errText }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
