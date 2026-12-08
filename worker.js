export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/audio/')) return serveAudio(request, env);
    return env.ASSETS.fetch(request);
  },
};

const serveAudio = async (request, env) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }

  const asset = await env.ASSETS.fetch(new Request(new URL(request.url), { method: 'GET' }));
  if (!asset.ok) return asset;

  const bytes = new Uint8Array(await asset.arrayBuffer());
  const size = bytes.byteLength;
  const headers = new Headers();
  headers.set('Content-Type', asset.headers.get('Content-Type') ?? 'audio/mpeg');
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  const etag = asset.headers.get('ETag');
  if (etag) headers.set('ETag', etag);

  const parsed = parseRange(request.headers.get('Range'), size);
  if (!parsed) {
    headers.set('Content-Length', String(size));
    return new Response(request.method === 'HEAD' ? null : bytes, { status: 200, headers });
  }
  if (parsed.unsatisfiable) {
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }

  headers.set('Content-Range', `bytes ${parsed.start}-${parsed.end}/${size}`);
  headers.set('Content-Length', String(parsed.end - parsed.start + 1));
  const body = request.method === 'HEAD' ? null : bytes.subarray(parsed.start, parsed.end + 1);
  return new Response(body, { status: 206, headers });
};

const parseRange = (header, size) => {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return null;

  let start;
  let end;
  if (match[1] === '') {
    const suffix = Number(match[2]);
    if (!Number.isFinite(suffix)) return null;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= size || start > end) {
    return { unsatisfiable: true };
  }
  return { start, end };
};
