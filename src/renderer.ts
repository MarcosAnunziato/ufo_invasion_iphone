import { Enemy, FloatingFeedback, Bullet, Particle, Star, NebulaStar, BossShipState, PlayerPlane } from "./types";

/**
 * Draws parallax star field
 */
export function drawStars(ctx: CanvasRenderingContext2D, stars: Star[], frame: number) {
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    ctx.globalAlpha = s.a * (0.65 + 0.35 * Math.sin(frame * 0.03 + s.tw));
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1.0;
}

/**
 * Draws phase-2 color-pulsing nebula stars
 */
export function drawNebulaStars(ctx: CanvasRenderingContext2D, stars: NebulaStar[], frame: number) {
  for (let i = 0; i < stars.length; i++) {
    const ns = stars[i];
    ctx.globalAlpha = ns.pulse * (0.45 + 0.55 * Math.abs(Math.sin(frame * 0.04 + ns.tw)));
    ctx.fillStyle = ns.color;
    ctx.shadowColor = ns.color;
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.arc(ns.x, ns.y, ns.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1.0;
}

/**
 * Draws phase-3 glowing gold stars
 */
export function drawGoldStars(ctx: CanvasRenderingContext2D, stars: NebulaStar[], frame: number) {
  for (let i = 0; i < stars.length; i++) {
    const gs = stars[i];
    ctx.globalAlpha = gs.pulse * (0.40 + 0.60 * Math.abs(Math.sin(frame * 0.038 + gs.tw)));
    ctx.fillStyle = gs.color;
    ctx.shadowColor = gs.color;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(gs.x, gs.y, gs.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1.0;
}

/**
 * Renders the pilot HUD or cockpit dashboard panels
 */
export function drawCockpitDashboard(
  ctx: CanvasRenderingContext2D,
  P: PlayerPlane,
  speedLevel: number,
  timeLeft: number,
  lives: number,
  wrongHits: number,
  enemies: Enemy[],
  canvasWidth: number,
  canvasHeight: number,
  frame: number
) {
  const isMobile = canvasWidth < 740;
  const dashY = P.baseY + 14;
  const cx = P.x;

  if (isMobile) {
    // Compact minimised Radar for mobile screens
    ctx.fillStyle = "rgba(4, 8, 4, 0.9)";
    ctx.strokeStyle = "rgba(70, 140, 50, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.rect(cx - 22, dashY, 44, 40);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "rgba(80, 160, 60, 0.4)";
    ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.arc(cx, dashY + 20, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, dashY + 20, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, dashY + 4); ctx.lineTo(cx, dashY + 36); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 16, dashY + 20); ctx.lineTo(cx + 16, dashY + 20); ctx.stroke();

    const sweep = (frame * 0.05) % (Math.PI * 2);
    ctx.strokeStyle = "rgba(100, 255, 80, 0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, dashY + 20);
    ctx.lineTo(cx + Math.cos(sweep) * 16, dashY + 20 + Math.sin(sweep) * 16);
    ctx.stroke();

    for (let ri = 0; ri < Math.min(enemies.length, 3); ri++) {
      const re = enemies[ri];
      let rx = cx + ((re.x - P.x) / canvasWidth) * 24;
      let ry = dashY + 20 + ((re.y - P.y) / canvasHeight) * 24;
      rx = Math.max(cx - 14, Math.min(cx + 14, rx));
      ry = Math.max(dashY + 6, Math.min(dashY + 34, ry));
      ctx.fillStyle = "#ff3300";
      ctx.shadowColor = "#ff2200";
      ctx.shadowBlur = 4;
      ctx.beginPath();
      ctx.arc(rx, ry, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.font = "6px Courier New";
    ctx.fillStyle = "rgba(80, 160, 60, 0.6)";
    ctx.textAlign = "center";
    ctx.fillText("RADAR", cx, dashY + 38);
    return;
  }

  // Large desktop layouts
  const panelH = 54;
  const panelW = 116;
  const lx = Math.max(8, cx - panelW - 32);
  const rx = Math.min(canvasWidth - 8 - panelW, cx + 32);

  ctx.fillStyle = "rgba(4, 8, 4, 0.9)";
  ctx.strokeStyle = "rgba(70, 140, 50, 0.45)";
  ctx.lineWidth = 1;

  ctx.beginPath(); ctx.rect(lx, dashY, panelW, panelH); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.rect(rx, dashY, panelW, panelH); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.rect(cx - 22, dashY, 44, 40); ctx.fill(); ctx.stroke();

  // LEFT: Mach rating + altitude feet
  ctx.font = "7px Courier New";
  ctx.fillStyle = "rgba(90, 150, 70, 0.7)";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("MACH", lx + 8, dashY + 7);
  ctx.fillText("ALT ft", lx + 8, dashY + 30);

  const mach = (0.85 + speedLevel * 0.22 + (P.maneuver ? 0.65 : 0)).toFixed(2);
  const altVal = String(Math.max(0, Math.floor(28000 - timeLeft * 80))).padStart(5, "0");

  ctx.font = "bold 16px Courier New";
  ctx.fillStyle = "#a8e020";
  ctx.shadowColor = "#70cc00";
  ctx.shadowBlur = 5;
  ctx.textAlign = "right";
  ctx.fillText(mach, lx + panelW - 8, dashY + 5);
  ctx.fillText(altVal, lx + panelW - 8, dashY + 28);
  ctx.shadowBlur = 0;

  // Afterburner active gauge
  ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
  ctx.fillRect(lx + 8, dashY + panelH - 13, panelW - 16, 7);
  const abFrac = P.maneuver ? 1 : Math.min(1, Math.abs(P.vx) / 8);
  const abColor = abFrac > 0.7 ? "#ff8800" : abFrac > 0.35 ? "#ffcc00" : "#a8e020";
  ctx.fillStyle = abColor;
  ctx.shadowColor = abColor;
  ctx.shadowBlur = 4;
  ctx.fillRect(lx + 8, dashY + panelH - 13, (panelW - 16) * abFrac, 7);
  ctx.shadowBlur = 0;
  ctx.font = "6px Courier New";
  ctx.fillStyle = "rgba(90, 150, 70, 0.6)";
  ctx.textAlign = "left";
  ctx.fillText("AFTERBURNER", lx + 8, dashY + panelH - 16);

  // RIGHT: Plane safety warning panel + heat
  ctx.font = "7px Courier New";
  ctx.fillStyle = "rgba(90, 150, 70, 0.7)";
  ctx.textAlign = "left";
  ctx.fillText("LIVES", rx + 8, dashY + 7);
  ctx.fillText("HEAT", rx + 8, dashY + 30);

  ctx.font = "bold 16px Courier New";
  ctx.textAlign = "right";
  const livesColor = lives <= 1 ? "#ff4444" : "#a8e020";
  ctx.fillStyle = livesColor;
  ctx.shadowColor = livesColor;
  ctx.shadowBlur = 4;
  ctx.fillText(`${lives} / 3`, rx + panelW - 8, dashY + 5);
  ctx.shadowBlur = 0;

  const heatFrac = Math.min(1, wrongHits / 8);
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fillRect(rx + 8, dashY + 28, panelW - 16, 7);
  const heatC = heatFrac < 0.5 ? "#22dd44" : heatFrac < 0.8 ? "#ffcc00" : "#ff3333";
  ctx.fillStyle = heatC;
  ctx.shadowColor = heatC;
  ctx.shadowBlur = 4;
  ctx.fillRect(rx + 8, dashY + 28, (panelW - 16) * heatFrac, 7);
  ctx.shadowBlur = 0;
  ctx.font = "6px Courier New";
  ctx.fillStyle = "rgba(90, 150, 70, 0.6)";
  ctx.textAlign = "left";
  ctx.fillText("WARNING", rx + 8, dashY + panelH - 16);
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fillRect(rx + 8, dashY + panelH - 13, panelW - 16, 7);

  // CENTER radar
  ctx.strokeStyle = "rgba(80, 160, 60, 0.4)";
  ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.arc(cx, dashY + 20, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, dashY + 20, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, dashY + 4); ctx.lineTo(cx, dashY + 36); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 16, dashY + 20); ctx.lineTo(cx + 16, dashY + 20); ctx.stroke();

  const sweep = (frame * 0.05) % (Math.PI * 2);
  ctx.strokeStyle = "rgba(100, 255, 80, 0.25)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, dashY + 20);
  ctx.lineTo(cx + Math.cos(sweep) * 16, dashY + 20 + Math.sin(sweep) * 16);
  ctx.stroke();

  for (let ri = 0; ri < Math.min(enemies.length, 3); ri++) {
    const re = enemies[ri];
    let rxC = cx + ((re.x - P.x) / canvasWidth) * 24;
    let ryC = dashY + 20 + ((re.y - P.y) / canvasHeight) * 24;
    rxC = Math.max(cx - 14, Math.min(cx + 14, rxC));
    ryC = Math.max(dashY + 6, Math.min(dashY + 34, ryC));
    ctx.fillStyle = "#ff3300";
    ctx.shadowColor = "#ff2200";
    ctx.shadowBlur = 4;
    ctx.beginPath();
    ctx.arc(rxC, ryC, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.font = "6px Courier New";
  ctx.fillStyle = "rgba(80, 160, 60, 0.6)";
  ctx.textAlign = "center";
  ctx.fillText("RADAR", cx, dashY + 38);
}

/**
 * Draws the vector F-15 fighter jet plane
 */
export function drawF15(ctx: CanvasRenderingContext2D, P: PlayerPlane, frame: number) {
  ctx.save();
  ctx.translate(P.x, P.y);

  const lean = P.vx > 0.8 ? 0.07 : P.vx < -0.8 ? -0.07 : 0;
  const pitch = P.maneuver ? -Math.sin(P.maneuver.t * Math.PI) * 0.14 : 0;
  ctx.rotate(lean + pitch);

  const mn = !!P.maneuver;
  const fl = mn ? 18 + Math.random() * 14 : 5 + Math.random() * 4;

  const drawExhaust = (ex: number) => {
    const eg = ctx.createLinearGradient(ex, 18, ex, 18 + fl);
    if (mn) {
      eg.addColorStop(0, "rgba(255, 230, 60, 1)");
      eg.addColorStop(0.3, "rgba(255, 100, 10, 0.9)");
      eg.addColorStop(1, "rgba(255, 30, 0, 0)");
      ctx.shadowColor = "#ff6600";
      ctx.shadowBlur = 22;
    } else {
      eg.addColorStop(0, "rgba(110, 200, 255, 0.85)");
      eg.addColorStop(1, "rgba(80, 160, 255, 0)");
    }
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.moveTo(ex - 4, 18);
    ctx.lineTo(ex, 18 + fl);
    ctx.lineTo(ex + 4, 18);
    ctx.closePath();
    ctx.fill();
  };

  drawExhaust(-6);
  drawExhaust(6);
  ctx.shadowBlur = 0;

  // MOTORS
  ctx.fillStyle = "#243242";
  ctx.strokeStyle = "#3a5264";
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.rect(-10, 8, 7, 12); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.rect(3, 8, 7, 12); ctx.fill(); ctx.stroke();

  ctx.strokeStyle = "rgba(255, 160, 40, 0.55)";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(-6.5, 19, 3.5, 1.5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(6.5, 19, 3.5, 1.5, 0, 0, Math.PI * 2); ctx.stroke();

  // WINGS
  const wg = ctx.createLinearGradient(0, -2, 34, 14);
  wg.addColorStop(0, "#7090a8");
  wg.addColorStop(1, "#3a5a70");
  ctx.fillStyle = wg;
  ctx.strokeStyle = "#80aac0";
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(8, -2); ctx.lineTo(36, 13); ctx.lineTo(30, 21); ctx.lineTo(8, 15); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(-36, 13); ctx.lineTo(-30, 21); ctx.lineTo(-8, 15); ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.strokeStyle = "rgba(190, 225, 255, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(8, -2); ctx.lineTo(36, 13); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(-36, 13); ctx.stroke();

  // HORIZONTAL STABILISERS
  ctx.fillStyle = "#4a6878";
  ctx.strokeStyle = "#6a8898";
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(6, 12); ctx.lineTo(22, 20); ctx.lineTo(18, 26); ctx.lineTo(5, 18); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-6, 12); ctx.lineTo(-22, 20); ctx.lineTo(-18, 26); ctx.lineTo(-5, 18); ctx.closePath(); ctx.fill(); ctx.stroke();

  // TAILS
  ctx.fillStyle = "#3a5870";
  ctx.strokeStyle = "#5a788a";
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(5, 4); ctx.lineTo(8, -10); ctx.lineTo(9, 4); ctx.lineTo(6, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(-8, -10); ctx.lineTo(-9, 4); ctx.lineTo(-6, 14); ctx.closePath(); ctx.fill(); ctx.stroke();

  // FUSELAGE
  const bg = ctx.createLinearGradient(-8, -34, 8, 18);
  bg.addColorStop(0, "#c0d0dc");
  bg.addColorStop(0.3, "#8aacbc");
  bg.addColorStop(0.7, "#5a7a8c");
  bg.addColorStop(1, "#3a5a6c");
  ctx.fillStyle = bg;
  ctx.strokeStyle = "#9abccc";
  ctx.lineWidth = 1;
  ctx.shadowColor = "#5599bb";
  ctx.shadowBlur = 14;

  ctx.beginPath();
  ctx.moveTo(0, -36);
  ctx.bezierCurveTo(3, -24, 7, -10, 8, 2);
  ctx.lineTo(8, 14);
  ctx.bezierCurveTo(5, 18, -5, 18, -8, 14);
  ctx.lineTo(-8, 2);
  ctx.bezierCurveTo(-7, -10, -3, -24, 0, -36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // INTAKES
  ctx.fillStyle = "#1e2e38";
  ctx.strokeStyle = "#4a6478";
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.rect(-11, -3, 3, 10); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.rect(8, -3, 3, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "rgba(80, 180, 255, 0.18)";
  ctx.beginPath(); ctx.rect(-11, -3, 3, 3); ctx.fill();
  ctx.beginPath(); ctx.rect(8, -3, 3, 3); ctx.fill();

  // NOSECONE
  ctx.fillStyle = "#182028";
  ctx.beginPath();
  ctx.moveTo(0, -36);
  ctx.bezierCurveTo(2.5, -28, 5, -22, 5, -18);
  ctx.bezierCurveTo(0, -19, -5, -19, -5, -18);
  ctx.bezierCurveTo(-5, -22, -2.5, -28, 0, -36);
  ctx.fill();

  // CANOPY
  ctx.fillStyle = "rgba(130, 215, 255, 0.72)";
  ctx.strokeStyle = "rgba(200, 240, 255, 0.9)";
  ctx.lineWidth = 0.9;
  ctx.shadowColor = "rgba(80, 200, 255, 0.5)";
  ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.ellipse(0, -19, 4.5, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = "rgba(70, 130, 170, 0.8)";
  ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.moveTo(-4.5, -19); ctx.lineTo(0, -27); ctx.lineTo(4.5, -19); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -27); ctx.lineTo(0, -11); ctx.stroke();

  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.beginPath(); ctx.ellipse(-1.5, -23, 1.5, 3.5, -0.25, 0, Math.PI * 2); ctx.fill();

  // WING LIGHTS
  const blink = Math.floor(frame / 22) % 2 === 0;
  ctx.shadowBlur = 7;
  ctx.fillStyle = blink ? "#ff2222" : "rgba(200, 0, 0, 0.25)";
  ctx.shadowColor = "#ff0000";
  ctx.beginPath(); ctx.arc(-30, 14, 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = blink ? "#22ff44" : "rgba(0, 180, 0, 0.25)";
  ctx.shadowColor = "#00ff44";
  ctx.beginPath(); ctx.arc(30, 14, 2, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;

  ctx.restore();
}

/**
 * Draws floating feedback text (combo notices and point popups)
 */
export function drawFeedbacks(ctx: CanvasRenderingContext2D, feedbacks: FloatingFeedback[]) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < feedbacks.length; i++) {
    const f = feedbacks[i];
    ctx.save();
    ctx.globalAlpha = f.life;
    ctx.fillStyle = f.color;
    ctx.shadowColor = f.color;
    ctx.shadowBlur = 12;
    ctx.font = "bold 20px Courier New";
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1.0;
}

/**
 * Renders an active enemy UFO
 */
export function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, frame: number, phase: number) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(e.angle);
  const r = e.radius;

  const glowC = phase === 3 ? "#ff8800" : phase === 2 ? "#7700ff" : "#ff3300";
  const bodyC = phase === 3 ? "#2a1200" : phase === 2 ? "#1e0050" : "#5a0a00";
  const strkC = phase === 3 ? "#ffaa44" : phase === 2 ? "#aa44ff" : "#ff4400";
  const domeC = phase === 3 ? "#4a2200" : phase === 2 ? "#3a0088" : "#7a1500";
  const dStrkC = phase === 3 ? "#ffcc88" : phase === 2 ? "#cc88ff" : "#ff5533";
  const hueOff = phase === 3 ? 30 : phase === 2 ? 260 : 0;

  ctx.globalAlpha = 0.11 + 0.06 * Math.sin(frame * 0.1 + e.phase);
  ctx.fillStyle = glowC;
  ctx.beginPath(); ctx.arc(0, 0, r + 8, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1.0;

  ctx.fillStyle = bodyC;
  ctx.strokeStyle = strkC;
  ctx.lineWidth = 1.5;
  ctx.shadowColor = glowC;
  ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.ellipse(0, 2, r, r * 0.38, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  ctx.fillStyle = domeC;
  ctx.strokeStyle = dStrkC;
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.58, r * 0.44, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.stroke();

  for (let i = 0; i < 5; i++) {
    const la = (i / 5) * Math.PI * 2 + frame * 0.07;
    const hue = (frame * 4 + i * 68 + hueOff) % 360;
    ctx.fillStyle = `hsl(${hue}, 100%, 70%)`;
    ctx.shadowColor = `hsl(${hue}, 100%, 70%)`;
    ctx.shadowBlur = 8;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.arc(Math.cos(la) * r * 0.67, Math.sin(la) * r * 0.23, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1.0;
  ctx.shadowBlur = 0;
  ctx.restore();

  if (phase === 3) {
    drawCardBadge(ctx, e.x, e.y - e.radius - 14, e.word, e.ptWord, e.spinAngle);
  } else {
    drawBadge(ctx, e.x, e.y - e.radius - 10, e.word, phase);
  }
}

/**
 * Draws flipping cards for Phase 3
 */
export function drawCardBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number, enWord: string, ptWord: string, spin: number) {
  const scaleX = Math.cos(spin);
  const absSX = Math.abs(scaleX);
  const isFront = scaleX >= 0;
  const word = isFront ? enWord : ptWord;
  const bgC = isFront ? "rgba(0,12,40,0.97)" : "rgba(40,18,0,0.97)";
  const bdrC = isFront ? "rgba(80,160,255,0.75)" : "rgba(255,160,20,0.85)";
  const txtC = isFront ? "#aaddff" : "#ffcc66";
  const labelC = isFront ? "rgba(80,160,255,0.55)" : "rgba(255,160,20,0.55)";
  const label = isFront ? "EN" : "PT";
  const shadowC = isFront ? "#3399ff" : "#ffaa00";

  ctx.save();
  ctx.font = "bold 14px Courier New";
  const tw = ctx.measureText(word).width;
  const ph = 10;
  const bw = Math.max(tw + ph * 2, 54);
  const bh = 32;
  const bx = cx - bw / 2;
  const by = cy - bh;

  ctx.translate(cx, by + bh / 2);
  ctx.scale(absSX, 1);
  ctx.translate(-cx, -(by + bh / 2));

  const alpha = Math.min(1, absSX * 4);
  ctx.globalAlpha = alpha;

  ctx.fillStyle = bgC;
  ctx.fillRect(bx, by, bw, bh);

  ctx.strokeStyle = bdrC;
  ctx.lineWidth = 1.5;
  ctx.shadowColor = shadowC;
  ctx.shadowBlur = 8;
  ctx.strokeRect(bx, by, bw, bh);

  ctx.font = "bold 7px Courier New";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = labelC;
  ctx.shadowBlur = 0;
  ctx.fillText(label, bx + 4, by + 3);

  ctx.font = "bold 14px Courier New";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = txtC;
  ctx.shadowColor = shadowC;
  ctx.shadowBlur = 6;
  ctx.fillText(word, cx, by + bh / 2);

  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1.0;
  ctx.restore();
}

/**
 * Renders badges for OVNIs in Phase 1 and 2
 */
export function drawBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number, word: string, phase: number) {
  ctx.save();
  const isPhrase = word.indexOf(" ") >= 0;
  const bdrColor = phase === 2 ? "rgba(170,68,255,0.65)" : "rgba(0,200,255,0.55)";
  const shadowC = phase === 2 ? "#cc88ff" : "#88ccff";

  if (isPhrase) {
    ctx.font = "bold 13px Courier New";
    const wds = word.split(" ");
    const half = Math.ceil(wds.length / 2);
    const l1 = wds.slice(0, half).join(" ");
    const l2 = wds.slice(half).join(" ");
    const lines = l2 ? [l1, l2] : [l1];
    let maxTW = 0;
    for (let j = 0; j < lines.length; j++) {
      maxTW = Math.max(maxTW, ctx.measureText(lines[j]).width);
    }
    const lh = 18;
    const pad = 10;
    const bw = maxTW + pad * 2;
    const bh = lines.length * lh + 10;
    const bx = cx - bw / 2;
    const by = cy - bh;

    ctx.fillStyle = "rgba(0,5,20,0.93)";
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = bdrColor;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = shadowC;
    ctx.shadowBlur = 5;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let j = 0; j < lines.length; j++) {
      ctx.fillText(lines[j], cx, by + 5 + j * lh);
    }
  } else {
    ctx.font = "bold 16px Courier New";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const tw = ctx.measureText(word).width;
    const ph = 12;
    const bw = tw + ph * 2;
    const bh = 28;
    const bx = cx - bw / 2;
    const by = cy - bh;

    ctx.fillStyle = "rgba(0,8,28,0.93)";
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = bdrColor;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = shadowC;
    ctx.shadowBlur = 5;
    ctx.fillText(word, cx, by + bh / 2);
  }
  ctx.shadowBlur = 0;
  ctx.restore();
}

/**
 * Draws the active Boss Mothership and options
 */
export function drawBoss(ctx: CanvasRenderingContext2D, bossShip: BossShipState, frame: number) {
  if (!bossShip.active) return;

  ctx.save();
  ctx.translate(bossShip.x, bossShip.y);
  ctx.rotate(bossShip.angle);
  const br = 60; // radius scale matching E_RAD * 2.0
  const fl2 = bossShip.flashTimer > 0 && Math.floor(bossShip.flashTimer / 3) % 2 === 0;

  ctx.globalAlpha = 0.18 + 0.07 * Math.sin(frame * 0.08);
  const ba = ctx.createRadialGradient(0, 0, br * 0.3, 0, 0, br * 1.9);
  ba.addColorStop(0, fl2 ? "#ffffff" : "#ff6600");
  ba.addColorStop(1, "transparent");
  ctx.fillStyle = ba;
  ctx.beginPath();
  ctx.arc(0, 0, br * 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1.0;

  ctx.fillStyle = fl2 ? "#ffaa44" : "#3a0a00";
  ctx.strokeStyle = fl2 ? "#ffffff" : "#ff6600";
  ctx.lineWidth = 3;
  ctx.shadowColor = "#ff4400";
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.ellipse(0, 4, br, br * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = fl2 ? "#ff8800" : "#5a1500";
  ctx.strokeStyle = fl2 ? "#ffffff" : "#ff6600";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, br * 0.62, br * 0.5, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < 9; i++) {
    const la = (i / 9) * Math.PI * 2 + bossShip.angle * 2.5;
    const hue = (frame * 4 + i * 40) % 360;
    ctx.fillStyle = `hsl(${hue}, 100%, 70%)`;
    ctx.shadowColor = `hsl(${hue}, 100%, 70%)`;
    ctx.shadowBlur = 12;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(Math.cos(la) * br * 0.73, Math.sin(la) * br * 0.27, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1.0;
  ctx.shadowBlur = 0;
  ctx.restore();

  // Boss HP gauge
  ctx.save();
  const bary = bossShip.y + br * 0.42 + 18;
  const barW = 130;
  const barH = 11;
  const barX = bossShip.x - barW / 2;
  ctx.fillStyle = "rgba(0,0,0,0.75)";
  ctx.fillRect(barX, bary, barW, barH);
  const hpFrac = bossShip.health / bossShip.maxHealth;
  const hpC = hpFrac > 0.6 ? "#22ff44" : hpFrac > 0.3 ? "#ffcc00" : "#ff2222";
  ctx.fillStyle = hpC;
  ctx.shadowColor = hpC;
  ctx.shadowBlur = 7;
  ctx.fillRect(barX, bary, barW * hpFrac, barH);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,100,0,0.8)";
  ctx.lineWidth = 1;
  ctx.strokeRect(barX, bary, barW, barH);

  ctx.textAlign = "center";
  ctx.font = "bold 9px Courier New";
  ctx.fillStyle = "#ffcc88";
  ctx.fillText("NAVE CHEFE", bossShip.x, bary + barH + 12);
  ctx.restore();

  // Boss mini orbital targets
  for (let i = 0; i < bossShip.optionShips.length; i++) {
    const os = bossShip.optionShips[i];
    if (!os.alive) continue;
    const or2 = 21.6; // E_RAD*0.72
    ctx.save();
    ctx.translate(os.x, os.y);
    ctx.rotate(os.angle);
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = "#ff6600";
    ctx.beginPath();
    ctx.arc(0, 0, or2 + 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = "#5a0a00";
    ctx.strokeStyle = "#ff5500";
    ctx.lineWidth = 1.5;
    ctx.shadowColor = "#ff3300";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.ellipse(0, 2, or2, or2 * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#7a1500";
    ctx.strokeStyle = "#ff5533";
    ctx.beginPath();
    ctx.ellipse(0, 0, or2 * 0.58, or2 * 0.44, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();

    drawBadge(ctx, os.x, os.y - or2 - 10, os.word, 1);
  }
}

/**
 * Draws miniature F-15 fighter plane vector for select screen
 */
export function drawMiniF15(ctx: CanvasRenderingContext2D, width: number, height: number, glowColor: string, locked: boolean) {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  if (locked) {
    ctx.filter = "grayscale(1) brightness(0.3)";
  }
  ctx.translate(width / 2, height * 0.68);
  ctx.scale(0.78, 0.78);

  ctx.fillStyle = "#243242";
  ctx.strokeStyle = "#3a5264";
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.rect(-10, 8, 7, 12); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.rect(3, 8, 7, 12); ctx.fill(); ctx.stroke();

  const eg = ctx.createLinearGradient(0, 18, 0, 28);
  eg.addColorStop(0, "rgba(110,200,255,0.65)");
  eg.addColorStop(1, "rgba(80,160,255,0)");
  ctx.fillStyle = eg;
  ctx.beginPath(); ctx.moveTo(-10, 18); ctx.lineTo(-6.5, 28); ctx.lineTo(-3, 18); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(3, 18); ctx.lineTo(6.5, 28); ctx.lineTo(10, 18); ctx.closePath(); ctx.fill();

  const wg = ctx.createLinearGradient(0, -2, 34, 14);
  wg.addColorStop(0, "#7090a8");
  wg.addColorStop(1, "#3a5a70");
  ctx.fillStyle = wg;
  ctx.strokeStyle = "#80aac0";
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(8, -2); ctx.lineTo(36, 13); ctx.lineTo(30, 21); ctx.lineTo(8, 15); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(-36, 13); ctx.lineTo(-30, 21); ctx.lineTo(-8, 15); ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.fillStyle = "#4a6878";
  ctx.strokeStyle = "#6a8898";
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(6, 12); ctx.lineTo(22, 20); ctx.lineTo(18, 26); ctx.lineTo(5, 18); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-6, 12); ctx.lineTo(-22, 20); ctx.lineTo(-18, 26); ctx.lineTo(-5, 18); ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.fillStyle = "#3a5870";
  ctx.strokeStyle = "#5a788a";
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(5, 4); ctx.lineTo(8, -10); ctx.lineTo(9, 4); ctx.lineTo(6, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(-8, -10); ctx.lineTo(-9, 4); ctx.lineTo(-6, 14); ctx.closePath(); ctx.fill(); ctx.stroke();

  const bg = ctx.createLinearGradient(-8, -34, 8, 18);
  bg.addColorStop(0, "#c0d0dc");
  bg.addColorStop(0.3, "#8aacbc");
  bg.addColorStop(0.7, "#5a7a8c");
  bg.addColorStop(1, "#3a5a6c");
  ctx.fillStyle = bg;
  ctx.strokeStyle = "#9abccc";
  ctx.lineWidth = 1;
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(0, -36); ctx.bezierCurveTo(3, -24, 7, -10, 8, 2);
  ctx.lineTo(8, 14); ctx.bezierCurveTo(5, 18, -5, 18, -8, 14);
  ctx.lineTo(-8, 2); ctx.bezierCurveTo(-7, -10, -3, -24, 0, -36);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = "#182028";
  ctx.beginPath(); ctx.moveTo(0, -36);
  ctx.bezierCurveTo(2.5, -28, 5, -22, 5, -18);
  ctx.bezierCurveTo(0, -19, -5, -19, -5, -18);
  ctx.bezierCurveTo(-5, -22, -2.5, -28, 0, -36); ctx.fill();

  ctx.fillStyle = "rgba(130, 215, 255, 0.72)";
  ctx.strokeStyle = "rgba(200, 240, 255, 0.9)";
  ctx.lineWidth = 0.9;
  ctx.shadowColor = "rgba(80, 200, 255, 0.4)";
  ctx.shadowBlur = 5;
  ctx.beginPath(); ctx.ellipse(0, -19, 4.5, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = "rgba(255, 255, 255, 0.48)";
  ctx.beginPath(); ctx.ellipse(-1.5, -23, 1.4, 3, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
