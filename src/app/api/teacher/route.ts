import { NextResponse } from "next/server";
import { rpc } from "@/lib/supabase";
import wordsData from "@/app/data/words.json";

// Qruplar və seçilmiş qrup (?group=ID); ?student=ID ilə bir tələbənin hesabatı. İcazəni baza yoxlayır
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const student = params.get("student");
  const group = params.get("group");
  try {
    const assignments = params.get("assignments");
    const { data, error, status } = assignments
      ? await rpc("vocab_group_assignments", { p_group: assignments })
      : params.get("decks")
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
  const deckName = String(body?.deckName ?? "");
  const calls: Record<string, [string, Record<string, unknown>]> = {
    assign: ["vocab_create_assignment", {
      p_group: group,
      p_student: student || null,
      p_deck: deckName,
      p_deck_id: String(body?.deckId ?? "") || null,
      p_total: wordsData.filter((w) => w.deck === deckName).length,
      p_due: /^\d{4}-\d{2}-\d{2}$/.test(String(body?.due)) ? body.due : null,
    }],
    unassign: ["vocab_delete_assignment", { p_id: String(body?.assignment ?? "") }],
    create: ["vocab_create_group", { p_name: name, p_branch: String(body?.branch ?? "") }],
    createDeck: ["vocab_create_deck", { p_name: name }],
    deleteDeck: ["vocab_delete_deck", { p_deck: deck }],
    addWords: ["vocab_add_words", { p_deck: deck, p_words: Array.isArray(body?.words) ? body.words.slice(0, 500) : [] }],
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
