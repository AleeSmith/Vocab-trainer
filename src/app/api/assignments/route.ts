import { connection, NextResponse } from "next/server";
import { rpc } from "@/lib/supabase";

// Tələbənin öz tapşırıqları. Hesab yoxdursa və ya oxumaq olmursa, boş siyahı
export async function GET() {
  await connection();
  try {
    const { data, error } = await rpc("vocab_my_assignments");
    return NextResponse.json(error ? [] : data);
  } catch {
    return NextResponse.json([]);
  }
}
