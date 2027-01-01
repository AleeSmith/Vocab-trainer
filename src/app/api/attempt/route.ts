import { NextResponse } from "next/server";
import wordsData from "@/app/data/words.json";
import { relevel } from "@/lib/levels";
import { isCorrect, sentenceFor, TEACHER_WORD_ID, type Kind, type Word } from "@/app/questions";
import { accountOf, config, getSession, rpc, supabaseFetch } from "@/lib/supabase";

const words = new Map(wordsData.map((w) => [w.id, w]));

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { player_id, nickname, word_id, selected_option, mode, answer_ms, kind: body_kind } = body;

    // Reytinq saxtalaşdırılmasın deyə söz və cavabın doğruluğu serverdə müəyyən edilir
    // Müəllim sözü yalnız onu görə bilən istifadəçi üçün tapılır; faylda olmayan digər söz admin əlavəsidir
    const id = Number(word_id);
    const custom: Word[] =
      Number.isInteger(id) && id > 0 && !words.has(id) && config()
        ? (((await rpc(id >= TEACHER_WORD_ID ? "vocab_my_words" : "vocab_added_words")).data as Word[] | null) ?? [])
        : [];
    const word = words.get(id) ?? relevel([...wordsData, ...custom]).find((w) => w.id === id);
    if (!player_id || !nickname || !word) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    if (!config()) {
      console.error("Attempt not saved: SUPABASE_URL or SUPABASE_ANON_KEY is missing");
      return NextResponse.json(
        { error: "Supabase env variables not configured" },
        { status: 500 }
      );
    }

    // Hesaba daxil olubsa, ad və ID brauzerdən yox, sessiyadan götürülür
    const session = await getSession();
    const account = session ? await accountOf(session.token, session.user) : null;

    const asked: Kind = ["az2en", "write", "writeaz", "cloze"].includes(body_kind) ? body_kind : "en2az";
    const kind: Kind = asked === "cloze" && !sentenceFor(word) ? "en2az" : asked;

    const row = {
      player_id: session ? session.user.id : String(player_id).slice(0, 100),
      nickname: account ? account.name : String(nickname).trim().slice(0, 50),
      deck: word.deck,
      word_id: word.id,
      word_en: word.en,
      selected_option: String(selected_option || "").slice(0, 200),
      is_correct: isCorrect(kind, word, String(selected_option || ""), [...wordsData, ...custom]),
    };
    const analytics = {
      mode: mode === "fast" ? "fast" : "normal",
      // Bazada iki yazı istiqaməti bir «write» tipi kimi saxlanılır
      kind: kind === "writeaz" ? "write" : kind,
      response_time_ms: Math.min(Math.max(Math.round(Number(answer_ms)) || 0, 0), 600_000),
    };

    const insert = (data: object) =>
      supabaseFetch(
        "/rest/v1/quiz_attempts",
        { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(data) },
        session?.token
      );

    let response = await insert({ ...row, ...analytics });
    let errText = response.ok ? "" : await response.text();
    // accounts.sql hələ işə salınmayıbsa, yeni sütunlarsız yazılır ki, nəticə itməsin
    if (errText.includes("PGRST204")) {
      response = await insert(row);
      errText = response.ok ? "" : await response.text();
    }

    if (!response.ok) {
      console.error("Attempt not saved:", response.status, errText);
      // Bazanın xəta mətni yalnız server jurnalında qalır
      return NextResponse.json({ error: "Cavab yadda saxlanmadı" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
