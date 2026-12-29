import { NextResponse } from "next/server";
import { rpc } from "@/lib/supabase";

const unavailable = () => NextResponse.json({ error: "unavailable" }, { status: 502 });

// Öz nəticələrim və qrup məlumatım
export async function GET() {
  try {
    const info = await rpc("vocab_my_info");
    if (info.error) return NextResponse.json({ error: info.error }, { status: info.status });
    const report = await rpc("vocab_my_report");
    if (report.error) return NextResponse.json({ error: report.error }, { status: report.status });
    return NextResponse.json({ info: info.data, report: report.data });
  } catch {
    return unavailable();
  }
}

// Müəllim qrupuna qoşulmaq və ya ayrılmaq; baş admin üçün rol dəyişmək
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  try {
    if (body?.action === "view") {
      if (!["student", "teacher", "admin"].includes(body.role)) {
        return NextResponse.json({ error: "invalid" }, { status: 400 });
      }
      const { error, status } = await rpc("vocab_set_view", { p_role: body.role });
      return NextResponse.json(error ? { error } : { ok: true }, { status });
    }
    if (body?.action === "leave") {
      const { error, status } = await rpc("vocab_leave_group");
      return NextResponse.json(error ? { error } : { teacher: null }, { status });
    }
    const code = String(body?.code ?? "").trim().slice(0, 20);
    if (body?.action !== "join" || !code) {
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    const { data, error, status } = await rpc("vocab_join_group", { p_code: code });
    if (error) return NextResponse.json({ error }, { status });
    if (!data) return NextResponse.json({ error: "code" }, { status: 404 });
    return NextResponse.json({ teacher: data });
  } catch {
    return unavailable();
  }
}
