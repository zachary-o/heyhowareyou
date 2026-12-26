export type ScoreTierInfo = {
  tier: "weak" | "average" | "strong";
  label: "Weak" | "Average" | "Strong";
  pillLabel: "Weak Opener" | "Average Opener" | "Strong Opener";
  color: string;
  softBg: string;
  softBorder: string;
  softText: string;
};

export const getScoreTier = (score: number): ScoreTierInfo => {
  if (score <= 3) {
    return {
      tier: "weak",
      label: "Weak",
      pillLabel: "Weak Opener",
      color: "var(--score-weak)",
      softBg: "var(--score-weak-soft)",
      softBorder: "var(--score-weak-border)",
      softText: "var(--score-weak-text)",
    };
  }

  if (score <= 6) {
    return {
      tier: "average",
      label: "Average",
      pillLabel: "Average Opener",
      color: "var(--score-average)",
      softBg: "var(--score-average-soft)",
      softBorder: "var(--score-average-border)",
      softText: "var(--score-average-text)",
    };
  }

  return {
    tier: "strong",
    label: "Strong",
    pillLabel: "Strong Opener",
    color: "var(--score-strong)",
    softBg: "var(--score-strong-soft)",
    softBorder: "var(--score-strong-border)",
    softText: "var(--score-strong-text)",
  };
};

export const getScoreColor = (score: number): string => {
  return getScoreTier(score).color;
};
