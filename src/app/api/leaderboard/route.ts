import { NextResponse } from "next/server";
import { getSession, supabaseFetch } from "@/lib/supabase";

export async function GET() {
  try {
    const session = await getSession();
    const res = await supabaseFetch(
      "/rest/v1/rpc/get_leaderboard",
      { method: "POST", body: "{}" },
      session?.token
    );
    if (!res.ok) {
      console.error("Leaderboard query failed", res.status, await res.text());
      return NextResponse.json({ error: "Leaderboard unavailable" }, { status: 502 });
    }
    return NextResponse.json({ rows: await res.json(), signedIn: Boolean(session) });
  } catch {
    return NextResponse.json({ error: "Leaderboard unavailable" }, { status: 502 });
  }
}
