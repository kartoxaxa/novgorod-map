import { handleRag } from '../functions/api/rag.js';

const SITE = 'https://kartoxaxa.github.io/novgorod-map';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/rag' || url.pathname === '/api/rag/') {
      return handleRag(request, env);
    }

    const target = new URL(url.pathname + url.search, SITE);
    return Response.redirect(target.toString(), 302);
  }
};
