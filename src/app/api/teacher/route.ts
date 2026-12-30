import { NextResponse } from "next/server";
import { rpc } from "@/lib/supabase";

// Qruplar və seçilmiş qrup (?group=ID); ?student=ID ilə bir tələbənin hesabatı. İcazəni baza yoxlayır
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const student = params.get("student");
  const group = params.get("group");
  try {
    const { data, error, status } = params.get("decks")
      ? await rpc("vocab_teacher_decks")
      : student
      ? await rpc("vocab_student_report", { p_user: student })
      : await rpc("vocab_teacher_stats", group ? { p_group: group } : {});
    return NextResponse.json(error ? { error } : data, { status });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}

// Qruplar, tələbələr və söz dəstələri üzərində dəyişikliklər
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const group = String(body?.group ?? "");
  const student = String(body?.student ?? "");
  const deck = String(body?.deck ?? "");
  const name = String(body?.name ?? "").trim().slice(0, 40);
  const calls: Record<string, [string, Record<string, unknown>]> = {
    create: ["vocab_create_group", { p_name: name, p_branch: String(body?.branch ?? "") }],
    createDeck: ["vocab_create_deck", { p_name: name }],
    deleteDeck: ["vocab_delete_deck", { p_deck: deck }],
    addWords: ["vocab_add_words", { p_deck: deck, p_words: Array.isArray(body?.words) ? body.words.slice(0, 500) : [] }],
    renameDeck: ["vocab_rename_deck", { p_deck: deck, p_name: name }],
    updateWord: ["vocab_update_word", { p_word: Number(body?.word) || 0, p_en: String(body?.en ?? ""), p_az: String(body?.az ?? "") }],
    removeWord: ["vocab_remove_word", { p_word: Number(body?.word) || 0 }],
    deckGroups: ["vocab_set_deck_groups", { p_deck: deck, p_groups: Array.isArray(body?.groups) ? body.groups : [] }],
    delete: ["vocab_delete_group", { p_group: group }],
    add: ["vocab_add_student", { p_group: group, p_user: student }],
    remove: ["vocab_remove_student", { p_user: student }],
  };
  const action = String(body?.action ?? "");
  if (!Object.hasOwn(calls, action)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  try {
    const { data, error, status } = await rpc(...calls[action]);
    return NextResponse.json(error ? { error } : { id: data }, { status });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
