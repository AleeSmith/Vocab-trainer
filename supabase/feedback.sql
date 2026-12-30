-- İstifadəçi rəyləri (problem, təklif, məşqdən sonrakı qiymət).
-- accounts.sql-dən SONRA Supabase → SQL Editor-də bütöv işə salın (təkrar işə salmaq təhlükəsizdir).

create table if not exists public.vocab_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  guest_id text check (char_length(guest_id) between 8 and 100),
  kind text not null check (kind in ('problem', 'suggestion', 'other', 'rating')),
  rating smallint check (rating in (1, -1)),
  message text,
  page text not null check (char_length(page) <= 200 and page like '/%' and page !~ '[?#]'),
  device text not null check (device in ('phone', 'tablet', 'computer')),
  screen_width int not null check (screen_width between 1 and 20000),
  status text not null default 'new' check (status in ('new', 'seen', 'done')),
  created_at timestamptz not null default now(),
  -- Qiymətdə mətn istəyə bağlıdır; qalan rəylərdə 5-1000 simvol
  constraint vocab_feedback_content check (
    case when kind = 'rating'
      then rating is not null and (message is null or char_length(message) between 1 and 1000)
      else rating is null and message is not null and char_length(message) between 5 and 1000
    end)
);
create index if not exists vocab_feedback_created on public.vocab_feedback (created_at desc);
-- RLS qaydası yoxdur: cədvələ yalnız aşağıdakı funksiyalarla çatmaq olur
alter table public.vocab_feedback enable row level security;
revoke all on table public.vocab_feedback from public, anon, authenticated;

create or replace function public.vocab_send_feedback(
  p_kind text, p_rating int, p_message text, p_page text, p_device text, p_width int, p_guest text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  guest text := case when auth.uid() is null then p_guest end;
  new_id uuid;
begin
  if me is null and coalesce(char_length(guest), 0) < 8 then
    raise exception 'guest id required';
  end if;
  -- Eyni anda gələn sorğular həddi keçməsin deyə yazılar növbə ilə işlənir
  perform pg_advisory_xact_lock(hashtext('vocab_feedback'));
  if (select count(*) from public.vocab_feedback f
      where f.created_at > now() - interval '1 hour'
        and case when me is null then f.user_id is null and f.guest_id = guest else f.user_id = me end) >= 5
     or (me is null and (select count(*) from public.vocab_feedback f
      where f.created_at > now() - interval '1 hour' and f.guest_id is not null) >= 100) then
    raise exception 'feedback limit' using errcode = 'VF429';
  end if;
  insert into public.vocab_feedback (user_id, guest_id, kind, rating, message, page, device, screen_width)
  values (me, guest, p_kind, p_rating, nullif(trim(coalesce(p_message, '')), ''), p_page, p_device, p_width)
  returning id into new_id;
  return new_id;
end $$;

-- Qiymətə sonradan mətn: yalnız öz rəyinə, 1 saat ərzində və mətn hələ boşdursa
create or replace function public.vocab_add_feedback_text(p_id uuid, p_message text, p_guest text default null) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.vocab_feedback f set message = trim(p_message), status = 'new'
  where f.id = p_id
    and f.message is null
    and f.created_at > now() - interval '1 hour'
    and char_length(trim(coalesce(p_message, ''))) between 1 and 1000
    and case when auth.uid() is null then f.user_id is null and f.guest_id = p_guest else f.user_id = auth.uid() end;
  return found;
end $$;

-- Admin: 50-lik səhifələrlə siyahı və saylar
create or replace function public.vocab_admin_feedback(p_kind text default null, p_status text default null, p_page int default 0)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_vocab_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'rows', (select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc, r.id), '[]'::jsonb)
      from (
        select f.id, f.kind, f.rating, f.message, f.page, f.device, f.screen_width, f.status, f.created_at,
               case when f.user_id is null then null else coalesce(p.name, 'İstifadəçi') end as name
        from public.vocab_feedback f
        left join public.vocab_profiles p on p.id = f.user_id
        where (p_kind is null or f.kind = p_kind) and (p_status is null or f.status = p_status)
        order by f.created_at desc, f.id
        limit 50 offset greatest(coalesce(p_page, 0), 0) * 50
      ) r),
    'total', (select count(*) from public.vocab_feedback f
      where (p_kind is null or f.kind = p_kind) and (p_status is null or f.status = p_status)),
    'newCount', (select count(*) from public.vocab_feedback where status = 'new'),
    'up', (select count(*) from public.vocab_feedback where rating = 1),
    'down', (select count(*) from public.vocab_feedback where rating = -1));
end $$;

create or replace function public.vocab_feedback_status(p_id uuid, p_status text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_vocab_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;
  update public.vocab_feedback set status = p_status where id = p_id;
  return found;
end $$;

revoke all on function public.vocab_send_feedback(text, int, text, text, text, int, text),
  public.vocab_add_feedback_text(uuid, text, text),
  public.vocab_admin_feedback(text, text, int), public.vocab_feedback_status(uuid, text)
  from public, anon, authenticated;
grant execute on function public.vocab_send_feedback(text, int, text, text, text, int, text),
  public.vocab_add_feedback_text(uuid, text, text) to anon, authenticated;
grant execute on function public.vocab_admin_feedback(text, text, int),
  public.vocab_feedback_status(uuid, text) to authenticated;
