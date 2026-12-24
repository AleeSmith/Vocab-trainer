import { NextResponse } from "next/server";
import wordsData from "@/app/data/words.json";

const words = new Map(wordsData.map((w) => [w.id, w]));

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      player_id,
      nickname,
      word_id,
      selected_option,
    } = body;

    // Reytinq saxtalaşdırılmasın deyə söz və cavabın doğruluğu serverdə müəyyən edilir
    const word = words.get(Number(word_id));

    if (!player_id || !nickname || !word) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      console.error("Attempt not saved: SUPABASE_URL or SUPABASE_ANON_KEY is missing");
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
        deck: word.deck,
        word_id: word.id,
        word_en: word.en,
        selected_option: String(selected_option || "").slice(0, 200),
        is_correct: selected_option === word.az,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("Attempt not saved:", response.status, errText);
      return NextResponse.json({ error: errText }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
