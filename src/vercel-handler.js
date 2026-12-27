// Use the same validated algorithm/API as the Node and Worker deployments.
import { handleApi, MAX_BODY } from './api.js';

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
  });
}

async function parseBody(request) {
  if (Number(request.headers.get('content-length') || 0) > MAX_BODY)
    return {error: json({error:'Request too large.'}, 413)};
  const reader = request.body?.getReader();
  const chunks = [];
  let total = 0;
  if (reader) {
    while (true) {
      const {value,done} = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY) {
        await reader.cancel();
        return {error: json({error:'Request too large.'}, 413)};
      }
      chunks.push(value);
    }
  }
  try { return {body: JSON.parse(Buffer.concat(chunks).toString('utf8'))}; }
  catch { return {error:json({error:'Invalid JSON.'},400)}; }
}

export function vercelHandler(path, benchmarkData = null) {
  return async request => {
    try {
      let body = null;
      if (request.method === 'POST') {
        const result = await parseBody(request);
        if (result.error) return result.error;
        body = result.body;
      }
      const result = handleApi(request.method,path,body,benchmarkData);
      return json(result.body,result.status);
    } catch {
      return json({error:'Internal server error.'},500);
    }
  };
}
