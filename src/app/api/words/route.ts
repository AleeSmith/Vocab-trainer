import { connection, NextResponse } from "next/server";
import { rpc } from "@/lib/supabase";

// Adminin bazaya sonradan əlavə etdiyi sözlər + müəllimin mənə verdiyi sözlər.
// Hesab yoxdursa və ya oxumaq olmursa, boş siyahı
export async function GET() {
  // Hər istəkdə işləsin: cavab istifadəçiyə görə dəyişir
  await connection();
  try {
    // Ardıcıl: eyni anda iki sorğu sessiyanı iki dəfə yeniləyə bilər
    const lists = [await rpc("vocab_added_words"), await rpc("vocab_my_words")];
    return NextResponse.json(lists.flatMap(({ data, error }) => (error || !Array.isArray(data) ? [] : data)));
  } catch {
    return NextResponse.json([]);
  }
}
