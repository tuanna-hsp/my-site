import { formatTime, SaveData } from "./save";
import { drawPlayer, drawRelicIcon } from "./sprites";
import { RELIC_IDS } from "./temple-map";
import { drawBay, drawScenery, makeCanvas } from "./tokyo-scenery";

/** A 1200x630 postcard: Fuji at dusk, plus the player's results if there are any. */
export function renderPostcard(save: SaveData | null): HTMLCanvasElement {
  const [card, ctx] = makeCanvas(1200, 630);
  const font = (px: number) => `${px}px "Press Start 2P", "Courier New", monospace`;
  ctx.save();
  ctx.scale(2, 2);
  const camX = 1490;
  ctx.translate(-camX, -64);
  drawScenery(ctx, { camX, viewW: 600, progress: 0.42, time: 12, trainX: 250 });
  drawBay(ctx, 12);
  ctx.fillStyle = "#9a7288";
  ctx.fillRect(camX, 366, 600, 20);
  ctx.fillStyle = "#d9a08f";
  ctx.fillRect(camX, 366, 600, 4);
  drawPlayer(
    ctx,
    {
      x: camX + 300, y: 362, facing: "up", walkFrame: 0, walkTimer: 0, moving: false,
      invulnTimer: 0, path: [], dashTimer: 0, dashCooldown: 0, dashX: 0, dashY: 0,
    },
    true,
    0
  );
  ctx.restore();

  const label = (text: string, x: number, y: number, px: number, color: string) => {
    ctx.font = font(px);
    ctx.textBaseline = "top";
    ctx.fillStyle = "#1a0f33";
    ctx.fillText(text, x + 4, y + 4);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  };
  label("ANH TUAN", 56, 56, 52, "#fff4e0");
  label("Temple to Tokyo", 58, 128, 20, "#ffd9a8");
  if (save && save.best !== null) {
    label(formatTime(save.best), 56, 186, 40, "#ffe27a");
    RELIC_IDS.forEach((id, i) => {
      ctx.globalAlpha = save.relics.includes(id) ? 1 : 0.2;
      drawRelicIcon(ctx, id, 58 + i * 62, 252, 5);
    });
    ctx.globalAlpha = 1;
    label("Can you beat it?  tuanna.dev", 58, 550, 18, "#fff4e0");
  }
  return card;
}
