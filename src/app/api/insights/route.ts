import { NextResponse } from "next/server";
import { rpc } from "@/lib/supabase";

// Ətraflı hesabat: ?student=ID (boşdursa özünün), ?days=7|30|all. İcazəni baza yoxlayır
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const days = params.get("days");
  try {
    const { data, error, status } = await rpc("vocab_insights", {
      p_user: params.get("student"),
      p_days: days === "all" ? null : days === "7" ? 7 : 30,
    });
    return NextResponse.json(error ? { error } : data, { status });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
