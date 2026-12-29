// Yalnız server tərəfi: açarlar və sessiya tokenləri brauzer koduna düşmür
import { cookies } from "next/headers";

const ACCESS = "vocab_access";
const REFRESH = "vocab_refresh";

export type AuthSession = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
};

export function config() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

// token verilməsə, sorğu qonaq (anon) kimi gedir
export function supabaseFetch(path: string, init: RequestInit = {}, token?: string) {
  const env = config();
  if (!env) throw new Error("Supabase env variables not configured");
  return fetch(`${env.url}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      apikey: env.key,
      Authorization: `Bearer ${token ?? env.key}`,
      ...init.headers,
    },
  });
}

export async function saveSession(session: AuthSession) {
  const store = await cookies();
  const options = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
  store.set(ACCESS, session.access_token, { ...options, maxAge: session.expires_in });
  store.set(REFRESH, session.refresh_token, { ...options, maxAge: 60 * 60 * 24 * 60 });
}

export async function clearSession() {
  const store = await cookies();
  store.delete(ACCESS);
  store.delete(REFRESH);
}

type User = { id: string; user_metadata?: { name?: string } };

// Daxil olmuş istifadəçi; token köhnəlibsə yenilənir
export async function getSession(): Promise<{ token: string; user: User } | null> {
  if (!config()) return null;
  const store = await cookies();
  const access = store.get(ACCESS)?.value;
  if (access) {
    const res = await supabaseFetch("/auth/v1/user", {}, access);
    if (res.ok) return { token: access, user: await res.json() };
  }
  const refresh = store.get(REFRESH)?.value;
  if (!refresh) return null;
  const res = await supabaseFetch("/auth/v1/token?grant_type=refresh_token", {
    method: "POST",
    body: JSON.stringify({ refresh_token: refresh }),
  });
  if (!res.ok) {
    if (res.status === 400 || res.status === 401) await clearSession();
    return null;
  }
  const session = await res.json();
  await saveSession(session);
  return { token: session.access_token, user: session.user };
}

export async function accountOf(token: string, user: User) {
  const [profile, info] = await Promise.all([
    supabaseFetch(`/rest/v1/vocab_profiles?select=name&id=eq.${user.id}`, {}, token),
    supabaseFetch("/rest/v1/rpc/vocab_my_info", { method: "POST", body: "{}" }, token),
  ]);
  const rows = profile.ok ? await profile.json() : [];
  const me = info.ok ? await info.json() : null;
  return {
    name: String(rows[0]?.name ?? user.user_metadata?.name ?? "İstifadəçi"),
    isAdmin: me?.isAdmin === true,
    isTeacher: me?.role === "teacher",
    canSwitch: me?.canSwitch === true,
    viewAs: typeof me?.viewAs === "string" ? me.viewAs : null,
  };
}

// Daxil olmuş istifadəçi adından baza funksiyasını çağırır. İcazəni baza yoxlayır (42501)
export async function rpc(
  name: string,
  args: Record<string, unknown> = {}
): Promise<{ data: unknown; error?: "login" | "forbidden" | "unavailable"; status: number }> {
  const session = await getSession();
  if (!session) return { data: null, error: "login", status: 401 };
  const res = await supabaseFetch(
    `/rest/v1/rpc/${name}`,
    { method: "POST", body: JSON.stringify(args) },
    session.token
  );
  const text = await res.text();
  if (res.ok) return { data: text ? JSON.parse(text) : null, status: 200 };
  console.error(`${name} failed:`, res.status, text);
  return text.includes("42501")
    ? { data: null, error: "forbidden", status: 403 }
    : { data: null, error: "unavailable", status: 502 };
}
