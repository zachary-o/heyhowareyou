export const getScoreColor = (score: number): string => {
  if (score <= 3) return "var(--score-weak)";
  if (score <= 6) return "var(--score-average)";
  return "var(--score-strong)";
};
