import {
  DashboardData,
  LOCATION_LABELS,
  Location,
  Member,
} from "@/lib/labels";

const FONT_STACK = '"Geist", "Inter", system-ui, -apple-system, "Segoe UI", Arial, sans-serif';

const PAGE_W = 1600;
const MAX_PAGE_H = 1131; // Exact A4 Landscape (sqrt(2):1) single-page bound
const OUTER_PAD = 32;
const HEADER_H = 66;
const GAP_1 = 12;
const SUMMARY_H = 64;
const GAP_2 = 14;
const TABLE_HEAD_H = 32;
const FOOTER_H = 26;
const COL_GAP = 16;

const LOCATION_PILL_COLORS: Record<
  Location,
  { fill: string; border: string; text: string }
> = {
  BARAT: { fill: "#dcfce7", border: "#86efac", text: "#14532d" },
  UTARA: { fill: "#ffedd5", border: "#fdba74", text: "#7c2d12" },
  BOTH: { fill: "#f5f5f5", border: "#d4d4d4", text: "#262626" },
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (maxWidth <= 0) return "";
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (
    trimmed.length > 1 &&
    ctx.measureText(`${trimmed}…`).width > maxWidth
  ) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

function formatShortDayMonth(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
  }).format(new Date(y, m - 1, d));
}

function drawSummaryCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  value: string,
  sub: string,
) {
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = "#fafafa";
  ctx.fill();
  ctx.strokeStyle = "#e5e5e5";
  ctx.lineWidth = 1;
  ctx.stroke();

  const padX = 14;
  ctx.textBaseline = "top";
  ctx.fillStyle = "#737373";
  ctx.font = `700 10px ${FONT_STACK}`;
  ctx.fillText(fitText(ctx, label, w - padX * 2), x + padX, y + 9);

  ctx.fillStyle = "#0a0a0a";
  ctx.font = `700 15px ${FONT_STACK}`;
  ctx.fillText(fitText(ctx, value, w - padX * 2), x + padX, y + 24);

  ctx.fillStyle = "#525252";
  ctx.font = `500 10.5px ${FONT_STACK}`;
  ctx.fillText(fitText(ctx, sub, w - padX * 2), x + padX, y + 45);
}

