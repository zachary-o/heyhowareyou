export type ScoreCardInput = {
  opener: string;
  score: number;
  verdict: string;
  feedback: string;
};

export type ShareScoreCardOutcome = "shared" | "downloaded";

/**
 * Builds a clean download filename for a rendered score card PNG.
 */
export function buildScoreCardFilename(score: number): string {
  const clamped = Math.max(0, Math.min(10, Math.round(score)));
  return `check-my-opener-${clamped}-of-10.png`;
}

/**
 * Word-wraps text into at most `maxLines` lines of roughly `maxCharsPerLine` characters,
 * appending an ellipsis when truncated. Pure helper suitable for deterministic unit tests.
 */
export function wrapTextLines(
  text: string,
  maxCharsPerLine: number,
  maxLines: number
): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized || maxLines <= 0 || maxCharsPerLine <= 0) return [];

  const words = normalized.split(" ");
  const lines: string[] = [];
  let current = "";
  let wordIndex = 0;

  while (wordIndex < words.length && lines.length < maxLines) {
    const rawWord = words[wordIndex]!;
    const word =
      rawWord.length > maxCharsPerLine
        ? `${rawWord.slice(0, Math.max(1, maxCharsPerLine - 1))}…`
        : rawWord;

    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
      wordIndex += 1;
    } else if (current.length === 0) {
      lines.push(word);
      wordIndex += 1;
    } else {
      lines.push(current);
      current = "";
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (wordIndex < words.length && lines.length > 0) {
    const lastIdx = lines.length - 1;
    const trimmedLast = lines[lastIdx]!.replace(/[.!?,;:…]+$/, "").trim();
    lines[lastIdx] =
      trimmedLast.length >= maxCharsPerLine
        ? `${trimmedLast.slice(0, Math.max(1, maxCharsPerLine - 1)).trim()}…`
        : `${trimmedLast}…`;
  }

  return lines;
}

