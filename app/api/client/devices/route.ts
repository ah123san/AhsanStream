import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getAccess } from '@/lib/server/access';
import { HttpError, sameOrigin, responseError } from '@/lib/server/authorization';
import { readForm } from '@/lib/server/request-body';
import { createClientConnection, ownClientConnections, revokeClientConnection, nativeClientsEnabled } from '@/lib/server/client-sessions';
import { formSuccess, formError } from '@/lib/server/forms';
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
        for (const key of ['action', 'confirm', 'id', 'challenge', 'label'])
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
        const result = await createClientConnection(user, String(form.get('challenge') || ''), String(form.get('label') || ''));
        if (request.headers.get('accept')?.includes('application/json'))
            return Response.json(result, { headers: { 'Cache-Control': 'private, no-store' } });
        // The code is shown once in a private body. It never appears in a URL, redirect,
        // local storage, analytics or an automatic custom-scheme navigation.
        return new Response(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/form-error.css"><title>Connect your app · Ahsan Stream</title><main><h1>Return to your app</h1><p>Copy this code into the same app that opened this connection. It expires in ten minutes and works once.</p><label for="code">Connection code</label><textarea id="code" readonly rows="5" spellcheck="false">${result.code}</textarea><p>Keep this code private. Connecting gives the app access to your viewing profile, saved list and watch progress.</p><a href="/profile/devices">Manage connected apps</a></main></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; style-src 'self'; form-action 'self'; frame-ancestors 'none'" } });
    }
    catch (e) {
        return formError(request, e, '/profile/devices');
    }
}
