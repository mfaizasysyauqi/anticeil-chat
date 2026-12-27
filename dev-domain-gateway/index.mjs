const UPSTREAM = 'https://dev-app.anticeil.com';
const PUBLIC = 'https://dev.anticeil.com';

export default {
  async fetch(request) {
    const incoming = new URL(request.url);
    const target = new URL(UPSTREAM);
    target.pathname = incoming.pathname;
    target.search = incoming.search;
    const response = await fetch(new Request(target, request), { redirect: 'manual' });
    const location = response.headers.get('Location');
    if (location && response.status >= 300 && response.status < 400) {
      const destination = new URL(location, UPSTREAM);
      if (destination.origin === UPSTREAM) {
        const headers = new Headers(response.headers);
        headers.set('Location', PUBLIC + destination.pathname + destination.search + destination.hash);
        return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
      }
    }
    return response;
  },
};

