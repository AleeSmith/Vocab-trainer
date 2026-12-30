// Seçilmiş sözlərin neçə faizi tamamlanıb (ana səhifədəki kimi aşağı yuvarlaqlaşdırılır)
export type Done = { enaz: number[]; azen: number[] };

export function completion(done: Done, ids: Set<number>) {
  const count = (list: number[]) => new Set(list.filter((id) => ids.has(id))).size;
  const enaz = count(done.enaz);
  const azen = count(done.azen);
  const percent = (n: number, total: number) => (total ? Math.floor((n / total) * 100) : 0);
  return { enaz: percent(enaz, ids.size), azen: percent(azen, ids.size), total: percent(enaz + azen, ids.size * 2) };
}
