// Planların siyahısı. Qiymət və ya tərkib dəyişəndə yalnız bu faylı redaktə edin
export type Plan = {
  name: string;
  price: string | null; // aylıq rəsmi qiymət, manatla; null: razılaşma ilə
  launch?: string; // açılış qiyməti: verilibsə, rəsmi qiymətin üstündən xətt çəkilir
  popular?: boolean;
  features: { text: string; soon?: boolean }[]; // soon: saytda hələ yoxdur
};

export const PLANS: { role: string; plans: Plan[] }[] = [
  {
    role: "Tələbə",
    plans: [
      { name: "Pulsuz", price: "0", features: [
        { text: "Gündə 50 söz" }, { text: "Bütün hazır dəstələr" },
        { text: "Söz axtarışı, flaş kartlar, cüt tap" }, { text: "Reytinq və canlı oyun" },
      ] },
      { name: "Plus", price: "4.99", launch: "3.99", popular: true, features: [
        { text: "Pulsuz plandakı hər şey" }, { text: "Limitsiz söz məşqi" },
        { text: "Öyrən, Təkrar, Dinlə və seç" },
        { text: "Seriya təqvimi və statistika" }, { text: "Səhv sözlər üzrə məşq" },
      ] },
      { name: "Premium", price: "7.99", features: [
        { text: "Plus-dakı hər şey" }, { text: "Öz söz dəstəni yarat", soon: true },
        { text: "Telefona quraşdırma, oflayn", soon: true }, { text: "Aylıq irəliləyiş hesabatı", soon: true },
      ] },
    ],
  },
  {
    role: "Müəllim",
    plans: [
      { name: "Müəllim 5", price: "0", features: [
        { text: "5 tələbəyə qədər" }, { text: "Tələbələr qrupunuza ödənişsiz qoşulur" },
        { text: "Testlərinizi ödənişsiz həll edirlər" }, { text: "Canlı sinif oyunu" },
      ] },
      { name: "Müəllim Limitsiz", price: "14.99", launch: "9.99", popular: true, features: [
        { text: "Limitsiz tələbə və qrup" }, { text: "Tələbələr qrupunuza ödənişsiz qoşulur" },
        { text: "Testlərinizi ödənişsiz həll edirlər" }, { text: "Öz dəstələri və Excel yükləmə" },
        { text: "Hər tələbənin hesabatı" },
      ] },
      { name: "Enterprise", price: null, features: [
        { text: "Kurs mərkəzləri üçün" }, { text: "Bir neçə müəllim hesabı", soon: true },
        { text: "Filiallar üzrə hesabat", soon: true }, { text: "Şərtlər danışıqla müəyyən edilir" },
      ] },
    ],
  },
];

// İllik ödənişdə 2 ay hədiyyə: 10 aylıq məbləğ
export const yearly = (monthly: string) => (monthly === "0" ? "0" : (Number(monthly) * 10).toFixed(2));
