import { NextResponse } from "next/server";
import { rpc } from "@/lib/supabase";

// Qrupun siyahısı; ?student=ID ilə bir tələbənin hesabatı. İcazəni baza yoxlayır
export async function GET(req: Request) {
  const student = new URL(req.url).searchParams.get("student");
  try {
    const { data, error, status } = student
      ? await rpc("vocab_student_report", { p_user: student })
      : await rpc("vocab_teacher_stats");
    return NextResponse.json(error ? { error } : data, { status });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
