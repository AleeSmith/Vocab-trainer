import { NextResponse } from "next/server";
import {
  accountOf,
  clearSession,
  config,
  getSession,
  saveSession,
  supabaseFetch,
} from "@/lib/supabase";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

const MESSAGES: Record<string, string> = {
  invalid_credentials: "E-poçt və ya parol yanlışdır",
  user_already_exists: "Bu e-poçt artıq qeydiyyatdan keçib",
  email_not_confirmed: "Əvvəlcə e-poçtunuza gələn linklə hesabı təsdiqləyin",
  weak_password: "Parol çox sadədir",
  email_address_invalid: "E-poçt ünvanı düzgün deyil",
  over_request_rate_limit: "Çox cəhd edildi, bir az sonra yenidən yoxlayın",
  over_email_send_rate_limit: "Çox məktub göndərildi, bir az sonra yenidən yoxlayın",
};

async function authError(res: Response) {
  const body = await res.json().catch(() => ({}));
  console.error("Auth failed:", res.status, body.error_code ?? body.msg);
  return fail(MESSAGES[body.error_code] ?? "Alınmadı, yenidən yoxlayın", res.status);
}

export async function GET() {
  try {
    const session = await getSession();
    return NextResponse.json({
      account: session ? await accountOf(session.token, session.user) : null,
    });
  } catch {
    return NextResponse.json({ account: null });
  }
}

export async function POST(req: Request) {
  if (!config()) return fail("Qeydiyyat hələ qurulmayıb (Supabase ayarları yoxdur)", 500);
  const body = await req.json().catch(() => null);
  const action = String(body?.action ?? "");
  const email = String(body?.email ?? "").trim();
  const password = String(body?.password ?? "");

  try {
    if (action === "logout") {
      const session = await getSession();
      if (session) {
        await supabaseFetch("/auth/v1/logout?scope=local", { method: "POST" }, session.token);
      }
      await clearSession();
      return NextResponse.json({ ok: true });
    }

    if (action === "recover") {
      const redirect = encodeURIComponent(`${new URL(req.url).origin}/reset`);
      const res = await supabaseFetch(`/auth/v1/recover?redirect_to=${redirect}`, {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      return res.ok ? NextResponse.json({ ok: true }) : authError(res);
    }

    if (password.length < 8) return fail("Parol ən azı 8 simvol olmalıdır");

    if (action === "reset") {
      const res = await supabaseFetch(
        "/auth/v1/user",
        { method: "PUT", body: JSON.stringify({ password }) },
        String(body?.access_token ?? "")
      );
      return res.ok ? NextResponse.json({ ok: true }) : authError(res);
    }

    if (action !== "signup" && action !== "login") return fail("Naməlum əməliyyat");

    const firstName = String(body?.first_name ?? "").trim().slice(0, 30);
    const lastName = String(body?.last_name ?? "").trim().slice(0, 30);
    if (action === "signup" && (!firstName || !lastName)) return fail("Ad və soyadınızı yazın");
    const name = `${firstName} ${lastName}`.slice(0, 40);

    const res = await supabaseFetch(
      action === "signup" ? "/auth/v1/signup" : "/auth/v1/token?grant_type=password",
      {
        method: "POST",
        body: JSON.stringify(
          action === "signup"
            ? { email, password, data: { name, first_name: firstName, last_name: lastName } }
            : { email, password }
        ),
      }
    );
    if (!res.ok) return authError(res);

    const session = await res.json();
    // E-poçt təsdiqi açıqdırsa, qeydiyyat sessiya qaytarmır
    if (!session.access_token) return NextResponse.json({ confirmEmail: true });
    await saveSession(session);

    let claimed = 0;
    const claim = await supabaseFetch(
      "/rest/v1/rpc/vocab_claim_history",
      { method: "POST", body: JSON.stringify({ p_guest_id: String(body?.guest_id ?? "") }) },
      session.access_token
    );
    if (claim.ok) claimed = Number(await claim.json()) || 0;

    return NextResponse.json({
      account: await accountOf(session.access_token, session.user),
      claimed,
    });
  } catch {
    return fail("Serverə qoşulmaq alınmadı", 502);
  }
}
