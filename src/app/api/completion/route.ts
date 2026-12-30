import { NextResponse } from "next/server";
import { rpc } from "@/lib/supabase";

// Tamamlama faizi: ?group=ID (müəllim) və ya bütün tələbələr (admin). İcazəni baza yoxlayır
export async function GET(req: Request) {
  const group = new URL(req.url).searchParams.get("group");
  try {
    const { data, error, status } = await rpc("vocab_completion", group ? { p_group: group } : {});
    return NextResponse.json(error ? { error } : data, { status });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
