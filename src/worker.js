import { handleRag } from '../functions/api/rag.js';

const SITE = 'https://kartoxaxa.github.io/novgorod-map/';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/rag' || url.pathname === '/api/rag/') {
      return handleRag(request, env);
    }

    const path = url.pathname.replace(/^\/+/, '');
    return Response.redirect(SITE + path + url.search, 302);
  }
};
