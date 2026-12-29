// Test nəticələri üçün köməkçi
export const toPercent = (score: number, total: number) => (total ? Math.round((score / total) * 100) : 0);
