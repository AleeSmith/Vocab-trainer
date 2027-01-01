// Tənzimləmələr: hesab məlumatı, ad və parolun dəyişdirilməsi
import { NextResponse } from "next/server";
import { accountOf, getSession, rpc, saveSession, supabaseFetch } from "@/lib/supabase";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const OFFLINE = "Serverə qoşulmaq alınmadı";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return fail("login", 401);
    const { user } = session;
    const account = await accountOf(session.token, user);
    return NextResponse.json({ ...account, email: user.email ?? "", created: user.created_at ?? null });
  } catch {
    return fail(OFFLINE, 502);
  }
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  try {
    if (body?.action === "rename") {
      const name = String(body.name ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
      if (name.length < 2) return fail("Ad ən azı 2 hərf olmalıdır");
      const { data, error, status } = await rpc("vocab_set_name", { p_name: name });
      if (error === "login") return fail("Yenidən daxil olun", status);
      if (error) return fail("Adı dəyişmək hələ mümkün deyil", status);
      return NextResponse.json({ name: data });
    }

    if (body?.action !== "password") return fail("Naməlum əməliyyat");
    const current = String(body.current ?? "");
    const next = String(body.password ?? "");
    if (next.length < 8) return fail("Yeni parol ən azı 8 simvol olmalıdır");
    const session = await getSession();
    if (!session) return fail("Yenidən daxil olun", 401);

    // Açıq qalmış cihazda başqası parolu dəyişə bilməsin deyə cari parol yoxlanılır
    const login = await supabaseFetch("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: JSON.stringify({ email: session.user.email, password: current }),
    });
    if (!login.ok) return login.status === 429 ? fail("Çox cəhd edildi, bir az sonra yoxlayın", 429) : fail("Cari parol yanlışdır", 403);
    const fresh = await login.json();

    const res = await supabaseFetch("/auth/v1/user", { method: "PUT", body: JSON.stringify({ password: next }) }, fresh.access_token);
    if (!res.ok) {
      const code = (await res.json().catch(() => ({}))).error_code;
      console.error("password change failed:", res.status, code);
      return fail(code === "same_password" ? "Yeni parol köhnəsi ilə eynidir" : code === "weak_password" ? "Parol çox sadədir" : "Parol dəyişmədi, yenidən yoxlayın", res.status);
    }
    await supabaseFetch("/auth/v1/logout?scope=local", { method: "POST" }, session.token);
    await saveSession(fresh);
    return NextResponse.json({ ok: true });
  } catch {
    return fail(OFFLINE, 502);
  }
}
