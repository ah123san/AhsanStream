import { viewerContract } from './viewer-contract';
import { userRequest, HttpError, responseError } from '@/lib/server/authorization';
import { readJson } from '@/lib/server/request-body';
import { clientOrigin, clientResponse, clientProtocol } from '@/lib/server/client-cors';
import { redeemClientConnection, revokeClientConnection, requireNativeClients, nativeClientsEnabled } from '@/lib/server/client-sessions';
import { getAccount } from '@/lib/server/account';
import { requireWriteAccess } from '@/lib/server/write-access';
import { collectionPage, savedCollectionPage } from '@/lib/server/catalog-collections';
import { getTitleSummary } from '@/lib/server/catalog';
import { titleProgress, historyPage } from '@/lib/server/viewer';
import { historyTitles } from '@/lib/server/catalog-views';
import { seriesWindow } from '@/lib/server/episode-view';
import { readBrowseState } from '@/lib/browse';
import { readLibraryState } from '@/lib/library';
import { readHistoryState } from '@/lib/history';
import { episodeFilm, type Film } from '@/lib/catalog';
import { viewingAccess } from '@/lib/server/viewing-access';
import { siteSettings } from '@/lib/server/site-settings';
import { ownMembership } from '@/lib/server/membership';
import { POST as saveProfile } from '@/app/api/account/profile/route';
import { POST as savePreferences } from '@/app/api/account/preferences/route';
import { POST as saveList } from '@/app/api/library/route';
import { POST as saveProgress } from '@/app/api/progress/route';
type Context = {
    params: Promise<{
        path: string[];
    }>;
};
function card(film: Film) { return { id: film.id, title: film.title, type: film.type, year: film.year, duration: film.duration, genres: film.genres, image: film.image, sample: !!film.sample, language: film.language }; }
const json = (data: unknown) => Response.json(data);
export async function GET(request: Request, { params }: Context) {
    try {
        clientOrigin(request);
        clientProtocol(request);
        const path = (await params).path.join('/');
        if (path === 'contract') return clientResponse(request, json(viewerContract(nativeClientsEnabled())));
        requireNativeClients();
        const user = await userRequest(request), url = new URL(request.url), query = Object.fromEntries(url.searchParams);
        let data: unknown;
        if (path === 'account') {
            const account = await getAccount(user), membership = await ownMembership(user.userId);
            data = { userId: account.userId, email: account.email, name: account.name, avatarColor: account.avatarColor, avatarStyle: account.avatarStyle, preferences: account.preferences, membership: membership.membership, viewing: membership.viewing };
        }
        else if (path === 'catalog') {
            const page = await collectionPage(readBrowseState(query));
            data = { items: page.films.map(card), total: page.total, page: page.page, pages: page.pages, genres: page.genres };
        }
        else if (path === 'library') {
            const page = await savedCollectionPage(user.userId, readLibraryState(query));
            data = { items: page.films.map(card), total: page.total, page: page.page, pages: page.pages };
        }
        else if (path === 'history') {
            const page = await historyPage(user.userId, readHistoryState(query)), titles = await historyTitles(page.progress);
            data = { total: page.total, page: page.page, pages: page.pages, counts: page.counts, items: page.progress.map(item => ({ ...item, title: titles.get(item.title_id) || null })) };
        }
        else if (path.startsWith('title/') || path.startsWith('playback/')) {
            const playback = path.startsWith('playback/'), id = path.slice(playback ? 9 : 6);
            if (!id || id.length > 80 || id.includes('/'))
                throw new HttpError('Title not found.', 404);
            const film = await getTitleSummary(id);
            if (!film)
                throw new HttpError('Title not available.', 404);
            const series = await seriesWindow(film, query, url.searchParams.get('episode') || undefined, playback);
            if (film.type === 'series' && !series)
                throw new HttpError('Episode not available.', 404);
            if (!playback)
                data = { ...card(film), description: film.description, creator: film.creator, ageRating: film.ageRating, series: series ? { ...series.view, seriesTotal: series.total, items: series.view.items.map(e => ({ id: e.id, number: e.number, season: e.season || 1, title: e.title, duration: e.duration })) } : null };
            else {
                const account = await getAccount(user);
                if ((await siteSettings()).playbackPaused)
                    throw new HttpError('Playback is temporarily paused.', 503);
                if (!(await viewingAccess(user, account.access, { sample: !!film.sample })).allowed)
                    throw new HttpError('A current membership is required.', 403);
                const episode = series?.current, play = episodeFilm(film, episode);
                if (!play.video)
                    throw new HttpError('No playable video is available yet.', 404);
                const progress = account.preferences.rememberProgress ? await titleProgress(user.userId, id, episode?.id || '') : null;
                data = { titleId: id, episodeId: episode?.id || '', title: play.title, video: play.video, subtitle: play.subtitle || null, subtitleLanguage: play.subtitleLanguage || 'en', position: progress?.position || 0, duration: progress?.duration || 0, nextEpisodeId: series?.next?.id || null, preferences: account.preferences };
            }
        }
        else
            throw new HttpError('App route not found.', 404);
        await requireWriteAccess(user, 'viewer');
        return clientResponse(request, json(data));
    }
    catch (e) {
        return clientResponse(request, responseError(e));
    }
}
export async function POST(request: Request, { params }: Context) {
    try {
        clientOrigin(request);
        clientProtocol(request);
        requireNativeClients();
        const path = (await params).path.join('/');
        if (path === 'activate') {
            const data = await readJson(request) as {
                code?: unknown;
                verifier?: unknown;
            };
            return clientResponse(request, json(await redeemClientConnection(data.code, data.verifier)));
        }
        // Existing handlers receive the original scoped viewer API path and body. They check
        // this request's scoped token, privacy and current permission at the real write.
        const handlers: Record<string, (r: Request) => Promise<Response>> = { 'profile': saveProfile, 'preferences': savePreferences, 'library': saveList, 'progress': saveProgress };
        if (handlers[path])
            return clientResponse(request, await handlers[path](request));
        if (path === 'logout') {
            const user = await userRequest(request);
            if (!user.clientSessionId)
                throw new HttpError('Connect an app before disconnecting it.', 400);
            await revokeClientConnection(user.userId, user.clientSessionId);
            return clientResponse(request, json({ disconnected: true }));
        }
        throw new HttpError('App route not found.', 404);
    }
    catch (e) {
        return clientResponse(request, responseError(e));
    }
}
export async function OPTIONS(request: Request) { try {
    clientOrigin(request);
    return clientResponse(request, new Response(null, { status: 204 }));
}
catch (e) {
    return responseError(e);
} }
