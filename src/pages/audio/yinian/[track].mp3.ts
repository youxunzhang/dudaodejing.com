import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { APIRoute } from 'astro';
import { storybook } from '../../../data/yinian';
import { buildNarration } from '../../../data/yinian-narration';
import stories from '../../../data/yinian-stories.txt?raw';
import subtitles from '../../../../public/audio/daodejing-xiaoxiao.srt?raw';

export function getStaticPaths() {
  const { levels } = storybook(stories, subtitles);
  return Array.from(buildNarration(levels).tracks, ([track, clips]) => ({
    params: { track },
    props: { clips },
  }));
}

export const GET: APIRoute = async ({ props }) => {
  const clips: string[] = props.clips;
  // Each stored clip consists of complete, independent MPEG frames with the same encoding.
  const audio = Buffer.concat(await Promise.all(clips.map(id =>
    readFile(resolve('src/assets/yinian-voice', id + '.mp3')),
  )));
  return new Response(new Uint8Array(audio), { headers: { 'Content-Type': 'audio/mpeg' } });
};
