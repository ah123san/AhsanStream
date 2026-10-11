import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getAccess } from '@/lib/server/access';
import { HttpError, sameOrigin, responseError } from '@/lib/server/authorization';
import { readForm } from '@/lib/server/request-body';
import { createClientConnection, ownClientConnections, revokeClientConnection, nativeClientsEnabled } from '@/lib/server/client-sessions';
import { formSuccess, formError } from '@/lib/server/forms';
import { appReturn, callbackUrl } from '@/clients/shared/connect';
export const dynamic = 'force-dynamic';
async function websiteUser(request: Request) { sameOrigin(request); if (request.headers.has('authorization'))
    throw new HttpError('Use your signed-in website account.', 403); const user = await getChatGPTUser(); if (!user)
    throw new HttpError('Sign in on the website first.', 401); await getAccess(user); return user; }
export async function GET(request: Request) { try {
    const user = await websiteUser(request);
    return Response.json({ enabled: nativeClientsEnabled(), items: await ownClientConnections(user.userId) }, { headers: { 'Cache-Control': 'private, no-store' } });
}
catch (e) {
    return responseError(e);
} }
export async function POST(request: Request) {
    try {
        const user = await websiteUser(request), form = await readForm(request);
        for (const key of ['action', 'confirm', 'id', 'challenge', 'label', 'platform', 'state'])
            if (form.getAll(key).length > 1)
                throw new HttpError('Submit each connection field once.');
        if (form.get('confirm') !== 'yes')
            throw new HttpError('Confirm this action.');
        if (form.get('action') === 'revoke') {
            await revokeClientConnection(user.userId, String(form.get('id') || ''));
            return formSuccess(request, '/profile/devices?notice=disconnected');
        }
        if (form.get('action') !== 'connect')
            throw new HttpError('Choose a connection action.');
        let destination;
        try { destination = appReturn(form.get('platform'), form.get('state')); }
        catch { throw new HttpError('Start a new connection from your app.'); }
        const result = await createClientConnection(user, String(form.get('challenge') || ''), String(form.get('label') || ''));
        if (request.headers.get('accept')?.includes('application/json'))
            return Response.json(result, { headers: { 'Cache-Control': 'private, no-store' } });
        // Only a user-clicked, fixed app URI may carry this one-use PKCE-bound code.
        // The verifier and long-lived viewer bearer never enter a browser URL/body.
        const link = destination ? callbackUrl(result.code, destination).replaceAll('&', '&amp;') : '';
        return new Response(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><link rel="stylesheet" href="/form-error.css"><title>Connect your app · Ahsan Stream</title><main><h1>Return to your app</h1>${link ? `<p>Your approval is ready. Return to the same app to finish connecting.</p><p><a class="button" href="${link}" rel="noreferrer">Return to Ahsan Stream app</a></p><p>If the app does not open, copy the code below into the app you started from.</p>` : '<p>Copy this code into the same app that opened this connection.</p>'}<p>The code expires in ten minutes and works once.</p><label for="code">Connection code</label><textarea id="code" readonly rows="5" spellcheck="false">${result.code}</textarea><p>Keep this code private. Connecting gives the app access to your viewing profile, saved list and watch progress.</p><a href="/profile/devices">Manage connected apps</a></main></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" } });
    }
    catch (e) {
        return formError(request, e, '/profile/devices');
    }
}
