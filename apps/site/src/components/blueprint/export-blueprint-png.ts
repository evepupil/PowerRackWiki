import type { Locale, UnitSystem } from "@powerrack/catalog";
import { formatFeetInches, inchesToMm, roundTo } from "@powerrack/catalog/units";
import {
  elevationToSvgY,
  type ClearanceStatus,
  type SpaceBlueprintGeometry,
  type SpaceSimulationInput,
} from "@powerrack/rack-core/space";

export interface ExportBlueprintPngOptions {
  readonly geometry: SpaceBlueprintGeometry;
  readonly simulation: SpaceSimulationInput;
  readonly unitSystem: UnitSystem;
  readonly locale: Locale;
  readonly rackLabel?: string | undefined;
  readonly fileNamePrefix?: string | undefined;
}

const CARD_W = 1600;
const CARD_H = 1000;
const FONT_LOAD_TIMEOUT_MS = 1800;
const OBJECT_URL_REVOKE_DELAY_MS = 12000;
const FONT_STACK = 'Figtree, ui-sans-serif, system-ui, "Noto Sans SC", "Hiragino Sans", sans-serif';

interface CanvasPalette {
  readonly bg: string;
  readonly card: string;
  readonly fg: string;
  readonly mutedFg: string;
  readonly border: string;
  readonly secondary: string;
  readonly brand: string;
  readonly brandFg: string;
  readonly safeFg: string;
  readonly safeBg: string;
  readonly safeStroke: string;
  readonly warnFg: string;
  readonly warnBg: string;
  readonly warnStroke: string;
  readonly dangerFg: string;
  readonly dangerBg: string;
  readonly dangerStroke: string;
  readonly dimFg: string;
  readonly dimBg: string;
  readonly dimStroke: string;
  readonly grid: string;
}

interface ExportCopy {
  readonly title: string;
  readonly topViewTitle: string;
  readonly sideViewTitle: string;
  readonly checkPlate: string;
  readonly checkSleeve: string;
  readonly checkRackHeight: string;
  readonly checkPullup: string;
  readonly checkOhp: string;
  readonly statusSafe: string;
  readonly statusWarn: string;
  readonly statusDanger: string;
  readonly footerNote: string;
}

const EXPORT_COPY: Record<Locale, ExportCopy> = {
  en: {
    title: "2D Garage & Home Gym Engineering Blueprint",
    topViewTitle: "TOP-DOWN FLOOR PLAN",
    sideViewTitle: "SIDE ELEVATION (CEILING & OHP)",
    checkPlate: "Plate Loading",
    checkSleeve: "Sleeve Pinch Gap",
    checkRackHeight: "Rack Height Margin",
    checkPullup: "Pull-Up Headroom",
    checkOhp: "Standing OHP",
    statusSafe: "CLEAR",
    statusWarn: "TIGHT",
    statusDanger: "CONFLICT",
    footerNote:
      "Generated locally by PowerRackWiki Space Simulator — neutral engineering reference (powerrackwiki.com)",
  },
  de: {
    title: "2D Garagen- & Home-Gym-Bauplan",
    topViewTitle: "DRAUFSICHT (GRUNDRISS)",
    sideViewTitle: "SEITENANSICHT (DECKE & OHP)",
    checkPlate: "Scheiben-Abstand",
    checkSleeve: "Hülsenspalt",
    checkRackHeight: "Rack-Deckenspiel",
    checkPullup: "Klimmzug-Kopffreiheit",
    checkOhp: "Stehendes OHP",
    statusSafe: "FREI",
    statusWarn: "KNAPP",
    statusDanger: "KONFLIKT",
    footerNote: "Lokal erzeugt mit dem PowerRackWiki Raum-Simulator (powerrackwiki.com)",
  },
  fr: {
    title: "Plan 2D Garage & Home Gym",
    topViewTitle: "VUE DE DESSUS",
    sideViewTitle: "VUE DE PROFIL (PLAFOND & OHP)",
    checkPlate: "Chargement disques",
    checkSleeve: "Jeu manchon",
    checkRackHeight: "Marge hauteur rack",
    checkPullup: "Dégagement tractions",
    checkOhp: "OHP debout",
    statusSafe: "OK",
    statusWarn: "SERRÉ",
    statusDanger: "CONFLIT",
    footerNote: "Généré localement par le simulateur PowerRackWiki (powerrackwiki.com)",
  },
  es: {
    title: "Plano 2D de Garaje y Gimnasio en Casa",
    topViewTitle: "VISTA EN PLANTA",
    sideViewTitle: "ALZADO LATERAL (TECHO Y OHP)",
    checkPlate: "Carga de discos",
    checkSleeve: "Holgura manga",
    checkRackHeight: "Margen altura rack",
    checkPullup: "Altura dominadas",
    checkOhp: "OHP de pie",
    statusSafe: "LIBRE",
    statusWarn: "JUSTO",
    statusDanger: "CONFLICTO",
    footerNote: "Generado localmente por el Simulador PowerRackWiki (powerrackwiki.com)",
  },
  ja: {
    title: "2D ガレージ・ホームジム設計ブループリント",
    topViewTitle: "上面図（平面レイアウト）",
    sideViewTitle: "側面図（天井高・懸垂・OHP）",
    checkPlate: "プレート装填余白",
    checkSleeve: "スリーブ隙間",
    checkRackHeight: "ラック全高余裕",
    checkPullup: "懸垂頭上クリアランス",
    checkOhp: "スタンディング OHP",
    statusSafe: "安全",
    statusWarn: "注意",
    statusDanger: "干渉",
    footerNote: "PowerRackWiki 空間シミュレーターによりローカル生成 (powerrackwiki.com)",
  },
  zh: {
    title: "2D 车库与居家健身房工程蓝图体检卡",
    topViewTitle: "俯视图（装片净空与平面布局）",
    sideViewTitle: "侧视图（吊顶净高・引体・站姿 OHP）",
    checkPlate: "两侧装片净空",
    checkSleeve: "套筒夹手距",
    checkRackHeight: "架高装配余量",
    checkPullup: "引体头顶净空",
    checkOhp: "站姿 OHP 余量",
    statusSafe: "安全通过",
    statusWarn: "临界注意",
    statusDanger: "碰撞警报",
    footerNote: "由 PowerRackWiki 2D 空间模拟器在浏览器本地合成（无广告纯工程参考 · powerrackwiki.com）",
  },
};

