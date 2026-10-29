/**
 * Static host for the built game.
 *
 * Everything the game needs is in `dist/`: one HTML page, one bundle, the
 * fonts and the icons. The Worker only hands requests to the asset binding,
 * with an index.html fallback so a deep link still boots the game.
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const res = await env.ASSETS.fetch(request);
    if (res.status !== 404 || request.method !== "GET") return res;
    // a client-side route that is not an asset: serve the game shell
    if (url.pathname.includes(".")) return res;
    return env.ASSETS.fetch(new Request(new URL("/index.html", url), request));
  },
};
