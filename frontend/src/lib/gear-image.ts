import { GearItem } from "@/lib/labels";

const FONT_STACK = '"Geist", "Inter", system-ui, -apple-system, "Segoe UI", Arial, sans-serif';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const normalized = text.trim().replace(/\s+/g, " ");
  if (!normalized) return [];

  const words = normalized.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      continue;
    }

    if (current) {
      lines.push(current);
      if (lines.length === maxLines) {
        return clampLastLine(ctx, lines, maxWidth, true);
      }
      current = word;
    } else {
      lines.push(fitSingleWord(ctx, word, maxWidth));
      if (lines.length === maxLines) {
        return lines;
      }
      current = "";
    }
  }

  if (current) {
    lines.push(current);
  }

  return lines.slice(0, maxLines);
}

function fitSingleWord(
  ctx: CanvasRenderingContext2D,
  word: string,
  maxWidth: number,
): string {
  if (ctx.measureText(word).width <= maxWidth) return word;
  let trimmed = word;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

function clampLastLine(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  maxWidth: number,
  truncated: boolean,
): string[] {
  if (!truncated || lines.length === 0) return lines;
  const lastIndex = lines.length - 1;
  let last = lines[lastIndex];
  while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
    last = last.slice(0, -1);
  }
  lines[lastIndex] = `${last}…`;
  return lines;
}

async function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = width / Math.max(1, height);

  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, x, y, width, height);
}

type MeasuredCard = {
  item: GearItem;
  image: HTMLImageElement | null;
  nameLines: string[];
  descLines: string[];
  height: number;
};

/**
 * Renders the provided gear catalog (name, image, description) into a single
 * 1-page PNG image and triggers a browser download.
 */
