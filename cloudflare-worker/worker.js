export default {
  async fetch(req, env) {
    const url = new URL(req.url);

    if (url.pathname === "/upload" && req.method === "POST") {
      const auth = req.headers.get("Authorization");
      if (auth !== `Bearer ${env.WRITE_TOKEN}`) {
        return new Response("forbidden", { status: 403 });
      }
      const body = await req.json(); // { briefing: {...}, screen: {...}, portfolio: {...} }
      const kstDate = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
      for (const [key, val] of Object.entries(body)) {
        if (val === undefined) continue;
        const json = JSON.stringify(val);
        await env.KRX_DATA.put(key, json);           // 최신값(덮어쓰기)
        await env.KRX_DATA.put(`${key}:${kstDate}`, json); // 날짜별 누적
      }
      return new Response("ok");
    }

    if (url.pathname === "/data" && req.method === "GET") {
      if (url.searchParams.get("key") !== env.READ_TOKEN) {
        return new Response("not found", { status: 404 }); // 403 대신 404 — 존재 자체 숨김
      }
      const file = url.searchParams.get("file"); // "briefing" | "screen"
      const data = await env.KRX_DATA.get(file);
      if (!data) return new Response("not found", { status: 404 });
      return new Response(data, { headers: { "content-type": "application/json" } });
    }

    return new Response("not found", { status: 404 });
  },
};