function drawMemberSubTable(
  ctx: CanvasRenderingContext2D,
  rows: Member[],
  startIndex: number,
  maxRows: number,
  x: number,
  y: number,
  w: number,
  rowH: number,
  compact: boolean,
) {
  const tableH = TABLE_HEAD_H + maxRows * rowH;

  // Sub-table container background & clipping border
  roundRect(ctx, x, y, w, tableH, 10);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  const wNo = 36;
  const wLoc = compact ? 88 : 108;
  const wTotal = compact ? 76 : 98;
  const remW = w - wNo - wLoc - wTotal;
  const wName = Math.round(remW * 0.46);
  const wDates = remW - wName;

  const xNo = x;
  const xName = xNo + wNo;
  const xLoc = xName + wName;
  const xDates = xLoc + wLoc;
  const xTotal = xDates + wDates;

  // Header bar (top rounded corners)
  ctx.save();
  roundRect(ctx, x, y, w, tableH, 10);
  ctx.clip();

  ctx.fillStyle = "#0a0a0a";
  ctx.fillRect(x, y, w, TABLE_HEAD_H);

  ctx.fillStyle = "#ffffff";
  ctx.font = `700 ${compact ? 10 : 11}px ${FONT_STACK}`;
  ctx.textBaseline = "middle";
  const headMid = y + TABLE_HEAD_H / 2;

  ctx.textAlign = "center";
  ctx.fillText("NO", xNo + wNo / 2, headMid);

  ctx.textAlign = "left";
  ctx.fillText("NAMA ANGGOTA", xName + 10, headMid);
  ctx.fillText("LOKASI FEAST", xLoc + 8, headMid);
  ctx.fillText("TANGGAL SERVING", xDates + 8, headMid);

  ctx.textAlign = "center";
  ctx.fillText("TOTAL SERVING", xTotal + wTotal / 2, headMid);

  const fontSize = rowH < 25 ? 10 : compact ? 11 : 12;
  const pillH = Math.min(20, Math.max(15, rowH - 8));

  for (let i = 0; i < maxRows; i += 1) {
    const rowY = y + TABLE_HEAD_H + i * rowH;
    const rowMid = rowY + rowH / 2;
    const member = rows[i];

    // Zebra striping
    ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#fafafa";
    ctx.fillRect(x, rowY, w, rowH);

    // Row bottom divider
    if (i < maxRows - 1) {
      ctx.strokeStyle = "#efefef";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, rowY + rowH);
      ctx.lineTo(x + w, rowY + rowH);
      ctx.stroke();
    }

    if (!member) continue;

    const num = startIndex + i + 1;
    const monthCount = member.monthCount ?? 0;
    const datesServed = member.monthDates ?? [];

    // 1. Row number
    ctx.fillStyle = "#737373";
    ctx.font = `500 ${fontSize - 1}px ${FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(num), xNo + wNo / 2, rowMid);

    // 2. Member name
    ctx.textAlign = "left";
    ctx.fillStyle = "#0a0a0a";
    ctx.font = `700 ${fontSize}px ${FONT_STACK}`;
    const displayName =
      member.fullName && member.fullName !== member.nickname && !compact
        ? `${member.nickname} (${member.fullName})`
        : member.nickname;
    const nickOnlyWidth = ctx.measureText(member.nickname).width;
    if (
      member.fullName &&
      member.fullName !== member.nickname &&
      !compact &&
      nickOnlyWidth + 36 < wName - 16
    ) {
      ctx.fillText(member.nickname, xName + 10, rowMid);
      ctx.fillStyle = "#737373";
      ctx.font = `500 ${fontSize - 1.5}px ${FONT_STACK}`;
      const subMax = wName - 18 - nickOnlyWidth - 6;
      if (subMax > 24) {
        ctx.fillText(
          fitText(ctx, `(${member.fullName})`, subMax),
          xName + 10 + nickOnlyWidth + 5,
          rowMid,
        );
      }
    } else {
      ctx.fillText(
        fitText(ctx, displayName, wName - 16),
        xName + 10,
        rowMid,
      );
    }

    // 3. Feast location pill (Barat = hijau muda, Utara = orange muda, Keduanya = netral)
    const locColors = LOCATION_PILL_COLORS[member.location];
    const locLabel = LOCATION_LABELS[member.location];
    ctx.font = `700 ${fontSize - 1.5}px ${FONT_STACK}`;
    const locPadX = 8;
    const locPillW = Math.min(
      wLoc - 14,
      Math.max(54, Math.ceil(ctx.measureText(locLabel).width) + locPadX * 2),
    );
    const locPillX = xLoc + 8;
    const locPillY = rowMid - pillH / 2;

    roundRect(ctx, locPillX, locPillY, locPillW, pillH, pillH / 2);
    ctx.fillStyle = locColors.fill;
    ctx.fill();
    ctx.strokeStyle = locColors.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = locColors.text;
    ctx.textAlign = "center";
    ctx.fillText(locLabel, locPillX + locPillW / 2, rowMid + 0.5);

    // 4. Dates served in this month
    ctx.textAlign = "left";
    if (datesServed.length > 0) {
      const datesLabel = datesServed.map(formatShortDayMonth).join(", ");
      ctx.fillStyle = "#262626";
      ctx.font = `600 ${fontSize - 0.5}px ${FONT_STACK}`;
      ctx.fillText(
        fitText(ctx, datesLabel, wDates - 14),
        xDates + 8,
        rowMid,
      );
    } else {
      ctx.fillStyle = "#a3a3a3";
      ctx.font = `500 ${fontSize}px ${FONT_STACK}`;
      ctx.fillText("—", xDates + 8, rowMid);
    }

    // 5. Total serving in this month
    const countPillW = compact ? 44 : 52;
    const countPillX = xTotal + (wTotal - countPillW) / 2;
    const countPillY = rowMid - pillH / 2;

    roundRect(ctx, countPillX, countPillY, countPillW, pillH, pillH / 2);
    if (monthCount > 0) {
      ctx.fillStyle = "#0a0a0a";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${fontSize - 0.5}px ${FONT_STACK}`;
    } else {
      ctx.fillStyle = "#f5f5f5";
      ctx.fill();
      ctx.strokeStyle = "#e5e5e5";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#737373";
      ctx.font = `600 ${fontSize - 1}px ${FONT_STACK}`;
    }
    ctx.textAlign = "center";
    ctx.fillText(`${monthCount}x`, xTotal + wTotal / 2, rowMid + 0.5);
  }

  ctx.restore();

  // Outer border
  roundRect(ctx, x, y, w, tableH, 10);
  ctx.strokeStyle = "#d4d4d4";
  ctx.lineWidth = 1;
  ctx.stroke();
}