export async function downloadGearImage(
  items: GearItem[],
  filename = "katalog-gear.png",
): Promise<void> {
  if (items.length === 0) {
    throw new Error("Belum ada gear untuk diunduh.");
  }

  const ordered = [...items].sort((a, b) => a.name.localeCompare(b.name));
  const columns =
    ordered.length <= 2 ? ordered.length : ordered.length > 12 ? 4 : 3;

  const outerPad = 36;
  const cardGap = 16;
  const headerHeight = 76;
  const footerHeight = 28;
  const canvasWidth = columns === 4 ? 1440 : columns === 3 ? 1160 : 880;
  const cardWidth =
    (canvasWidth - outerPad * 2 - cardGap * (columns - 1)) / columns;

  const imageHeight = columns === 4 ? 150 : 176;
  const textPadX = 14;
  const textPadY = 14;
  const textMaxWidth = cardWidth - textPadX * 2;
  const nameLineHeight = 19;
  const descLineHeight = 16;

  const scale = 2;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser tidak mendukung pembuatan gambar.");
  }

  const loadedImages = await Promise.all(
    ordered.map((item) => (item.imagePath ? loadImage(item.imagePath) : null)),
  );

  const measuredCards: MeasuredCard[] = ordered.map((item, idx) => {
    ctx.font = `700 14px ${FONT_STACK}`;
    const nameLines = wrapText(ctx, item.name, textMaxWidth, 2);

    ctx.font = `400 12px ${FONT_STACK}`;
    const descLines = item.description.trim()
      ? wrapText(ctx, item.description, textMaxWidth, 4)
      : ["—"];

    const contentHeight =
      textPadY +
      nameLines.length * nameLineHeight +
      6 +
      descLines.length * descLineHeight +
      textPadY;

    return {
      item,
      image: loadedImages[idx],
      nameLines,
      descLines,
      height: imageHeight + contentHeight,
    };
  });

  const rows: MeasuredCard[][] = [];
  for (let i = 0; i < measuredCards.length; i += columns) {
    rows.push(measuredCards.slice(i, i + columns));
  }

  const rowHeights = rows.map((row) =>
    Math.max(...row.map((card) => card.height)),
  );

  const totalGridHeight =
    rowHeights.reduce((sum, h) => sum + h, 0) +
    Math.max(0, rows.length - 1) * cardGap;

  const canvasHeight =
    outerPad * 2 + headerHeight + totalGridHeight + footerHeight;

  canvas.width = canvasWidth * scale;
  canvas.height = canvasHeight * scale;

  ctx.scale(scale, scale);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Header
  ctx.fillStyle = "#525252";
  ctx.font = `600 11px ${FONT_STACK}`;
  ctx.textBaseline = "top";
  ctx.fillText("BROADCAST TEAM APP  •  INVENTARIS PERALATAN", outerPad, outerPad);

  ctx.fillStyle = "#0a0a0a";
  ctx.font = `700 26px ${FONT_STACK}`;
  ctx.fillText("Katalog Gear", outerPad, outerPad + 18);

  ctx.fillStyle = "#525252";
  ctx.font = `500 12px ${FONT_STACK}`;
  ctx.textAlign = "right";
  ctx.fillText(
    `${ordered.length} item  •  1 Halaman`,
    canvasWidth - outerPad,
    outerPad + 28,
  );
  ctx.textAlign = "left";

  ctx.strokeStyle = "#0a0a0a";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(outerPad, outerPad + 58);
  ctx.lineTo(canvasWidth - outerPad, outerPad + 58);
  ctx.stroke();

  let currentY = outerPad + headerHeight;

  rows.forEach((row, rowIndex) => {
    const rowHeight = rowHeights[rowIndex];

    row.forEach((card, colIndex) => {
      const x = outerPad + colIndex * (cardWidth + cardGap);
      const y = currentY;

      // Card container
      roundRectPath(ctx, x, y, cardWidth, rowHeight, 12);
      ctx.fillStyle = "#ffffff";
      ctx.fill();

      // Top image area clipped to card top corners
      ctx.save();
      roundRectPath(ctx, x, y, cardWidth, rowHeight, 12);
      ctx.clip();

      ctx.fillStyle = "#f5f5f5";
      ctx.fillRect(x, y, cardWidth, imageHeight);

      if (card.image) {
        drawCoverImage(ctx, card.image, x, y, cardWidth, imageHeight);
      } else {
        ctx.fillStyle = "#737373";
        ctx.font = `600 11px ${FONT_STACK}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(
          "BELUM ADA FOTO",
          x + cardWidth / 2,
          y + imageHeight / 2,
        );
        ctx.textAlign = "left";
      }

      ctx.strokeStyle = "#e5e5e5";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y + imageHeight);
      ctx.lineTo(x + cardWidth, y + imageHeight);
      ctx.stroke();

      ctx.restore();

      // Card border
      roundRectPath(ctx, x, y, cardWidth, rowHeight, 12);
      ctx.strokeStyle = "#d4d4d4";
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Name & description
      let textY = y + imageHeight + textPadY;
      ctx.textBaseline = "top";
      ctx.fillStyle = "#0a0a0a";
      ctx.font = `700 14px ${FONT_STACK}`;
      for (const line of card.nameLines) {
        ctx.fillText(line, x + textPadX, textY);
        textY += nameLineHeight;
      }

      textY += 6;
      ctx.fillStyle = "#525252";
      ctx.font = `400 12px ${FONT_STACK}`;
      for (const line of card.descLines) {
        ctx.fillText(line, x + textPadX, textY);
        textY += descLineHeight;
      }
    });

    currentY += rowHeight + cardGap;
  });

  // Footer
  const todayLabel = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
  ctx.fillStyle = "#737373";
  ctx.font = `500 11px ${FONT_STACK}`;
  ctx.textBaseline = "bottom";
  ctx.fillText(
    `Diunduh pada ${todayLabel}`,
    outerPad,
    canvasHeight - outerPad + 12,
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) {
    throw new Error("Gagal mengekspor gambar katalog gear.");
  }

  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}
