// Planların siyahısı. Qiymət və ya tərkib dəyişəndə yalnız bu faylı redaktə edin
export type Plan = {
  name: string;
  price: string; // manatla
  popular?: boolean;
  features: { text: string; soon?: boolean }[]; // soon: saytda hələ yoxdur
};

export const PLANS: { role: string; plans: Plan[] }[] = [
  {
    role: "Tələbə",
    plans: [
      { name: "Pulsuz", price: "0", features: [
        { text: "Gündə 50 söz" }, { text: "Bütün hazır dəstələr" },
        { text: "Söz axtarışı və günün sözü" }, { text: "Reytinq və canlı oyun" },
      ] },
      { name: "Plus", price: "4.99", popular: true, features: [
        { text: "Limitsiz söz məşqi" }, { text: "Təkrar sistemi (aralıqlı)" },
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
      { name: "Pulsuz", price: "0", features: [
        { text: "1 qrup, 10 tələbə" }, { text: "Hazır dəstələr" },
        { text: "Canlı sinif oyunu" }, { text: "Ümumi nəticələr" },
      ] },
      { name: "Müəllim Pro", price: "14.99", popular: true, features: [
        { text: "5 qrup, 100 tələbə" }, { text: "Öz dəstələri və Excel yükləmə" },
        { text: "Testlər və avtomatik yoxlama" }, { text: "Hər tələbənin hesabatı" },
      ] },
      { name: "Kurs mərkəzi", price: "49", features: [
        { text: "Limitsiz qrup və tələbə" }, { text: "Bir neçə müəllim hesabı", soon: true },
        { text: "Filiallar üzrə hesabat", soon: true }, { text: "Tələbələrə Plus daxildir", soon: true },
      ] },
    ],
  },
];