function resolvePaletteForScore(score: number): {
  accent: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
  pillLabel: string;
} {
  if (score <= 3) {
    return {
      accent: "#D9381E",
      pillBg: "#FDECE8",
      pillBorder: "#F5C2B8",
      pillText: "#9E2210",
      pillLabel: "Weak Opener",
    };
  }
  if (score <= 6) {
    return {
      accent: "#D97706",
      pillBg: "#FEF4E4",
      pillBorder: "#F5D7A1",
      pillText: "#92400E",
      pillLabel: "Average Opener",
    };
  }
  return {
    accent: "#1E7A46",
    pillBg: "#E7F6EC",
    pillBorder: "#B5E2C5",
    pillText: "#14532D",
    pillLabel: "Strong Opener",
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

async function renderScoreCardBlob(input: ScoreCardInput): Promise<Blob> {
  const size = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is not available.");
  }

  const clampedScore = Math.max(0, Math.min(10, Math.round(input.score)));
  const palette = resolvePaletteForScore(clampedScore);

  // Canvas background
  ctx.fillStyle = "#FCF5EC";
  ctx.fillRect(0, 0, size, size);

  // Main surface card
  const cardX = 64;
  const cardY = 64;
  const cardW = size - 128;
  const cardH = size - 128;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.fillStyle = "#FFFDF9";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#E8D8C3";
  ctx.stroke();

  // Top brand row
  const innerX = cardX + 56;
  const innerW = cardW - 112;

  ctx.beginPath();
  ctx.arc(innerX + 12, cardY + 64, 12, 0, Math.PI * 2);
  ctx.fillStyle = "#E5481E";
  ctx.fill();

  ctx.fillStyle = "#2A1714";
  ctx.font = "700 30px Georgia, serif";
  ctx.textBaseline = "middle";
  ctx.fillText("Check My Opener", innerX + 36, cardY + 64);

  ctx.fillStyle = "#8C7468";
  ctx.font = "600 22px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("checkmyopener.com", innerX + innerW, cardY + 64);
  ctx.textAlign = "left";

  // Score hero row
  const scoreY = cardY + 170;
  ctx.fillStyle = palette.accent;
  ctx.font = "700 104px Georgia, serif";
  ctx.textBaseline = "alphabetic";
  const scoreStr = String(clampedScore);
  ctx.fillText(scoreStr, innerX, scoreY);
  const scoreWidth = ctx.measureText(scoreStr).width;

  ctx.fillStyle = "#5C463E";
  ctx.font = "600 34px system-ui, -apple-system, sans-serif";
  const verdictLabel = input.verdict
    ? `/ 10 · ${input.verdict}`
    : "/ 10";
  ctx.fillText(verdictLabel, innerX + scoreWidth + 18, scoreY - 10);

  // Pill badge on right
  ctx.font = "700 22px system-ui, -apple-system, sans-serif";
  const pillPadX = 24;
  const pillW = ctx.measureText(palette.pillLabel).width + pillPadX * 2;
  const pillH = 46;
  const pillX = innerX + innerW - pillW;
  const pillY = scoreY - 52;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 23);
  ctx.fillStyle = palette.pillBg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = palette.pillBorder;
  ctx.stroke();

  ctx.fillStyle = palette.pillText;
  ctx.textBaseline = "middle";
  ctx.fillText(palette.pillLabel, pillX + pillPadX, pillY + pillH / 2 + 1);

  // 10-segment score ruler
  const barY = scoreY + 34;
  const segGap = 10;
  const segW = (innerW - segGap * 9) / 10;
  const segH = 18;
  for (let i = 0; i < 10; i++) {
    const segX = innerX + i * (segW + segGap);
    drawRoundedRect(ctx, segX, barY, segW, segH, 6);
    ctx.fillStyle = i < clampedScore ? palette.accent : "#EFE3D3";
    ctx.fill();
  }

  // Opener quote bubble
  const openerLines = wrapTextLines(`"${input.opener}"`, 44, 4);
  const openerBoxY = barY + 54;
  const openerLineH = 42;
  const openerBoxH = 82 + Math.max(1, openerLines.length) * openerLineH;

  drawRoundedRect(ctx, innerX, openerBoxY, innerW, openerBoxH, 24);
  ctx.fillStyle = "#FAF1E4";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#E6D5BE";
  ctx.stroke();

  ctx.fillStyle = "#8C7468";
  ctx.font = "700 18px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "top";
  ctx.fillText("YOUR OPENER", innerX + 30, openerBoxY + 24);

  ctx.fillStyle = "#2A1714";
  ctx.font = "500 30px system-ui, -apple-system, sans-serif";
  openerLines.forEach((line, idx) => {
    ctx.fillText(line, innerX + 30, openerBoxY + 58 + idx * openerLineH);
  });

  // Feedback box
  const feedbackLines = wrapTextLines(input.feedback, 52, 5);
  const feedbackBoxY = openerBoxY + openerBoxH + 26;
  const feedbackLineH = 36;
  const feedbackBoxH = 78 + Math.max(1, feedbackLines.length) * feedbackLineH;

  drawRoundedRect(ctx, innerX, feedbackBoxY, innerW, feedbackBoxH, 24);
  ctx.fillStyle = "#FFFDF9";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#E8D8C3";
  ctx.stroke();

  ctx.fillStyle = "#8C7468";
  ctx.font = "700 18px system-ui, -apple-system, sans-serif";
  ctx.fillText("VERDICT & CRITIQUE", innerX + 30, feedbackBoxY + 24);

  ctx.fillStyle = "#5C463E";
  ctx.font = "400 25px system-ui, -apple-system, sans-serif";
  feedbackLines.forEach((line, idx) => {
    ctx.fillText(line, innerX + 30, feedbackBoxY + 56 + idx * feedbackLineH);
  });

  // Footer strip
  ctx.fillStyle = "#8C7468";
  ctx.font = "600 20px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "bottom";
  ctx.fillText(
    "Backed by proven high-reply openers & behavioral dating research",
    innerX,
    cardY + cardH - 36
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Failed to render score card image."));
    }, "image/png");
  });
}

/**
 * Shares the rendered PNG score card via native Web Share API on mobile,
 * or triggers an instant PNG download on desktop browsers.
 */
export async function shareOrDownloadScoreCard(
  input: ScoreCardInput
): Promise<ShareScoreCardOutcome> {
  const blob = await renderScoreCardBlob(input);
  const filename = buildScoreCardFilename(input.score);

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    typeof File !== "undefined"
  ) {
    const file = new File([blob], filename, { type: "image/png" });
    if (navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: `My opener scored ${input.score}/10 on Check My Opener`,
      });
      return "shared";
    }
  }

  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return "downloaded";
}
