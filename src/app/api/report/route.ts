import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

const PAGE_SIZE = 1000;
const MAX_ROWS = 100_000;

type Attempt = {
  player_id: string;
  nickname: string;
  word_en: string;
  is_correct: boolean;
  created_at?: string;
};

const digest = (value: string) => createHash("sha256").update(value).digest();

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const password = process.env.REPORT_PASSWORD;
  const url = process.env.SUPABASE_URL;
  // Service role açarı yalnız serverdə qalır, brauzerə göndərilmir
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!password || !url || !key) {
    return fail(
      "Hesabat qurulmayıb: REPORT_PASSWORD, SUPABASE_URL və SUPABASE_SERVICE_ROLE_KEY lazımdır",
      500
    );
  }

  const body = await req.json().catch(() => null);
  if (!timingSafeEqual(digest(String(body?.password ?? "")), digest(password))) {
    return fail("Parol yanlışdır", 401);
  }

  const rows: Attempt[] = [];
  let truncated = false;
  try {
    // Supabase bir sorğuda məhdud sayda sətir qaytarır, ona görə hissə-hissə oxunur
    for (let offset = 0; ; ) {
      const res = await fetch(
        `${url}/rest/v1/quiz_attempts?select=*&order=player_id,word_id,selected_option,is_correct,nickname&limit=${PAGE_SIZE}&offset=${offset}`,
        {
          headers: { apikey: key, Authorization: `Bearer ${key}` },
          cache: "no-store",
        }
      );
      if (!res.ok) {
        console.error("Report query failed", res.status, await res.text());
        return fail("Bazadan oxumaq alınmadı", 502);
      }
      const page: Attempt[] = await res.json();
      if (page.length === 0) break;
      rows.push(...page);
      offset += page.length;
      if (rows.length >= MAX_ROWS) {
        truncated = true;
        break;
      }
    }
  } catch {
    return fail("Bazaya qoşulmaq alınmadı", 502);
  }

  const players = new Map<
    string,
    {
      nickname: string;
      attempts: number;
      correct: number;
      words: Set<string>;
      misses: Map<string, number>;
      lastAt: string;
    }
  >();

  for (const row of rows) {
    let p = players.get(row.player_id);
    if (!p) {
      p = {
        nickname: row.nickname,
        attempts: 0,
        correct: 0,
        words: new Set(),
        misses: new Map(),
        lastAt: "",
      };
      players.set(row.player_id, p);
    }
    p.attempts += 1;
    p.words.add(row.word_en);
    if (row.is_correct) p.correct += 1;
    else p.misses.set(row.word_en, (p.misses.get(row.word_en) ?? 0) + 1);
    // Ad dəyişibsə, ən son istifadə olunan göstərilir
    if (row.created_at && row.created_at > p.lastAt) {
      p.lastAt = row.created_at;
      p.nickname = row.nickname;
    }
  }

  return NextResponse.json({
    truncated,
    players: Array.from(players, ([id, p]) => ({
      id,
      nickname: p.nickname,
      attempts: p.attempts,
      correct: p.correct,
      words: p.words.size,
      lastAt: p.lastAt || null,
      misses: Array.from(p.misses)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10),
    })).sort((a, b) => b.attempts - a.attempts),
  });
}
