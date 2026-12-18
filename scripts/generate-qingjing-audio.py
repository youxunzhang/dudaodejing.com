"""Generate the site's Qingjing Jing narration from its displayed text (edge-tts)."""
import asyncio
import json
from pathlib import Path
import edge_tts

ROOT = Path(__file__).resolve().parents[1]

async def main():
    data = json.loads((ROOT / 'src/data/qingjing-jing.json').read_text(encoding='utf-8'))
    text = '\n\n'.join(section['text'] for section in data['sections'])
    target = ROOT / 'public/audio/qingjing-jing-xiaoxiao.mp3'
    temporary = target.with_suffix('.tmp.mp3')
    await edge_tts.Communicate(text, 'zh-CN-XiaoxiaoNeural', rate='-20%').save(str(temporary))
    if temporary.stat().st_size < 10000:
        raise RuntimeError('Generated narration is unexpectedly small')
    temporary.replace(target)
    print(f'Generated {len(text)} characters; {target.stat().st_size} audio bytes.')

if __name__ == '__main__':
    asyncio.run(main())
