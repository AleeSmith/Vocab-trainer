import { connection, NextResponse } from "next/server";
import { rpc } from "@/lib/supabase";

// Müəllimin mənə verdiyi sözlər. Hesab yoxdursa və ya oxumaq olmursa, boş siyahı
export async function GET() {
  // Hər istəkdə işləsin: cavab istifadəçiyə görə dəyişir
  await connection();
  try {
    const { data, error } = await rpc("vocab_my_words");
    return NextResponse.json(error ? [] : data);
  } catch {
    return NextResponse.json([]);
  }
}
