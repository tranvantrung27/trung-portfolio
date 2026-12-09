import { arcadeText } from '../../config/arcade-language.js';

export const BOSS_DECISIONS = {
  3: {
    sound: 'RADIO_LOG',
    title: 'FIREWALL LOG RECOVERED',
    lines: ['I sealed Sector 04 from the inside.', 'Whatever answers next is not me.'],
    choices: [
      { id: 'repair', title: 'REPAIR CORE', detail: '+1 heart, or a shield at full health' },
      { id: 'charge', title: 'CHARGE EMP', detail: '+35% EMP. Excess carries to next use' },
    ],
  },
  6: {
    sound: 'DECODE_LOG',
    title: 'HYDRA RECORD DECODED',
    lines: ['Overlord was built to protect us.', 'Now it sees every pilot as a threat.'],
    choices: [
      { id: 'shield', title: 'RAISE SHIELD', detail: 'Absorb the next hit' },
      { id: 'overdrive', title: 'ENGAGE OVERDRIVE', detail: '8 seconds of rapid fire in Wave 7' },
    ],
  },
  9: {
    sound: 'SERVER_TRANSMISSION',
    title: 'CENTRAL SERVER SECURED',
    lines: ['Sector 04 is back online.', 'The breach has spread to other sectors.'],
    choices: [
      { id: 'extract', title: 'EXTRACT', detail: 'Finish this run and submit your score' },
      { id: 'endless', title: 'ENDLESS OVERDRIVE', detail: 'Continue this run into Wave 10' },
    ],
  },
};

const VI_DECISIONS = {
  3: {
    title: 'TÌM THẤY NHẬT KÝ FIREWALL',
    lines: ['Tôi đã khóa Khu 04 từ bên trong.', 'Kẻ trả lời tiếp theo không phải tôi.'],
    choices: [
      ['SỬA LÕI', '+1 tim. Đầy tim thì nhận khiên.'],
      ['NẠP EMP', '+35% EMP. Phần dư dành cho lượt sau.'],
    ],
  },
  6: {
    title: 'ĐÃ GIẢI MÃ HỒ SƠ HYDRA',
    lines: ['Overlord được tạo ra để bảo vệ chúng ta.', 'Giờ nó coi mọi phi công là mối đe dọa.'],
    choices: [
      ['BẬT KHIÊN', 'Chặn một đòn tiếp theo'],
      ['BẮN NHANH', 'Bắn nhanh 8 giây ở Đợt 7'],
    ],
  },
  9: {
    title: 'ĐÃ GIẢI CỨU MÁY CHỦ',
    lines: ['Khu 04 đã hoạt động trở lại.', 'Virus đã lan sang các khu vực khác.'],
    choices: [
      ['RÚT LUI', 'Kết thúc lượt và ghi điểm'],
      ['CHƠI VÔ TẬN', 'Tiếp tục lượt chơi từ Đợt 10'],
    ],
  },
};

export function renderBossDecision(ctx, decision, selected, width, score, wave) {
  const translation = arcadeText(null, VI_DECISIONS[wave]);
  const left = 32;
  const contentWidth = width - left * 2;
  ctx.fillStyle = '#0a1524';
  ctx.fillRect(15, 61, width - 30, 398);
  ctx.strokeStyle = '#315266';
  ctx.strokeRect(left, 87, contentWidth, 339);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#76eade';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`${arcadeText('TRANSMISSION / WAVE', 'TÍN HIỆU / ĐỢT')} ${wave}`, 52, 121);
  ctx.fillStyle = '#edfaff';
  ctx.font = 'bold 23px monospace';
  ctx.fillText(translation?.title ?? decision.title, 52, 160, contentWidth - 40);
  ctx.fillStyle = '#b5ccdc';
  ctx.font = '17px monospace';
  (translation?.lines ?? decision.lines).forEach((line, index) =>
    ctx.fillText(line, 52, 195 + index * 26, contentWidth - 40));

  if (wave === 9) {
    ctx.fillStyle = '#76eade';
    ctx.fillText(`${arcadeText('SCORE', 'ĐIỂM')} ${String(score).padStart(6, '0')}`, 52, 249);
  }

  decision.choices.forEach((choice, index) => {
    const active = index === selected;
    const y = 268 + index * 64;
    ctx.fillStyle = active ? '#183e49' : '#112237';
    ctx.fillRect(49, y, width - 98, 55);
    if (active) {
      ctx.fillStyle = '#76eade';
      ctx.fillRect(49, y, 4, 55);
    }
    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = active ? '#76eade' : '#edfaff';
    const [title, detail] = translation?.choices[index] ?? [choice.title, choice.detail];
    ctx.fillText(`${active ? '>' : ' '} ${title}`, 63, y + 23, width - 132);
    ctx.font = '15px monospace';
    ctx.fillStyle = '#b5ccdc';
    ctx.fillText(detail, 81, y + 44, width - 148);
  });
}
