# Hazırdır: Vocab-trainer yenidən dizaynı (branch `redesign`)

Bütün işlər `app/` qovluğunda, `redesign` branch-ında, hər addım ayrı commit-dədir. **Heç nə push və ya deploy edilməyib, real bazaya qoşulmayıb.**

## Nə dəyişdi
1. **Dizayn** – bej tema əvəzinə təmiz açıq dizayn: ağ + boz-mavi tonlar, bir vurğu rəngi (`#2563eb`), Azərbaycan hərflərini dəstəkləyən Inter şrifti. Ortaq `Button` komponenti və `.btn/.card/.input` siniflər: 3 ölçü, hover, focus-visible, disabled və loading halları. Köhnə rəng sistemi ilə işləyən bütün səhifələr (giriş, ana səhifə, quiz, hesabat, profil, reytinq, müəllim, admin) avtomatik yeni rəngləri alır.
2. **Müəllim testləri** – müəllim dəstədən və ya seçilmiş sözlərdən (ən çox 50) test yaradır, qrupa və/və ya ayrıca tələbələrə təyin edir, istəyə görə son tarix qoyur. Tələbə `/tests` səhifəsində görür və verir; müəllim kimin bitirdiyini, balları və ən çox səhv edilən sözləri görür. Bal və son tarix serverdə yoxlanılır, nəticələr reytinqə qarışmır.
3. **Statistika** – real məlumatdan SVG qrafiklər: gündəlik fəaliyyət, zamanla dəqiqlik, öyrənilən sözlər (yığılmış). Tələbə üçün `/me`, müəllim üçün hər tələbə və hər qrup. Ən çətin sözlər əvvəlki hesabatda var idi və qalır.
4. **Öyrənmə** – 3 yeni xüsusiyyət (ana səhifədə «Əlavə məşqlər»): **Təkrar** (aralıqlı təkrar, Leitner qutuları), **Cüt tap** (söz–tərcümə əlaşdırma), **Dinlə və seç** (səsləndirilən sözü tap).
5. **Kod** – ESLint: 0 xəta, 0 xəbərdarlıq. `page.tsx`-dən quiz məntiqi (`quiz/logic.ts`) və ayarlar paneli (`SettingsPanel.tsx`) çıxarıldı. Vitest ilə 38 test.

## Necə sınamaq (`app/` qovluğunda)
```
npm install --legacy-peer-deps
npm run lint && npm test && npm run build
npm run dev
```
Giriş etmədən `/`, `/match`, `/listen`, `/review` açılır.

## Hansı SQL faylları işə salınmalıdır (Supabase SQL Editor, **əvvəl test layihəsində**)
Mövcud fayllardan sonra, bu ardıcıllıqla (hamısı təkrar işə salmaq üçün təhlükəsizdir):
1. `supabase/tests.sql` – müəllim testləri (3 cədvəl RLS ilə, funksiyalar `42501` icazə yoxlaması ilə)
2. `supabase/stats.sql` – qrafiklər üçün gündəlik məlumat funksiyaları

Bu fayllar işə salınmayıbsa sayt işləyir: Testlər və Qrafiklər bölmələrində «hələ aktiv deyil» bildirişi görünür. Mövcud SQL fayllarına toxunulmayıb.

## Nə yoxlanıldı
- `npm run lint` (0 problem), `npm test` (38 test keçdi), `npm run build` (uğurlu) – hər addımdan sonra.
- Giriş ekranı (1280px) və `/match` (500px) başsız Chrome ilə baxıldı.
- SQL faylları **bazada işə salınmayıb, sintaksisi yoxlanmayıb** (baza yoxdur).

## Nə qalıb / bilinən problemlər
- Daxil olmuş hesabla axınlar (test yaratmaq/vermək, nəticələr, qrafiklər) real bazasız yoxlanılmayıb; SQL-i test layihəsində işlədib sınayın.
- Test sözləri (cavablarla) tələbənin brauzerinə göndərilir; bal serverdə hesablanır, amma texniki bilikli tələbə cavabları görə bilər.
- `src/app/page.tsx` hələ 784 sətirdir (hədəf ~250): quiz ekranı və auth/sinxron hissələri hələ bölünməyib.
- Digər səhifələr (müəllim, admin, profil) şəkil ilə baxılmayıb (giriş tələb edir); 360px telefon ölçüsü başsız Chrome-un minimum eni səbəbilə dəqiq yoxlanılmayıb.
- Qrafiklərdə SVG `preserveAspectRatio="none"` olduğu üçün nöqtələr bir qədər uzana bilər.
- `npm install` üçün `--legacy-peer-deps` lazımdır (vitest `@types/node` peer konflikti).
- Cümlə doldurma əlavə edilmədi: yalnız ~40 cümlə var.
