export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/chat' && !url.pathname.startsWith('/chat/')) {
      return new Response('Not found', { status: 404 });
    }
    url.pathname = url.pathname.slice('/chat'.length) || '/';
    const assetRequest = new Request(url, request);
    const response = await env.ASSETS.fetch(assetRequest);
    if (response.status !== 404 || request.method !== 'GET' ||
        !request.headers.get('Accept')?.includes('text/html')) return response;
    return env.ASSETS.fetch(new Request(new URL('/index.html', url), request));
  },
};
