import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "Supabase env variables not configured" }, { status: 500 });
  }

  const body = await req.json().catch(() => null);

  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/get_leaderboard`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
      body: JSON.stringify({ p_player_id: String(body?.player_id ?? "").slice(0, 100) }),
      cache: "no-store",
    });
    if (!response.ok) {
      console.error("Leaderboard query failed", response.status, await response.text());
      return NextResponse.json({ error: "Leaderboard unavailable" }, { status: 502 });
    }
    return NextResponse.json({ rows: await response.json() });
  } catch {
    return NextResponse.json({ error: "Leaderboard unavailable" }, { status: 502 });
  }
}
