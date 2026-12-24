import { NextResponse } from "next/server";
import { getSession, supabaseFetch } from "@/lib/supabase";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "login" }, { status: 401 });

    // Admin yoxlaması bazanın özündə aparılır (vocab_admin_stats)
    const res = await supabaseFetch(
      "/rest/v1/rpc/vocab_admin_stats",
      { method: "POST", body: "{}" },
      session.token
    );
    if (!res.ok) {
      const text = await res.text();
      console.error("Admin stats failed:", res.status, text);
      const forbidden = text.includes("42501");
      return NextResponse.json(
        { error: forbidden ? "forbidden" : "unavailable" },
        { status: forbidden ? 403 : 502 }
      );
    }
    return NextResponse.json(await res.json());
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
