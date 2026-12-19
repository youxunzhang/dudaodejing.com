import type { APIRoute } from 'astro';
import QRCode from 'qrcode';
import sharp from 'sharp';
import { chapters, type TaoChapter } from '../../../data/chapters';

export function getStaticPaths() {
  return chapters.map((chapter) => ({ params: { slug: chapter.slug }, props: { chapter } }));
}

function escapeXml(value: string) {
  return value.replace(/[<>&"']/g, (character) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;'
  })[character] || character);
}

function wrapLines(value: string, maxCharacters: number, maxLines: number) {
  const words = value.trim().split(/\s+/);
  const lines: string[] = [];

  for (const word of words) {
    const current = lines.at(-1);
    if (!current || current.length + word.length + 1 > maxCharacters) lines.push(word);
    else lines[lines.length - 1] = `${current} ${word}`;
  }

  if (lines.length <= maxLines) return lines;
  const visible = lines.slice(0, maxLines);
  visible[maxLines - 1] = `${visible[maxLines - 1].replace(/[.,;:]$/, '')}…`;
  return visible;
}

function textLines(lines: string[], x: number, y: number, lineHeight: number, className: string) {
  return lines.map((line, index) =>
    `<text x="${x}" y="${y + index * lineHeight}" class="${className}">${escapeXml(line)}</text>`
  ).join('');
}

export const GET: APIRoute = async ({ props }) => {
  const chapter = props.chapter as TaoChapter;
  const chapterNumber = String(chapter.number).padStart(2, '0');
  const chapterUrl = `https://dudaodejing.com/tao-te-ching/${chapter.slug}/?ref=card`;
  const titleLines = wrapLines(chapter.title, 24, 2);
  const quoteLines = wrapLines(chapter.shareQuote, 27, 4);
  const qrSvg = await QRCode.toString(chapterUrl, {
    type: 'svg', errorCorrectionLevel: 'M', margin: 0,
    color: { dark: '#252824', light: '#f5f1e8' }
  });
  const qrMarkup = qrSvg.replace('<svg ', '<svg x="1004" y="424" width="112" height="112" ');
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
      <rect width="1200" height="630" fill="#f5f1e8"/>
      <rect width="15" height="630" fill="#a13e32"/>
      <circle cx="1110" cy="90" r="215" fill="none" stroke="#d6cfc0" stroke-width="2"/>
      <circle cx="1110" cy="90" r="155" fill="none" stroke="#e6dfd2" stroke-width="1"/>
      <text x="600" y="360" text-anchor="middle" transform="rotate(-17 600 315)" fill="#a13e32" opacity="0.055" font-family="Arial, sans-serif" font-size="92" font-weight="700" letter-spacing="12">READTAO.COM</text>
      <style>
        .label { font: 700 18px Arial, sans-serif; letter-spacing: 4px; fill: #a13e32; }
        .brand { font: 700 21px Arial, sans-serif; letter-spacing: 1px; fill: #252824; }
        .number { font: 400 148px Georgia, serif; fill: #252824; }
        .title { font: italic 48px Georgia, serif; fill: #a13e32; }
        .quote { font: 400 28px Georgia, serif; fill: #252824; }
        .footer { font: 600 17px Arial, sans-serif; letter-spacing: 2px; fill: #6c7069; }
        .scan { font: 700 11px Arial, sans-serif; letter-spacing: 2px; fill: #6c7069; }
      </style>
      <text x="80" y="72" class="label">TAO TE CHING · THE COMPLETE TEXT</text>
      <text x="1120" y="72" text-anchor="end" class="brand">READ TAO</text>
      <text x="78" y="262" class="number">${chapterNumber}</text>
      ${textLines(titleLines, 86, 342, 58, 'title')}
      <line x1="655" y1="162" x2="655" y2="468" stroke="#a13e32" stroke-width="4"/>
      <text x="700" y="195" class="label">A REFLECTION</text>
      ${textLines(quoteLines, 700, 255, 42, 'quote')}
      <text x="1060" y="414" text-anchor="middle" class="scan">SCAN TO READ</text>
      ${qrMarkup}
      <line x1="80" y1="542" x2="1120" y2="542" stroke="#d6cfc0" stroke-width="2"/>
      <text x="80" y="585" class="footer">CHAPTER ${chapterNumber} OF 81</text>
      <text x="1120" y="585" text-anchor="end" class="footer">READTAO.COM</text>
    </svg>`;

  const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable'
    }
  });
};