/**
 * Generates a strictly single-page Monthly Serving Report PNG image
 * containing month, year, Feast & print dates, member names, Feast locations,
 * and total serving count for that month, then triggers download.
 */
export async function downloadDashboardSummary(
  data: DashboardData,
): Promise<void> {
  const { year, month } = data;
  const members = [...data.members].sort((a, b) =>
    a.nickname.localeCompare(b.nickname, "id-ID"),
  );

  const monthName = new Intl.DateTimeFormat("id-ID", {
    month: "long",
  }).format(new Date(year, month - 1, 1));

  const printedDateLabel = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  // Collect unique Feast dates in this month (from API feastDates + member monthDates fallback)
  const feastSet = new Set<string>(data.feastDates ?? []);
  for (const m of members) {
    for (const d of m.monthDates ?? []) {
      feastSet.add(d);
    }
  }
  const feastDates = Array.from(feastSet).sort();

  const innerW = PAGE_W - OUTER_PAD * 2;
  const overheadH =
    OUTER_PAD * 2 + HEADER_H + GAP_1 + SUMMARY_H + GAP_2 + FOOTER_H;
  const maxTableH = MAX_PAGE_H - overheadH;
  const maxBodyH = maxTableH - TABLE_HEAD_H;

  // Choose column count so ALL members fit cleanly on 1 single page
  const totalMembers = members.length;
  const cols =
    totalMembers <= 20
      ? 1
      : totalMembers <= 60
        ? 2
        : totalMembers <= 102
          ? 3
          : 4;
  const rowsPerCol = Math.max(1, Math.ceil(totalMembers / cols));
  const rowH = Math.min(
    36,
    Math.max(18, Math.floor(maxBodyH / rowsPerCol)),
  );
  const tableH = TABLE_HEAD_H + rowsPerCol * rowH;
  const canvasH = Math.min(MAX_PAGE_H, overheadH + tableH);

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_W * scale;
  canvas.height = canvasH * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser tidak mendukung pembuatan gambar.");
  }
  ctx.scale(scale, scale);

  // Page background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, PAGE_W, canvasH);

  // 1. Header
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#525252";
  ctx.font = `700 11px ${FONT_STACK}`;
  ctx.fillText(
    "BROADCAST TEAM APP  •  FEAST JAKARTA  •  MONTHLY SERVING REPORT",
    OUTER_PAD,
    OUTER_PAD,
  );

  ctx.fillStyle = "#0a0a0a";
  ctx.font = `700 26px ${FONT_STACK}`;
  ctx.fillText(
    `Monthly Report Pelayanan — ${monthName} ${year}`,
    OUTER_PAD,
    OUTER_PAD + 17,
  );

  ctx.textAlign = "right";
  ctx.fillStyle = "#0a0a0a";
  ctx.font = `700 12px ${FONT_STACK}`;
  ctx.fillText(
    `Bulan: ${monthName}   •   Tahun: ${year}`,
    PAGE_W - OUTER_PAD,
    OUTER_PAD + 12,
  );

  ctx.fillStyle = "#525252";
  ctx.font = `500 11.5px ${FONT_STACK}`;
  ctx.fillText(
    `Tanggal Unduh: ${printedDateLabel}`,
    PAGE_W - OUTER_PAD,
    OUTER_PAD + 31,
  );
  ctx.textAlign = "left";

  // Header divider
  ctx.strokeStyle = "#0a0a0a";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(OUTER_PAD, OUTER_PAD + HEADER_H - 8);
  ctx.lineTo(PAGE_W - OUTER_PAD, OUTER_PAD + HEADER_H - 8);
  ctx.stroke();

  // 2. Summary & Feast Dates strip
  const summaryY = OUTER_PAD + HEADER_H + GAP_1;
  const cardGap = 14;
  const wPeriod = 260;
  const wParticip = 330;
  const wTotalServ = 310;
  const wFeastDates =
    innerW - wPeriod - wParticip - wTotalServ - cardGap * 3;

  const servingMembersCount = members.filter(
    (m) => (m.monthCount ?? 0) > 0,
  ).length;
  const notServingCount = totalMembers - servingMembersCount;
  const totalServingCount = members.reduce(
    (sum, m) => sum + (m.monthCount ?? 0),
    0,
  );

  const feastDatesText =
    feastDates.length > 0
      ? `${feastDates.map(formatShortDayMonth).join(", ")} ${year}`
      : "Belum ada tanggal Feast terjadwal";
  const feastSubText =
    feastDates.length > 0
      ? `${feastDates.length} tanggal Feast di bulan ${monthName} ${year}`
      : `0 tanggal Feast di bulan ${monthName} ${year}`;

  let curCardX = OUTER_PAD;
  drawSummaryCard(
    ctx,
    curCardX,
    summaryY,
    wPeriod,
    SUMMARY_H,
    "BULAN & TAHUN",
    `${monthName} ${year}`,
    "Periode Laporan Bulanan",
  );
  curCardX += wPeriod + cardGap;

  drawSummaryCard(
    ctx,
    curCardX,
    summaryY,
    wFeastDates,
    SUMMARY_H,
    "TANGGAL FEAST BULAN INI",
    feastDatesText,
    feastSubText,
  );
  curCardX += wFeastDates + cardGap;

  drawSummaryCard(
    ctx,
    curCardX,
    summaryY,
    wParticip,
    SUMMARY_H,
    "PARTISIPASI ANGGOTA",
    `${servingMembersCount} / ${totalMembers} Anggota Melayani`,
    `${notServingCount} anggota belum melayani bulan ini`,
  );
  curCardX += wParticip + cardGap;

  drawSummaryCard(
    ctx,
    curCardX,
    summaryY,
    wTotalServ,
    SUMMARY_H,
    "TOTAL SERVING BULAN INI",
    `${totalServingCount} Kali Serving`,
    `Akumulasi pelayanan bulan ${monthName}`,
  );

  // 3. Multi-column 1-Page Member Table
  const tableY = summaryY + SUMMARY_H + GAP_2;
  const colW = Math.floor((innerW - COL_GAP * (cols - 1)) / cols);

  if (totalMembers === 0) {
    roundRect(ctx, OUTER_PAD, tableY, innerW, tableH, 10);
    ctx.fillStyle = "#fafafa";
    ctx.fill();
    ctx.strokeStyle = "#d4d4d4";
    ctx.stroke();
    ctx.fillStyle = "#737373";
    ctx.font = `500 13px ${FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      "Belum ada anggota aktif yang terdaftar.",
      PAGE_W / 2,
      tableY + tableH / 2,
    );
  } else {
    for (let c = 0; c < cols; c += 1) {
      const startIdx = c * rowsPerCol;
      const slice = members.slice(startIdx, startIdx + rowsPerCol);
      const colX = OUTER_PAD + c * (colW + COL_GAP);
      drawMemberSubTable(
        ctx,
        slice,
        startIdx,
        rowsPerCol,
        colX,
        tableY,
        colW,
        rowH,
        cols >= 3,
      );
    }
  }

  // 4. Footer
  const footerY = canvasH - OUTER_PAD + 2;
  ctx.textBaseline = "bottom";
  ctx.textAlign = "left";
  ctx.fillStyle = "#737373";
  ctx.font = `500 11px ${FONT_STACK}`;
  ctx.fillText(
    `Broadcast Ministry Apps  •  Monthly Report ${monthName} ${year} (${totalMembers} Anggota Aktif)`,
    OUTER_PAD,
    footerY,
  );

  ctx.textAlign = "right";
  ctx.fillText("Halaman 1 / 1", PAGE_W - OUTER_PAD, footerY);

  // Export PNG
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) {
    throw new Error("Gagal mengekspor gambar Monthly Report.");
  }

  const monthSlug = `${year}-${String(month).padStart(2, "0")}`;
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `monthly-report-${monthSlug}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}