function readToken(styles: CSSStyleDeclaration, name: string, fallback: string): string {
  const val = styles.getPropertyValue(name).trim();
  return val.length > 0 ? val : fallback;
}

function resolvePalette(): CanvasPalette {
  const styles = window.getComputedStyle(document.documentElement);
  return {
    bg: readToken(styles, "--background", "#F5F5F5"),
    card: readToken(styles, "--card", "#FFFFFF"),
    fg: readToken(styles, "--foreground", "#222222"),
    mutedFg: readToken(styles, "--muted-foreground", "#666666"),
    border: readToken(styles, "--border", "#E6E6E6"),
    secondary: readToken(styles, "--secondary", "#EBEBEB"),
    brand: readToken(styles, "--brand", "#B91C1C"),
    brandFg: readToken(styles, "--brand-foreground", "#FFFFFF"),
    safeFg: readToken(styles, "--status-l1-fg", "#166534"),
    safeBg: readToken(styles, "--status-l1-bg", "#DCFCE7"),
    safeStroke: readToken(styles, "--status-l1-stroke", "#16A34A"),
    warnFg: readToken(styles, "--status-l2-fg", "#92400E"),
    warnBg: readToken(styles, "--status-l2-bg", "#FEF3C7"),
    warnStroke: readToken(styles, "--status-l2-stroke", "#D97706"),
    dangerFg: readToken(styles, "--status-l4-fg", "#991B1B"),
    dangerBg: readToken(styles, "--status-l4-bg", "#FEE2E2"),
    dangerStroke: readToken(styles, "--status-l4-stroke", "#DC2626"),
    dimFg: readToken(styles, "--dimension-fg", "#1E40AF"),
    dimBg: readToken(styles, "--dimension-bg", "rgba(37,99,235,0.08)"),
    dimStroke: readToken(styles, "--dimension-stroke", "#2563EB"),
    grid: readToken(styles, "--blueprint-grid", "#EBEBEB"),
  };
}

function statusPalette(status: ClearanceStatus, p: CanvasPalette) {
  if (status === "safe") {
    return { fg: p.safeFg, bg: p.safeBg, stroke: p.safeStroke };
  }
  if (status === "warn") {
    return { fg: p.warnFg, bg: p.warnBg, stroke: p.warnStroke };
  }
  return { fg: p.dangerFg, bg: p.dangerBg, stroke: p.dangerStroke };
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const safeR = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, safeR);
    return;
  }
  ctx.moveTo(x + safeR, y);
  ctx.lineTo(x + w - safeR, y);
  ctx.arcTo(x + w, y, x + w, y + safeR, safeR);
  ctx.lineTo(x + w, y + h - safeR);
  ctx.arcTo(x + w, y + h, x + w - safeR, y + h, safeR);
  ctx.lineTo(x + safeR, y + h);
  ctx.arcTo(x, y + h, x, y + h - safeR, safeR);
  ctx.lineTo(x, y + safeR);
  ctx.arcTo(x, y, x + safeR, y, safeR);
  ctx.closePath();
}

