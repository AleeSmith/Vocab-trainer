import { NextResponse } from "next/server";
import { rpc } from "@/lib/supabase";

// Bir tələbənin tamamladığı sözlər (?student=ID). İcazəni baza yoxlayır
export async function GET(req: Request) {
  const student = new URL(req.url).searchParams.get("student");
  if (!student) return NextResponse.json({ error: "invalid" }, { status: 400 });
  try {
    const { data, error, status } = await rpc("vocab_student_completion", { p_user: student });
    return NextResponse.json(error ? { error } : data, { status });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
