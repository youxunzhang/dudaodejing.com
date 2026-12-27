"""Generate cached Mandarin clips with edge-tts==7.4.2 when game text changes."""

import asyncio
import json
from pathlib import Path
import subprocess
import sys

import edge_tts

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'src/assets/yinian-voice'

CATALOG = """
import { readFileSync } from 'node:fs';
import { storybook } from './src/data/yinian.ts';
import { buildNarration } from './src/data/yinian-narration.ts';
const read = path => readFileSync(path, 'utf8');
const { levels } = storybook(read('src/data/yinian-stories.txt'), read('public/audio/daodejing-xiaoxiao.srt'));
console.log(JSON.stringify([...buildNarration(levels).clips]));
"""


def valid_mp3(data):
    # Edge returns raw MPEG-2 Layer III mono frames at 24 kHz and 48 kbps.
    # An independent first frame lets the build concatenate clips without re-encoding.
    return (
        len(data) >= 1440
        and len(data) % 144 == 0
        and data[4] == 0
        and all(data[offset:offset + 3] == b'\xff\xf3\x64' for offset in range(0, len(data), 144))
    )


async def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    catalog = json.loads(subprocess.check_output(
        ['node', '--experimental-strip-types', '--input-type=module', '--eval', CATALOG],
        cwd=ROOT, encoding='utf-8',
    ))
    pending = asyncio.Queue()
    for clip_id, line in catalog:
        path = OUTPUT / (clip_id + '.mp3')
        if not path.exists() or not valid_mp3(path.read_bytes()):
            pending.put_nowait((path, line))

    total = pending.qsize()
    print(f'{len(catalog)} unique clips, {total} to generate.', flush=True)
    completed = 0
    failures = []

    async def worker():
        nonlocal completed
        while not pending.empty():
            path, line = pending.get_nowait()
            temp = path.with_suffix('.tmp')
            for retry in range(4):
                try:
                    await edge_tts.Communicate(
                        line, 'zh-CN-XiaoxiaoNeural', rate='-12%', connect_timeout=10, receive_timeout=20,
                    ).save(str(temp))
                    if not valid_mp3(temp.read_bytes()):
                        raise ValueError('Unexpected MP3 frame layout')
                    temp.replace(path)
                    completed += 1
                    if completed % 25 == 0 or completed == total:
                        print(f'{completed}/{total}', flush=True)
                    break
                except Exception as error:
                    temp.unlink(missing_ok=True)
                    if retry == 3:
                        failures.append((path.name, str(error)))
                    else:
                        await asyncio.sleep(2 ** retry)

    await asyncio.gather(*(worker() for _ in range(6)))
    for filename, error in failures:
        print(f'{filename}: {error}', file=sys.stderr)
    return 1 if failures else 0


if __name__ == '__main__':
    raise SystemExit(asyncio.run(main()))