function makeHatchPattern(ctx: CanvasRenderingContext2D, bg: string, stroke: string): CanvasPattern | string {
  const tile = document.createElement("canvas");
  tile.width = 10;
  tile.height = 10;
  const tctx = tile.getContext("2d");
  if (!tctx) {
    return bg;
  }
  tctx.fillStyle = bg;
  tctx.fillRect(0, 0, 10, 10);
  tctx.strokeStyle = stroke;
  tctx.lineWidth = 2;
  tctx.beginPath();
  tctx.moveTo(-2, 12);
  tctx.lineTo(12, -2);
  tctx.moveTo(8, 12);
  tctx.lineTo(22, -2);
  tctx.moveTo(-12, 12);
  tctx.lineTo(2, -2);
  tctx.stroke();
  return ctx.createPattern(tile, "repeat") ?? bg;
}

function drawStatusIcon(
  ctx: CanvasRenderingContext2D,
  status: ClearanceStatus,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const s = size / 14;
  ctx.scale(s, s);
  if (status === "safe") {
    ctx.beginPath();
    ctx.arc(7, 7, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4.2, 7.2);
    ctx.lineTo(6.2, 9.2);
    ctx.lineTo(10, 5);
    ctx.stroke();
  } else if (status === "warn") {
    ctx.beginPath();
    ctx.moveTo(7, 1.5);
    ctx.lineTo(13, 12);
    ctx.lineTo(1, 12);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(7, 5);
    ctx.lineTo(7, 8.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(7, 10.2, 0.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(7, 7, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4.5, 4.5);
    ctx.lineTo(9.5, 9.5);
    ctx.moveTo(9.5, 4.5);
    ctx.lineTo(4.5, 9.5);
    ctx.stroke();
  }
  ctx.restore();
}

function fmtDim(inches: number, unitSystem: UnitSystem): string {
  const sign = inches < 0 ? "-" : "";
  const absIn = Math.abs(inches);
  if (unitSystem === "metric") {
    const mm = inchesToMm(absIn, 1);
    return mm >= 1000 ? `${sign}${String(roundTo(mm / 1000, 2))} m` : `${sign}${String(roundTo(mm / 10, 1))} cm`;
  }
  return `${sign}${String(roundTo(absIn, 1))}"`;
}

function fmtRoomDim(inches: number, unitSystem: UnitSystem): string {
  if (unitSystem === "metric") {
    return `${String(roundTo(inchesToMm(inches, 1) / 1000, 2))} m`;
  }
  return formatFeetInches(inchesToMm(inches, 1));
}

function drawDotGrid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  step: number,
  color: string,
): void {
  ctx.save();
  ctx.fillStyle = color;
  const safeStep = Math.max(8, step);
  for (let gx = x + safeStep; gx < x + w; gx += safeStep) {
    for (let gy = y + safeStep; gy < y + h; gy += safeStep) {
      ctx.fillRect(gx, gy, 1.6, 1.6);
    }
  }
  ctx.restore();
}

function drawTopViewPanel(
  ctx: CanvasRenderingContext2D,
  box: { x: number; y: number; w: number; h: number },
  geometry: SpaceBlueprintGeometry,
  simulation: SpaceSimulationInput,
  unitSystem: UnitSystem,
  p: CanvasPalette,
  hatch: CanvasPattern | string,
  title: string,
): void {
  const { topDown } = geometry;
  const { roomRect, rackFrameRect, rearCableRect, uprightFootprints, barbell, loadingZones, benchRect } = topDown;

  roundRectPath(ctx, box.x, box.y, box.w, box.h, 12);
  ctx.fillStyle = p.card;
  ctx.fill();
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = p.fg;
  ctx.font = `700 14px ${FONT_STACK}`;
  ctx.textAlign = "left";
  ctx.fillText(title, box.x + 22, box.y + 30);

  const padL = 62;
  const padR = 70;
  const padT = 66;
  const padB = 42;
  const availW = box.w - padL - padR;
  const availH = box.h - padT - padB;
  const scale = Math.min(availW / Math.max(roomRect.width, 1), availH / Math.max(roomRect.height, 1));
  const rw = roomRect.width * scale;
  const rh = roomRect.height * scale;
  const ox = box.x + padL + (availW - rw) / 2;
  const oy = box.y + padT + (availH - rh) / 2;

  const sx = (v: number) => ox + v * scale;
  const sy = (v: number) => oy + v * scale;
  const sl = (v: number) => Math.max(0, v * scale);

  ctx.fillStyle = p.bg;
  ctx.fillRect(ox, oy, rw, rh);
  drawDotGrid(ctx, ox, oy, rw, rh, (unitSystem === "metric" ? 19.685 : 12) * scale, p.grid);

  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, rw, rh);
  ctx.clip();

  // Loading zones
  const drawBand = (band: typeof loadingZones.left) => {
    const sp = statusPalette(band.status, p);
    ctx.save();
    ctx.fillStyle = band.status === "danger" ? hatch : sp.bg;
    ctx.fillRect(sx(band.rect.x), sy(band.rect.y), sl(band.rect.width), sl(band.rect.height));
    ctx.strokeStyle = sp.stroke;
    ctx.lineWidth = 1.5;
    if (band.status === "warn") {
      ctx.setLineDash([5, 5]);
    }
    ctx.strokeRect(sx(band.rect.x), sy(band.rect.y), sl(band.rect.width), sl(band.rect.height));
    ctx.restore();
  };
  drawBand(loadingZones.left);
  drawBand(loadingZones.right);

  if (rearCableRect !== null) {
    ctx.fillStyle = p.secondary;
    ctx.fillRect(sx(rearCableRect.x), sy(rearCableRect.y), sl(rearCableRect.width), sl(rearCableRect.height));
    ctx.strokeStyle = p.mutedFg;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(sx(rearCableRect.x), sy(rearCableRect.y), sl(rearCableRect.width), sl(rearCableRect.height));
  }

  // Bench
  ctx.fillStyle = p.secondary;
  ctx.fillRect(sx(benchRect.x), sy(benchRect.y), sl(benchRect.width), sl(benchRect.height));
  ctx.strokeStyle = p.mutedFg;
  ctx.lineWidth = 1.3;
  ctx.strokeRect(sx(benchRect.x), sy(benchRect.y), sl(benchRect.width), sl(benchRect.height));

  // Rack frame & 4 uprights (0px sharp corners)
  ctx.fillStyle = p.card;
  ctx.fillRect(sx(rackFrameRect.x), sy(rackFrameRect.y), sl(rackFrameRect.width), sl(rackFrameRect.height));
  ctx.strokeStyle = p.fg;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(sx(rackFrameRect.x), sy(rackFrameRect.y), sl(rackFrameRect.width), sl(rackFrameRect.height));

  ctx.fillStyle = p.fg;
  for (const u of uprightFootprints) {
    ctx.fillRect(sx(u.x), sy(u.y), Math.max(6, sl(u.width)), Math.max(6, sl(u.height)));
  }

  // Barbell sleeves & shaft
  ctx.fillStyle = p.dimBg;
  ctx.strokeStyle = p.dimStroke;
  ctx.lineWidth = 1.8;
  for (const sleeve of [barbell.leftSleeveRect, barbell.rightSleeveRect]) {
    ctx.fillRect(sx(sleeve.x), sy(sleeve.y), sl(sleeve.width), Math.max(5, sl(sleeve.height)));
    ctx.strokeRect(sx(sleeve.x), sy(sleeve.y), sl(sleeve.width), Math.max(5, sl(sleeve.height)));
  }
  ctx.strokeStyle = p.dimFg;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx(barbell.shaftLine.x1), sy(barbell.shaftLine.y1));
  ctx.lineTo(sx(barbell.shaftLine.x2), sy(barbell.shaftLine.y2));
  ctx.stroke();

  ctx.restore();

  // Sharp perimeter wall
  ctx.strokeStyle = p.fg;
  ctx.lineWidth = 3;
  ctx.strokeRect(ox, oy, rw, rh);

  // Room dimensions
  ctx.strokeStyle = p.dimStroke;
  ctx.fillStyle = p.dimFg;
  ctx.lineWidth = 1.5;
  ctx.font = `700 13px ${FONT_STACK}`;
  ctx.textAlign = "center";
  ctx.beginPath();
  ctx.moveTo(ox, oy - 16);
  ctx.lineTo(ox + rw, oy - 16);
  ctx.moveTo(ox, oy - 22);
  ctx.lineTo(ox, oy - 10);
  ctx.moveTo(ox + rw, oy - 22);
  ctx.lineTo(ox + rw, oy - 10);
  ctx.stroke();
  ctx.fillText(fmtRoomDim(simulation.roomWidthIn, unitSystem), ox + rw / 2, oy - 22);

  // Left & Right loading labels
  const barY = sy(barbell.shaftLine.y1);
  const drawSideTag = (cx: number, band: typeof loadingZones.left) => {
    const sp = statusPalette(band.status, p);
    roundRectPath(ctx, cx - 26, barY - 12, 52, 24, 5);
    ctx.fillStyle = sp.bg;
    ctx.fill();
    ctx.strokeStyle = sp.stroke;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = sp.fg;
    ctx.font = `700 12px ${FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.fillText(fmtDim(band.clearanceIn, unitSystem), cx, barY + 4);
  };
  drawSideTag(ox - 30, loadingZones.left);
  drawSideTag(ox + rw + 30, loadingZones.right);
}

function drawSideViewPanel(
  ctx: CanvasRenderingContext2D,
  box: { x: number; y: number; w: number; h: number },
  geometry: SpaceBlueprintGeometry,
  simulation: SpaceSimulationInput,
  unitSystem: UnitSystem,
  p: CanvasPalette,
  hatch: CanvasPattern | string,
  title: string,
): void {
  const { sideView, evaluation } = geometry;
  const {
    roomRect,
    matLayerRect,
    ceilingObstructionRect,
    effectiveCeilingLine,
    rackProfileRect,
    pullupBarPoint,
    pullupHeadArc,
    ohpEnvelope,
    inclineBenchProfile,
  } = sideView;

  roundRectPath(ctx, box.x, box.y, box.w, box.h, 12);
  ctx.fillStyle = p.card;
  ctx.fill();
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = p.fg;
  ctx.font = `700 14px ${FONT_STACK}`;
  ctx.textAlign = "left";
  ctx.fillText(title, box.x + 22, box.y + 30);

  const maxPeak = Math.max(
    roomRect.height,
    ohpEnvelope.peakY + 4,
    pullupHeadArc.center.y + pullupHeadArc.radius + 4,
    rackProfileRect.y + rackProfileRect.height + 4,
  );
  const overflowIn = Math.max(0, maxPeak - roomRect.height);

  const padL = 64;
  const padR = 72;
  const padT = 62;
  const padB = 42;
  const availW = box.w - padL - padR;
  const availH = box.h - padT - padB;
  const scale = Math.min(availW / Math.max(roomRect.width, 1), availH / Math.max(roomRect.height + overflowIn, 1));
  const rw = roomRect.width * scale;
  const rh = roomRect.height * scale;
  const overflowPx = overflowIn * scale;
  const ox = box.x + padL + (availW - rw) / 2;
  const oy = box.y + padT + overflowPx + (availH - (rh + overflowPx)) / 2;

  const sx = (v: number) => ox + v * scale;
  const sy = (elevY: number) => oy + elevationToSvgY(roomRect.height, elevY) * scale;
  const sl = (v: number) => Math.max(0, v * scale);

  ctx.fillStyle = p.bg;
  ctx.fillRect(ox, oy, rw, rh);
  drawDotGrid(ctx, ox, oy, rw, rh, (unitSystem === "metric" ? 19.685 : 12) * scale, p.grid);

  // Obstruction beam
  if (ceilingObstructionRect !== null) {
    ctx.fillStyle = p.secondary;
    ctx.fillRect(ox, sy(roomRect.height), rw, sl(ceilingObstructionRect.height));
    ctx.strokeStyle = p.mutedFg;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(ox, sy(roomRect.height), rw, sl(ceilingObstructionRect.height));
  }

  // Effective ceiling dashed line
  ctx.save();
  ctx.strokeStyle = p.dimStroke;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 4]);
  ctx.beginPath();
  ctx.moveTo(ox, sy(effectiveCeilingLine.y1));
  ctx.lineTo(ox + rw, sy(effectiveCeilingLine.y2));
  ctx.stroke();
  ctx.restore();

  // Mat layer
  const matTopY = sy(matLayerRect.height);
  const floorY = sy(0);
  if (matLayerRect.height > 0) {
    ctx.fillStyle = "rgba(34,34,34,0.18)";
    ctx.fillRect(ox, matTopY, rw, Math.max(3, floorY - matTopY));
  }

  // Rack profile
  const rx = sx(rackProfileRect.x);
  const ry = sy(rackProfileRect.y + rackProfileRect.height);
  const rackW = sl(rackProfileRect.width);
  const rackH = sl(rackProfileRect.height);
  const postW = Math.max(5, sl(3));
  ctx.fillStyle = p.fg;
  ctx.fillRect(rx, ry, postW, rackH);
  ctx.fillRect(rx + rackW - postW, ry, postW, rackH);
  ctx.fillRect(rx, ry, rackW, postW);

  // Incline bench
  ctx.strokeStyle = p.mutedFg;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(sx(inclineBenchProfile.seatLine.x1), sy(inclineBenchProfile.seatLine.y1));
  ctx.lineTo(sx(inclineBenchProfile.seatLine.x2), sy(inclineBenchProfile.seatLine.y2));
  ctx.moveTo(sx(inclineBenchProfile.backrestLine.x1), sy(inclineBenchProfile.backrestLine.y1));
  ctx.lineTo(sx(inclineBenchProfile.backrestLine.x2), sy(inclineBenchProfile.backrestLine.y2));
  ctx.stroke();

  // Pull-up arc
  const puX = sx(pullupBarPoint.x);
  const puY = sy(pullupBarPoint.y);
  const puR = sl(pullupHeadArc.radius);
  const puSp = statusPalette(pullupHeadArc.status, p);
  ctx.save();
  ctx.fillStyle = puSp.bg;
  ctx.strokeStyle = puSp.stroke;
  ctx.lineWidth = 2;
  if (pullupHeadArc.status === "warn") {
    ctx.setLineDash([5, 5]);
  }
  ctx.beginPath();
  ctx.arc(puX, puY, puR, Math.PI, 0, false);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = p.brand;
  ctx.beginPath();
  ctx.arc(puX, puY, 5, 0, Math.PI * 2);
  ctx.fill();

  if (pullupHeadArc.collisionRect !== null) {
    ctx.fillStyle = hatch;
    ctx.strokeStyle = p.dangerStroke;
    ctx.lineWidth = 2;
    const c = pullupHeadArc.collisionRect;
    ctx.fillRect(sx(c.x), sy(c.y + c.height), sl(c.width), Math.max(5, sl(c.height)));
    ctx.strokeRect(sx(c.x), sy(c.y + c.height), sl(c.width), Math.max(5, sl(c.height)));
  }

  // OHP lifter + plate envelope
  const oxLifter = sx(ohpEnvelope.lifterAnchorX);
  const handY = sy(ohpEnvelope.handLockoutY);
  const plateR = sl(ohpEnvelope.plateCircle.radius);
  const ohpSp = statusPalette(ohpEnvelope.status, p);

  ctx.strokeStyle = p.fg;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(oxLifter, matTopY);
  ctx.lineTo(oxLifter, sy(matLayerRect.height + simulation.userHeightIn * 0.8));
  ctx.stroke();
  ctx.strokeStyle = p.dimStroke;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(oxLifter, sy(matLayerRect.height + simulation.userHeightIn * 0.8));
  ctx.lineTo(oxLifter, handY);
  ctx.stroke();

  ctx.save();
  ctx.fillStyle = ohpEnvelope.status === "danger" ? p.dangerBg : p.dimBg;
  ctx.strokeStyle = ohpEnvelope.status === "danger" ? p.dangerStroke : p.dimStroke;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(oxLifter, handY, plateR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  if (ohpEnvelope.collisionZoneRect !== null) {
    const c = ohpEnvelope.collisionZoneRect;
    ctx.fillStyle = hatch;
    ctx.strokeStyle = p.dangerStroke;
    ctx.lineWidth = 2;
    ctx.fillRect(sx(c.x), sy(c.y + c.height), sl(c.width), Math.max(6, sl(c.height)));
    ctx.strokeRect(sx(c.x), sy(c.y + c.height), sl(c.width), Math.max(6, sl(c.height)));
  }

  // Room walls
  ctx.strokeStyle = p.fg;
  ctx.lineWidth = 3;
  ctx.strokeRect(ox, oy, rw, rh);

  // Left ceiling label
  ctx.fillStyle = p.dimFg;
  ctx.font = `700 13px ${FONT_STACK}`;
  ctx.textAlign = "right";
  ctx.fillText(fmtRoomDim(simulation.roomHeightIn, unitSystem), ox - 10, oy + rh / 2 + 4);

  // Right OHP margin label
  ctx.fillStyle = ohpSp.fg;
  ctx.textAlign = "left";
  const ohpSign = evaluation.checks.overheadPress.value.inches >= 0 ? "+" : "";
  ctx.fillText(
    `OHP ${ohpSign}${fmtDim(evaluation.checks.overheadPress.value.inches, unitSystem)}`,
    ox + rw + 10,
    handY + 4,
  );
}

async function warmupFonts(): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) {
    return;
  }
  const tasks: Promise<unknown>[] = [document.fonts.ready];
  if (typeof document.fonts.load === "function") {
    tasks.push(document.fonts.load("600 14px Figtree"), document.fonts.load("700 22px Figtree"));
  }
  let timerId: number | null = null;
  const timeout = new Promise<void>((resolve) => {
    timerId = window.setTimeout(resolve, FONT_LOAD_TIMEOUT_MS);
  });
  try {
    await Promise.race([Promise.allSettled(tasks), timeout]);
  } finally {
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
  }
}

async function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  if (typeof canvas.toBlob === "function") {
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((res) => resolve(res), "image/png");
    });
    if (blob !== null) {
      return blob;
    }
  }
  const dataUrl = canvas.toDataURL("image/png");
  const idx = dataUrl.indexOf(",");
  if (idx === -1) {
    throw new Error("Canvas failed to encode PNG.");
  }
  const bin = window.atob(dataUrl.slice(idx + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new Blob([bytes], { type: "image/png" });
}

async function deliverDownload(blob: Blob, fileName: string): Promise<void> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = fileName;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), OBJECT_URL_REVOKE_DELAY_MS);
  }
}

/**
 * 浏览器本地纯 Canvas 2D 合成 1600×1000 高清白卡工程蓝图 + 5 项体检参数摘要卡并触发 PNG 下载。
 */
export async function exportBlueprintPng({
  geometry,
  simulation,
  unitSystem,
  locale,
  rackLabel,
  fileNamePrefix = "powerrackwiki-blueprint",
}: ExportBlueprintPngOptions): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("Blueprint PNG export is only available in browser environments.");
  }

  await new Promise<void>((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
  await warmupFonts();

  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to initialize 2D canvas context.");
  }

  const p = resolvePalette();
  const copy = EXPORT_COPY[locale];
  const hatch = makeHatchPattern(ctx, p.dangerBg, p.dangerStroke);

  // Outer canvas background
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Header bar
  roundRectPath(ctx, 36, 28, CARD_W - 72, 92, 14);
  ctx.fillStyle = p.card;
  ctx.fill();
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Brand red geometric upright mark
  roundRectPath(ctx, 56, 48, 48, 48, 10);
  ctx.fillStyle = p.brand;
  ctx.fill();
  ctx.fillStyle = p.brandFg;
  ctx.fillRect(70, 56, 6, 32);
  ctx.fillRect(84, 56, 6, 32);
  ctx.fillRect(70, 62, 20, 5);

  ctx.fillStyle = p.fg;
  ctx.font = `700 24px ${FONT_STACK}`;
  ctx.textAlign = "left";
  ctx.fillText(copy.title, 120, 72);

  const summaryLine = [
    `${fmtRoomDim(simulation.roomWidthIn, unitSystem)} × ${fmtRoomDim(simulation.roomDepthIn, unitSystem)} × ${fmtRoomDim(simulation.roomHeightIn, unitSystem)}`,
    rackLabel ??
      `Rack ${fmtDim(simulation.rackHeightIn, unitSystem)} H × ${fmtDim(simulation.rackDepthIn, unitSystem)} D`,
    `Bar ${fmtDim(simulation.barbellLengthIn, unitSystem)}`,
    `Plates ${fmtDim(simulation.plateDiameterIn, unitSystem)}`,
  ].join("  ·  ");
  ctx.fillStyle = p.mutedFg;
  ctx.font = `500 14px ${FONT_STACK}`;
  ctx.fillText(summaryLine, 120, 99);

  // Overall status badge on right of header
  const overall = geometry.evaluation.overallStatus;
  const overallSp = statusPalette(overall, p);
  const overallText = overall === "safe" ? copy.statusSafe : overall === "warn" ? copy.statusWarn : copy.statusDanger;
  roundRectPath(ctx, CARD_W - 220, 52, 162, 42, 21);
  ctx.fillStyle = overallSp.bg;
  ctx.fill();
  ctx.strokeStyle = overallSp.stroke;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  drawStatusIcon(ctx, overall, CARD_W - 202, 65, 16, overallSp.fg);
  ctx.fillStyle = overallSp.fg;
  ctx.font = `700 15px ${FONT_STACK}`;
  ctx.textAlign = "left";
  ctx.fillText(overallText, CARD_W - 178, 78);

  // Two side-by-side blueprint panels
  const panelY = 140;
  const panelH = 580;
  const panelW = (CARD_W - 72 - 24) / 2;
  drawTopViewPanel(
    ctx,
    { x: 36, y: panelY, w: panelW, h: panelH },
    geometry,
    simulation,
    unitSystem,
    p,
    hatch,
    copy.topViewTitle,
  );
  drawSideViewPanel(
    ctx,
    { x: 36 + panelW + 24, y: panelY, w: panelW, h: panelH },
    geometry,
    simulation,
    unitSystem,
    p,
    hatch,
    copy.sideViewTitle,
  );

  // Bottom 5 clearance summary cards
  const { checks } = geometry.evaluation;
  const cards: readonly { readonly title: string; readonly value: string; readonly status: ClearanceStatus }[] = [
    {
      title: copy.checkPlate,
      value: fmtDim(checks.plateLoading.value.inches, unitSystem),
      status: checks.plateLoading.status,
    },
    {
      title: copy.checkSleeve,
      value: fmtDim(checks.sleevePinch.value.inches, unitSystem),
      status: checks.sleevePinch.status,
    },
    {
      title: copy.checkRackHeight,
      value: `${checks.rackHeight.value.inches >= 0 ? "+" : ""}${fmtDim(checks.rackHeight.value.inches, unitSystem)}`,
      status: checks.rackHeight.status,
    },
    {
      title: copy.checkPullup,
      value: fmtDim(checks.pullupHeadroom.value.inches, unitSystem),
      status: checks.pullupHeadroom.status,
    },
    {
      title: copy.checkOhp,
      value: `${checks.overheadPress.value.inches >= 0 ? "+" : ""}${fmtDim(checks.overheadPress.value.inches, unitSystem)}`,
      status: checks.overheadPress.status,
    },
  ];

  const cardRowY = 744;
  const cardH = 186;
  const gap = 18;
  const singleCardW = (CARD_W - 72 - gap * 4) / 5;

  cards.forEach((item, index) => {
    const cx = 36 + index * (singleCardW + gap);
    const sp = statusPalette(item.status, p);
    roundRectPath(ctx, cx, cardRowY, singleCardW, cardH, 12);
    ctx.fillStyle = p.card;
    ctx.fill();
    ctx.strokeStyle = sp.stroke;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Status pill
    const badgeLabel =
      item.status === "safe" ? copy.statusSafe : item.status === "warn" ? copy.statusWarn : copy.statusDanger;
    roundRectPath(ctx, cx + 18, cardRowY + 18, 108, 28, 14);
    ctx.fillStyle = sp.bg;
    ctx.fill();
    drawStatusIcon(ctx, item.status, cx + 27, cardRowY + 25, 14, sp.fg);
    ctx.fillStyle = sp.fg;
    ctx.font = `700 12px ${FONT_STACK}`;
    ctx.textAlign = "left";
    ctx.fillText(badgeLabel, cx + 48, cardRowY + 36);

    // Metric title
    ctx.fillStyle = p.mutedFg;
    ctx.font = `600 14px ${FONT_STACK}`;
    ctx.fillText(item.title, cx + 18, cardRowY + 76);

    // Value
    ctx.fillStyle = p.fg;
    ctx.font = `700 32px ${FONT_STACK}`;
    ctx.fillText(item.value, cx + 18, cardRowY + 124);

    // Dual unit sub-line
    ctx.fillStyle = p.mutedFg;
    ctx.font = `500 12px ${FONT_STACK}`;
    const altUnit: UnitSystem = unitSystem === "metric" ? "imperial" : "metric";
    const altVal =
      index === 0
        ? fmtDim(checks.plateLoading.value.inches, altUnit)
        : index === 1
          ? fmtDim(checks.sleevePinch.value.inches, altUnit)
          : index === 2
            ? `${checks.rackHeight.value.inches >= 0 ? "+" : ""}${fmtDim(checks.rackHeight.value.inches, altUnit)}`
            : index === 3
              ? fmtDim(checks.pullupHeadroom.value.inches, altUnit)
              : `${checks.overheadPress.value.inches >= 0 ? "+" : ""}${fmtDim(checks.overheadPress.value.inches, altUnit)}`;
    ctx.fillText(altVal, cx + 18, cardRowY + 154);
  });

  // Footer engineering line
  ctx.fillStyle = p.mutedFg;
  ctx.font = `500 13px ${FONT_STACK}`;
  ctx.textAlign = "center";
  ctx.fillText(copy.footerNote, CARD_W / 2, CARD_H - 26);

  const blob = await canvasToBlob(canvas);
  const wFt = Math.round(simulation.roomWidthIn / 12);
  const dFt = Math.round(simulation.roomDepthIn / 12);
  await deliverDownload(blob, `${fileNamePrefix}-${String(wFt)}x${String(dFt)}.png`);
}
