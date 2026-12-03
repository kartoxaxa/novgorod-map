import { handleRag } from '../functions/api/rag.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/rag' || url.pathname === '/api/rag/') {
      return handleRag(request, env);
    }

    return Response.redirect('https://kartoxaxa.github.io/novgorod-map/', 302);
  }
};
