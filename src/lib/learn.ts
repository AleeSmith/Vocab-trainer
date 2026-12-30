// «Öyrən» rejimi: hər söz əvvəl variantlı (1), sonra yazılı (2) sualdan keçir
export type Item = { id: number; stage: 1 | 2 };

export function answerItem(queue: Item[], correct: boolean): Item[] {
  const [head, ...rest] = queue;
  if (!head) return queue;
  // Səhv: söz tezliklə variantlı sualla qayıdır
  if (!correct) return [...rest.slice(0, 2), { id: head.id, stage: 1 }, ...rest.slice(2)];
  return head.stage === 1 ? [...rest, { id: head.id, stage: 2 }] : rest;
}
