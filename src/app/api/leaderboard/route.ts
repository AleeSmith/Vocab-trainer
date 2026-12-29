import { NextResponse } from "next/server";
import { getSession, supabaseFetch } from "@/lib/supabase";

export async function GET() {
  try {
    const session = await getSession();
    const call = (name: string) =>
      supabaseFetch(`/rest/v1/rpc/${name}`, { method: "POST", body: "{}" }, session?.token);
    // public-profiles.sql işə salınmayıbsa, profilsiz sadə reytinq qaytarılır
    let res = await call("vocab_leaderboard_profiles");
    if (!res.ok) res = await call("get_leaderboard");
    if (!res.ok) {
      console.error("Leaderboard query failed", res.status, await res.text());
      return NextResponse.json({ error: "Leaderboard unavailable" }, { status: 502 });
    }
    return NextResponse.json({ rows: await res.json(), signedIn: Boolean(session) });
  } catch {
    return NextResponse.json({ error: "Leaderboard unavailable" }, { status: 502 });
  }
}
