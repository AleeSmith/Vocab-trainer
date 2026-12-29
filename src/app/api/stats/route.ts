import { NextResponse } from "next/server";
import { rpc } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Qrafiklər üçün gündəlik məlumat: öz (defolt), ?student=ID və ya ?group=ID. İcazəni baza yoxlayır.
// supabase/stats.sql işə salınmayıbsa, «unavailable» qaytarılır
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const student = p.get("student");
  const group = p.get("group");
  const days = Math.min(Math.max(Number(p.get("days")) || 30, 7), 180);
  if ((student && !UUID.test(student)) || (group && !UUID.test(group))) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const call: [string, Record<string, unknown>] = student
    ? ["vocab_student_timeline", { p_user: student, p_days: days }]
    : group
    ? ["vocab_group_timeline", { p_group: group, p_days: days }]
    : ["vocab_my_timeline", { p_days: days }];
  try {
    const { data, error, status } = await rpc(...call);
    return NextResponse.json(error ? { error } : data, { status });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
