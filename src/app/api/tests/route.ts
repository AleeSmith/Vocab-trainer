import { NextResponse } from "next/server";
import { rpc } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuids = (v: unknown) => (Array.isArray(v) ? v.map(String).filter((x) => UUID.test(x)).slice(0, 500) : []);

// ?mine=1 tələbənin testləri, ?id= bir test, ?teacher=1 müəllimin testləri, ?results= müəllim üçün nəticələr.
// SQL faylı (supabase/tests.sql) işə salınmayıbsa, «unavailable» qaytarılır və səhifə bildiriş göstərir
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const id = p.get("id") ?? p.get("results") ?? "";
  if ((p.get("id") || p.get("results")) && !UUID.test(id)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const call: [string, Record<string, unknown>] = p.get("teacher")
    ? ["vocab_teacher_tests", {}]
    : p.get("results")
    ? ["vocab_test_results_of", { p_test: id }]
    : p.get("id")
    ? ["vocab_get_test", { p_test: id }]
    : ["vocab_my_tests", {}];
  try {
    const { data, error, status } = await rpc(...call);
    return NextResponse.json(error ? { error } : data, { status });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const action = String(body?.action ?? "");
  const id = String(body?.id ?? "");
  let call: [string, Record<string, unknown>];
  if (action === "create") {
    const words = (Array.isArray(body?.words) ? body.words : []).slice(0, 50).map((w: { en?: unknown; az?: unknown }) => ({ en: String(w?.en ?? ""), az: String(w?.az ?? "") }));
    const deadline = body?.deadline ? new Date(String(body.deadline)) : null;
    if (deadline && Number.isNaN(deadline.getTime())) return NextResponse.json({ error: "invalid" }, { status: 400 });
    call = ["vocab_create_test", {
      p_title: String(body?.title ?? "").trim().slice(0, 80), p_words: words,
      p_groups: uuids(body?.groups), p_students: uuids(body?.students), p_deadline: deadline?.toISOString() ?? null,
      p_kinds: (Array.isArray(body?.kinds) ? body.kinds : ["en2az"]).slice(0, 5).map(String),
      p_seconds: Math.floor(Number(body?.seconds) || 0),
    }];
  } else if (action === "delete" && UUID.test(id)) {
    call = ["vocab_delete_test", { p_test: id }];
  } else if (action === "submit" && UUID.test(id)) {
    const answers = (Array.isArray(body?.answers) ? body.answers : []).slice(0, 50).map((a: { id?: unknown; answer?: unknown }) => ({ id: Number(a?.id) || 0, answer: String(a?.answer ?? "").slice(0, 200) }));
    call = ["vocab_submit_test", { p_test: id, p_answers: answers }];
  } else {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  try {
    const { data, error, status } = await rpc(...call);
    return NextResponse.json(error ? { error } : { result: data }, { status });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
