export default {
  async fetch(req, env) {
    const url = new URL(req.url);

    if (url.pathname === "/upload" && req.method === "POST") {
      const auth = req.headers.get("Authorization");
      if (auth !== `Bearer ${env.WRITE_TOKEN}`) {
        return new Response("forbidden", { status: 403 });
      }
      const body = await req.json(); // { briefing: {...}, screen: {...} }
      await env.KRX_DATA.put("briefing", JSON.stringify(body.briefing));
      await env.KRX_DATA.put("screen", JSON.stringify(body.screen));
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
