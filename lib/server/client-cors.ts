import { HttpError } from './authorization';
export const desktopClientOrigin = 'ahsan://app';
export function clientOrigin(request: Request) { const origin = request.headers.get('origin'); if (origin && origin !== desktopClientOrigin && origin !== new URL(request.url).origin)
    throw new HttpError('This origin cannot access app connections.', 403); }
export function clientResponse(request: Request, response: Response) {
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'private, no-store');
    headers.set('Vary', 'Origin');
    if (request.headers.get('origin') === desktopClientOrigin) {
        headers.set('Access-Control-Allow-Origin', desktopClientOrigin);
        headers.set('Access-Control-Allow-Headers', 'Authorization,Content-Type,Accept,Range');
        headers.set('Access-Control-Allow-Methods', 'GET,HEAD,POST,OPTIONS');
        headers.set('Access-Control-Expose-Headers', 'Content-Range,Accept-Ranges,X-Stream-Media-Error');
    }
    return new Response(response.body, { status: response.status, headers });
}
