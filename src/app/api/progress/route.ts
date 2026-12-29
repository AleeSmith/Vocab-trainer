import { NextResponse } from "next/server";
import { rpc } from "@/lib/supabase";

const unavailable = () => NextResponse.json({ error: "unavailable" }, { status: 502 });

// Daxil olmuş istifadəçinin irəliləyişi. Yalnız öz sətri: bunu baza təmin edir
export async function GET() {
  try {
    const { data, error, status } = await rpc("vocab_get_progress");
    return NextResponse.json(error ? { error } : data, { status });
  } catch {
    return unavailable();
  }
}

export async function PUT(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body?.data || !body?.userId) return NextResponse.json({ error: "invalid" }, { status: 400 });
  try {
    // Başqa tabda hesab dəyişibsə, bir istifadəçinin məlumatı digərinə yazılmasın
    const current = await rpc("vocab_get_progress");
    if (current.error) return NextResponse.json({ error: current.error }, { status: current.status });
    if ((current.data as { userId?: string } | null)?.userId !== body.userId) {
      return NextResponse.json({ error: "account" }, { status: 409 });
    }
    const { error, status } = await rpc("vocab_save_progress", { p_data: body.data });
    return NextResponse.json(error ? { error } : { ok: true }, { status });
  } catch {
    return unavailable();
  }
}
