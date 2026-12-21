interface AssetBinding { fetch(request: Request): Promise<Response>; }

// Workers Static Assets currently returns full files for Range requests. Media
// players need real 206 responses to seek before downloading the whole MP3.
export async function serveAudio(request: Request, assets: AssetBinding): Promise<Response> {
  const assetRequest = new Request(request);
  assetRequest.headers.delete('range');
  assetRequest.headers.delete('if-range');
  const response = await assets.fetch(assetRequest);
  if (response.status !== 200) return response;
  const headers = new Headers(response.headers);
  headers.set('Accept-Ranges', 'bytes');
  const full = () => new Response(request.method === 'HEAD' ? null : response.body, { status: 200, headers });
  const range = request.headers.get('range');
  if (request.method !== 'GET' || !range) return full();

  const ifRange = request.headers.get('if-range');
  if (ifRange) {
    const etag = headers.get('etag');
    const modified = Date.parse(headers.get('last-modified') || '');
    const matches = ifRange.startsWith('"') ? ifRange === etag : Number.isFinite(modified) && Date.parse(ifRange) >= modified;
    if (!matches) return full();
  }
  // Multipart and malformed ranges may be ignored with a normal full response.
  const match = range.trim().match(/^bytes=(\d*)-(\d*)$/i);
  if (!match || (!match[1] && !match[2])) return full();

  const lengthHeader = headers.get('content-length');
  let length = lengthHeader === null ? NaN : Number(lengthHeader);
  let buffered: ArrayBuffer | undefined;
  if (!Number.isSafeInteger(length) || length < 0) {
    buffered = await response.arrayBuffer();
    length = buffered.byteLength;
  }
  const suffix = !match[1];
  const start = suffix ? Math.max(0, length - Number(match[2])) : Number(match[1]);
  const end = suffix || !match[2] ? length - 1 : Math.min(Number(match[2]), length - 1);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= length || start > end || (suffix && Number(match[2]) === 0)) {
    if (response.body && !buffered) await response.body.cancel();
    headers.set('Content-Range', `bytes */${length}`);
    headers.set('Content-Length', '0');
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${length}`);
  headers.set('Content-Length', String(end - start + 1));
  if (buffered) return new Response(buffered.slice(start, end + 1), { status: 206, headers });
  if (!response.body) return full();

  // Stream only the requested span, rather than holding the full recording in
  // Worker memory. Stop reading as soon as the requested range is complete.
  const reader = response.body.getReader();
  let offset = 0;
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) { controller.error(new Error('Audio asset ended before the requested range')); return; }
          const from = Math.max(0, start - offset);
          const to = Math.min(value.byteLength, end + 1 - offset);
          offset += value.byteLength;
          if (to > from) controller.enqueue(value.subarray(from, to));
          if (offset > end) { controller.close(); await reader.cancel(); return; }
          if (to > from) return;
        }
      } catch (error) { controller.error(error); }
    },
    cancel(reason) { return reader.cancel(reason); },
  });
  return new Response(body, { status: 206, headers });
}
