import { handleRag } from '../functions/api/rag.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/api/rag' || url.pathname === '/api/rag/') {
      return handleRag(request, env);
    }

    return env.ASSETS.fetch(request);
  }
};
