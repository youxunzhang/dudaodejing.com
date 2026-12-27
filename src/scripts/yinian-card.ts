import type { Storybook } from '../data/yinian';

// Render locally so saving a card never sends a child's name or choices to a server.
export async function drawCard(level: Storybook['levels'][number], outcomes: string[]) {
  const paper = document.createElement('canvas');
  paper.width = 900;
  paper.height = 1390;
  const ctx = paper.getContext('2d')!;
  const image = new Image();
  image.src = '/yinian/sheet' + Math.floor(level.art / 4) + '.webp';
  await Promise.all([image.decode(), document.fonts.ready]);
  const w = image.naturalWidth / 2, h = image.naturalHeight / 4;
  ctx.fillStyle = '#fff8e9';
  ctx.fillRect(0, 0, 900, 1390);
  ctx.drawImage(image, 3, (level.art % 4)*h + 3, w - 6, h - 6, 0, 0, 900, 600);
  ctx.strokeStyle = '#bb9450';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 852, 1342);
  ctx.fillStyle = '#ac3823';
  ctx.fillRect(372, 538, 156, 100);
  ctx.fillStyle = 'white';
  ctx.textAlign = 'center';
  const type = (size: number, text: string, y: number, brush = false) => {
    ctx.font = size + 'px ' + (brush ? 'Ink, ' : '') + 'KaiTi, STKaiti, "Songti SC", serif';
    ctx.fillText(text, 450, y, 790);
  };
  type(59, level.stamp, 610);
  ctx.fillStyle = '#143f36';
  type(38, '第' + level.label + '境 · ' + level.title, 710);
  type(39, outcomes[0], 790);
  type(39, outcomes[1], 851);
  type(60, level.quote, 957);
  type(28, '——《道德经》第' + level.label + '章', 1013);
  let row = '', y = 1100;
  for (const c of level.lesson) {
    if (row.length >= 17 && !/[。！？，]/.test(c)) { type(40,row,y); row=''; y+=56; }
    row += c;
  }
  type(40,row,y);
  type(54, '一念之间', 1250,true);
  type(28, 'dudaodejing.com/zh/yinian/#story-' + level.n, 1312);
  return paper.toDataURL('image/png');
}
