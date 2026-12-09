import { arcadeText } from '../config/arcade-language.js';
import { ARCADE_THEME } from '../config/arcade-theme.js';

const VISIBLE_ROWS = 3;
const ROW_HEIGHT = 64;
const LIST_TOP = 130;
const INSET = 32;

function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const characters = Array.from(text);
  while (ctx.measureText(`${characters.join('')}…`).width > maxWidth && characters.length) {
    characters.pop();
  }
  return `${characters.join('').trimEnd()}…`;
}

export function renderGameMenu(ctx, { width, height }, games, selectedIndex) {
  const center = width / 2;
  const contentWidth = width - INSET * 2;
  const visibleCount = Math.min(games.length, VISIBLE_ROWS);
  const scrollable = games.length > visibleCount;
  const maxStart = games.length - visibleCount;
  const firstIndex = Math.min(Math.max(0, selectedIndex - 1), maxStart);
  const selected = games[selectedIndex];
  const font = arcadeText('"Courier New", monospace', 'Arial, sans-serif');
  const digits = Math.max(2, String(games.length).length);
  const formatPosition = (value) => String(value).padStart(digits, '0');

  ctx.save();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  ctx.fillStyle = ARCADE_THEME.background;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = ARCADE_THEME.scanlines;
  for (let y = 0; y < height; y += 4) ctx.fillRect(0, y, width, 2);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = ARCADE_THEME.accent;
  ctx.font = `bold 36px ${font}`;
  ctx.fillText(arcadeText('SELECT GAME', 'CHỌN TRÒ CHƠI'), center, 53);
  ctx.font = 'bold 16px "Courier New", monospace';
  ctx.globalAlpha = 0.45;
  ctx.fillText('- - - - - - - - - - -', center, 83);

  ctx.font = `bold 15px ${font}`;
  ctx.textAlign = 'left';
  ctx.globalAlpha = 0.85;
  ctx.fillText(arcadeText('GAME SELECT', 'DANH SÁCH GAME'), INSET, 108);
  ctx.textAlign = 'right';
  ctx.globalAlpha = 1;
  ctx.fillText(`${formatPosition(selected ? selectedIndex + 1 : 0)}/${formatPosition(games.length)}`, width - INSET, 108);

  const rowWidth = scrollable ? contentWidth - 14 : contentWidth;
  ctx.textAlign = 'center';
  ctx.font = 'bold 23px "Courier New", monospace';
  games.slice(firstIndex, firstIndex + visibleCount).forEach((game, rowIndex) => {
    const rowY = LIST_TOP + rowIndex * ROW_HEIGHT;
    const active = firstIndex + rowIndex === selectedIndex;
    const label = game.name.toUpperCase();
    ctx.fillStyle = ARCADE_THEME.accent;
    if (active) {
      ctx.globalAlpha = 0.12;
      ctx.fillRect(INSET, rowY, rowWidth, ROW_HEIGHT - 4);
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = ARCADE_THEME.accent;
      ctx.strokeRect(INSET + 0.5, rowY + 0.5, rowWidth - 1, ROW_HEIGHT - 5);
      ctx.fillStyle = '#ffffff';
      ctx.shadowBlur = 8;
      ctx.shadowColor = ARCADE_THEME.accent;
    }
    ctx.globalAlpha = active ? 1 : 0.8;
    const markerWidth = active ? ctx.measureText('>  <').width : 0;
    const name = fitText(ctx, label, rowWidth - 24 - markerWidth);
    ctx.fillText(active ? `> ${name} <` : name, INSET + rowWidth / 2, rowY + (ROW_HEIGHT - 4) / 2);
    ctx.shadowBlur = 0;
  });

  ctx.fillStyle = ARCADE_THEME.accent;
  if (scrollable) {
    const trackHeight = VISIBLE_ROWS * ROW_HEIGHT - 4;
    const thumbHeight = Math.max(14, trackHeight * visibleCount / games.length);
    const thumbOffset = (trackHeight - thumbHeight) * firstIndex / maxStart;
    const trackX = width - INSET - 4;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(trackX, LIST_TOP, 4, trackHeight);
    ctx.globalAlpha = 1;
    ctx.fillRect(trackX, LIST_TOP + thumbOffset, 4, thumbHeight);
  }

  ctx.globalAlpha = 1;
  ctx.fillStyle = ARCADE_THEME.secondaryText;
  if (!visibleCount) {
    ctx.font = `19px ${font}`;
    ctx.fillText(arcadeText('No games available.', 'Chưa có trò chơi.'), center, LIST_TOP + VISIBLE_ROWS * ROW_HEIGHT / 2);
  }

  ctx.font = `bold 19px ${font}`;
  ctx.fillText(arcadeText('↑ ↓ SELECT  ·  SPACE PLAY', '↑ ↓ CHỌN  ·  SPACE CHƠI'), center, 365);
  ctx.font = `17px ${font}`;
  ctx.fillText(arcadeText('ESC BACK', 'ESC QUAY LẠI'), center, 392);

  ctx.fillStyle = ARCADE_THEME.accent;
  ctx.globalAlpha = 0.4;
  ctx.fillRect(INSET, 428, contentWidth, 1);
  ctx.globalAlpha = 1;
  ctx.font = 'bold 19px "Courier New", monospace';
  ctx.fillText('BUILT BY TRUNG', center, 451);
  ctx.globalAlpha = 0.82;
  ctx.font = '16px "Courier New", monospace';
  ctx.fillText('NO COINS. JUST SKILL.', center, 476);
  ctx.restore();
}
