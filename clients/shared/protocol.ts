/** Public viewer API v1. Compatible extra fields are deliberately accepted. */
export const viewerApiVersion = 1;
export const viewerApiHeader = 'X-Ahsan-API-Version';
export const viewerApiBase = '/api/v1/client/';
export const legacyViewerApiBase = '/api/client/';
export const viewerOperations = ['account','catalog','library','history','title','playback','profile','preferences','progress','activate','logout'] as const;
export function isViewerApiPath(path: string) { return path.startsWith(viewerApiBase) || path.startsWith(legacyViewerApiBase); }
export class ViewerProtocolError extends Error {}
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === 'string');
const fields = (v: Record<string,unknown>, keys: string[]) => keys.every(k => typeof v[k] === 'string');
const number = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const integer = (v: unknown) => number(v) && Number.isSafeInteger(v);
const nullableString = (v: unknown) => v === null || typeof v === 'string';
function preferences(v: unknown) {
    if (!object(v)) return false;
    const choices: Record<string,string[]> = {language:['en','ur-Latn'],theme:['dark','light','system'],textSize:['standard','large'],contrast:['standard','high'],cardSize:['comfortable','compact'],subtitleSize:['standard','large']};
    return Object.entries(choices).every(([k,values]) => typeof v[k] === 'string' && values.includes(v[k] as string)) &&
        ['reduceMotion','dataSaver','autoplay','autoNext','startMuted','subtitles','keyboardShortcuts','historyEnabled','rememberProgress'].every(k => typeof v[k] === 'boolean') &&
        typeof v.playbackSpeed === 'number' && [0.5,0.75,1,1.25,1.5,2].includes(v.playbackSpeed) && integer(v.volume) && (v.volume as number) <= 100 && strings(v.favoriteGenres);
}
function card(v: unknown) { return object(v) && fields(v,['id','title','duration','image','language']) && ['movie','series'].includes(v.type as string) && integer(v.year) && strings(v.genres) && typeof v.sample === 'boolean'; }
function episode(v: unknown) { return object(v) && fields(v,['id','title','duration']) && integer(v.season) && integer(v.number); }
function page(v: Record<string,unknown>) { return Array.isArray(v.items) && ['page','pages','total'].every(k => integer(v[k])); }
export type ViewerContract = {
    schemaVersion: 1; apiVersion: 1; supportedApiVersions: number[];
    basePath: typeof viewerApiBase; legacyBasePath: typeof legacyViewerApiBase;
    nativeEnabled: boolean; productVersion: string; channel: 'prelaunch'|'production'; scope: 'viewer';
    operations: string[]; limits: {responseBytes:number;captionBytes:number;requestTimeoutMs:number};
};
export function parseViewerContract(value: unknown): ViewerContract {
    if (!object(value) || value.schemaVersion !== 1 || value.apiVersion !== 1 || !Array.isArray(value.supportedApiVersions) || !value.supportedApiVersions.includes(1) || !value.supportedApiVersions.every(integer) ||
        value.basePath !== viewerApiBase || value.legacyBasePath !== legacyViewerApiBase || value.scope !== 'viewer' || typeof value.nativeEnabled !== 'boolean' || typeof value.productVersion !== 'string' ||
        !/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(value.productVersion) || !['prelaunch','production'].includes(value.channel as string) || !strings(value.operations) || !viewerOperations.every(k => (value.operations as string[]).includes(k)) ||
        !object(value.limits) || !['responseBytes','captionBytes','requestTimeoutMs'].every(k => integer((value.limits as Record<string,unknown>)[k]) && ((value.limits as Record<string,unknown>)[k] as number) > 0))
        throw new ViewerProtocolError('This website uses an incompatible app API. Update the app or use the website.');
    return value as ViewerContract;
}
export function validateViewerReply(path: string, method: string, value: unknown): void {
    if (!object(value)) throw new ViewerProtocolError('The website returned an invalid app response.');
    const operation = path.split(/[/?]/)[0];
    let valid = false;
    if (operation === 'contract') { parseViewerContract(value); return; }
    if (method === 'GET') {
        if (operation === 'account') valid = fields(value,['userId','email','name','avatarColor','avatarStyle']) && preferences(value.preferences);
        if (operation === 'catalog' || operation === 'library') valid = page(value) && (value.items as unknown[]).every(card);
        if (operation === 'history') valid = page(value) && (value.items as unknown[]).every(v => object(v) && fields(v,['title_id','episode_id']) && ['position','duration','updated_at'].every(k => number(v[k])) && (v.title === null || object(v.title) && fields(v.title,['id','title','image'])));
        if (operation === 'title') valid = card(value) && fields(value,['description','creator']) && (value.series === null || object(value.series) && page(value.series) && (value.series.items as unknown[]).every(episode));
        if (operation === 'playback') valid = fields(value,['titleId','episodeId','title','video','subtitleLanguage']) && number(value.position) && number(value.duration) && nullableString(value.subtitle) && nullableString(value.nextEpisodeId) && preferences(value.preferences);
    } else if (method === 'POST') {
        if (operation === 'activate') valid = value.scope === 'viewer' && typeof value.token === 'string' && /^as1\.[0-9a-f-]{36}\.[0-9a-f]{64}$/.test(value.token) && integer(value.expiresAt);
        else if (operation === 'logout') valid = value.disconnected === true;
        else valid = ['profile','preferences','library','progress'].includes(operation);
    }
    if (!valid) throw new ViewerProtocolError('The website returned incompatible app data. Update the app or use the website.');
}
