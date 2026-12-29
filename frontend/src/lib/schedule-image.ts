import {
  Assignee,
  formatLongDate,
  normalizeSlotAssignees,
  ROLE_LABELS,
  ROLES_BY_SITE,
  ServiceDay,
  SITE_LABELS,
  Site,
} from "@/lib/labels";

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

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

const SITE_IMAGE_COLORS: Record<
  Site,
  {
    fill: string;
    border: string;
    divider: string;
    heading: string;
    roleLabel: string;
  }
> = {
  BARAT: {
    fill: "#dcfce7",
    border: "#86efac",
    divider: "#bbf7d0",
    heading: "#14532d",
    roleLabel: "#166534",
  },
  UTARA: {
    fill: "#ffedd5",
    border: "#fdba74",
    divider: "#fed7aa",
    heading: "#7c2d12",
    roleLabel: "#9a3412",
  },
};

function drawSiteBox(
  ctx: CanvasRenderingContext2D,
  day: ServiceDay,
  site: Site,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const palette = SITE_IMAGE_COLORS[site];

  roundRectPath(ctx, x, y, width, height, 10);
  ctx.fillStyle = palette.fill;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1;
  ctx.stroke();

  const padX = 14;
  const siteTitle = SITE_LABELS[site].toUpperCase();
  ctx.fillStyle = palette.heading;
  ctx.font = `700 12px ${FONT_STACK}`;
  ctx.textBaseline = "middle";
  ctx.fillText(siteTitle, x + padX, y + 20);

  if (day.lit?.[site]) {
    const titleW = ctx.measureText(siteTitle).width;
    const badgeX = x + padX + titleW + 8;
    const badgeW = 30;
    const badgeH = 16;
    roundRectPath(ctx, badgeX, y + 20 - badgeH / 2, badgeW, badgeH, badgeH / 2);
    ctx.fillStyle = "#0a0a0a";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 9.5px ${FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.fillText("LIT", badgeX + badgeW / 2, y + 20.5);
    ctx.textAlign = "left";
  }

  ctx.strokeStyle = palette.divider;
  ctx.beginPath();
  ctx.moveTo(x + padX, y + 34);
  ctx.lineTo(x + width - padX, y + 34);
  ctx.stroke();

  const roles = ROLES_BY_SITE[site];
  const rowHeight = 25;
  const labelWidth = 88;
  const valueStartX = x + padX + labelWidth + 8;
  const maxValueWidth = width - padX * 2 - labelWidth - 8;

  roles.forEach((role, index) => {
    const rowY = y + 50 + index * rowHeight;
    const assignees = normalizeSlotAssignees(day.slots[site][role]).filter(
      (item): item is NonNullable<Assignee> => item !== null,
    );

    ctx.fillStyle = palette.roleLabel;
    ctx.font = `500 12px ${FONT_STACK}`;
    ctx.fillText(ROLE_LABELS[role], x + padX, rowY);

    if (assignees.length > 0) {
      const namesLabel = assignees.map((item) => item.nickname).join(", ");
      ctx.fillStyle = "#0a0a0a";
      ctx.font = `700 12px ${FONT_STACK}`;
      ctx.fillText(
        fitText(ctx, namesLabel, maxValueWidth),
        valueStartX,
        rowY,
      );
    } else {
      ctx.fillStyle = "#a3a3a3";
      ctx.font = `500 12px ${FONT_STACK}`;
      ctx.fillText("—", valueStartX, rowY);
    }
  });
}

function drawDayCard(
  ctx: CanvasRenderingContext2D,
  day: ServiceDay,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  roundRectPath(ctx, x, y, width, height, 14);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#d4d4d4";
  ctx.lineWidth = 1.25;
  ctx.stroke();

  const pad = 16;
  const hasLit = Boolean(day.lit?.BARAT || day.lit?.UTARA);
  const litReserve = hasLit ? 48 : 0;

  ctx.fillStyle = "#0a0a0a";
  ctx.font = `700 16px ${FONT_STACK}`;
  ctx.textBaseline = "middle";
  const dateText = fitText(
    ctx,
    formatLongDate(day.date),
    width - pad * 2 - litReserve,
  );
  ctx.fillText(dateText, x + pad, y + 24);

  if (hasLit) {
    const dateW = ctx.measureText(dateText).width;
    const badgeX = x + pad + dateW + 10;
    const badgeW = 36;
    const badgeH = 20;
    roundRectPath(ctx, badgeX, y + 24 - badgeH / 2, badgeW, badgeH, badgeH / 2);
    ctx.fillStyle = "#0a0a0a";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 11px ${FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.fillText("LIT", badgeX + badgeW / 2, y + 24.5);
    ctx.textAlign = "left";
  }

  ctx.strokeStyle = "#e5e5e5";
  ctx.beginPath();
  ctx.moveTo(x + pad, y + 44);
  ctx.lineTo(x + width - pad, y + 44);
  ctx.stroke();

  const siteGap = 14;
  const siteWidth = (width - pad * 2 - siteGap) / 2;
  const siteHeight = height - 44 - pad - 12;
  const siteY = y + 56;

  drawSiteBox(ctx, day, "BARAT", x + pad, siteY, siteWidth, siteHeight);
  drawSiteBox(
    ctx,
    day,
    "UTARA",
    x + pad + siteWidth + siteGap,
    siteY,
    siteWidth,
    siteHeight,
  );
}

/**
 * Renders the provided serving schedule (across Barat and Utara) to a PNG
 * image and triggers a browser download.
 */
export async function downloadScheduleImage(
  days: ServiceDay[],
  filename = "serving-schedule.png",
  scopeLabel?: string,
): Promise<void> {
  if (days.length === 0) {
    throw new Error("Belum ada tanggal jadwal untuk diunduh.");
  }

  const orderedDays = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const columns = orderedDays.length > 6 ? 2 : 1;
  const outerPad = 36;
  const cardGap = 18;
  const headerHeight = 76;
  const footerHeight = 28;
  const cardHeight = 236;
  const canvasWidth = columns === 2 ? 1360 : 880;
  const cardWidth =
    (canvasWidth - outerPad * 2 - cardGap * (columns - 1)) / columns;
  const rows = Math.ceil(orderedDays.length / columns);
  const canvasHeight =
    outerPad * 2 +
    headerHeight +
    rows * cardHeight +
    Math.max(0, rows - 1) * cardGap +
    footerHeight;

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = canvasWidth * scale;
  canvas.height = canvasHeight * scale;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser tidak mendukung pembuatan gambar.");
  }

  ctx.scale(scale, scale);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Header
  ctx.fillStyle = "#525252";
  ctx.font = `600 11px ${FONT_STACK}`;
  ctx.textBaseline = "top";
  ctx.fillText("BROADCAST TEAM APP  •  SERVING SCHEDULE", outerPad, outerPad);

  ctx.fillStyle = "#0a0a0a";
  ctx.font = `700 26px ${FONT_STACK}`;
  ctx.fillText("Jadwal Pelayanan Barat & Utara", outerPad, outerPad + 18);

  const metaText = scopeLabel
    ? `${orderedDays.length} tanggal  •  ${scopeLabel}  •  Semua Lokasi`
    : `${orderedDays.length} tanggal  •  Semua Lokasi`;
  ctx.fillStyle = "#525252";
  ctx.font = `500 12px ${FONT_STACK}`;
  ctx.textAlign = "right";
  ctx.fillText(metaText, canvasWidth - outerPad, outerPad + 28);
  ctx.textAlign = "left";

  ctx.strokeStyle = "#0a0a0a";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(outerPad, outerPad + 58);
  ctx.lineTo(canvasWidth - outerPad, outerPad + 58);
  ctx.stroke();

  const gridTop = outerPad + headerHeight;
  orderedDays.forEach((day, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const x = outerPad + col * (cardWidth + cardGap);
    const y = gridTop + row * (cardHeight + cardGap);
    drawDayCard(ctx, day, x, y, cardWidth, cardHeight);
  });

  // Footer
  const firstDate = orderedDays[0].date;
  const lastDate = orderedDays[orderedDays.length - 1].date;
  const rangeText =
    firstDate === lastDate ? firstDate : `${firstDate} s/d ${lastDate}`;
  ctx.fillStyle = "#737373";
  ctx.font = `500 11px ${FONT_STACK}`;
  ctx.textBaseline = "bottom";
  ctx.fillText(
    `Rentang jadwal: ${rangeText}`,
    outerPad,
    canvasHeight - outerPad + 12,
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) {
    throw new Error("Gagal mengekspor gambar jadwal.");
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
