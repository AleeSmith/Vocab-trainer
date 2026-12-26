import { NextResponse } from "next/server";
import { getSession, rpc, supabaseFetch } from "@/lib/supabase";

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
    const { data: owner } = await rpc("vocab_owner", {});
    return NextResponse.json({ ...(await res.json()), me: session.user.id, owner: owner ?? null });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const role = body?.role;
  if (!body?.user_id || (role !== "student" && role !== "teacher" && role !== "admin")) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  try {
    const { error, status } = await rpc("vocab_set_role", { p_user: String(body.user_id), p_role: role });
    return NextResponse.json(error ? { error } : { ok: true }, { status });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
