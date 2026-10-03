// Includes legacy /assets/ links as well as explicit upload selections.
// Expressions are internal SQL column names; they never come from request data.
export function mediaUse(expression:string,publishedOnly=false) {
 return `EXISTS (SELECT 1 FROM titles t WHERE ${publishedOnly?"t.status='published' AND ":''}(t.poster_asset=${expression} OR t.video_asset=${expression} OR t.subtitle_asset=${expression} OR t.poster_url='/assets/'||${expression} OR t.video_url='/assets/'||${expression} OR EXISTS (SELECT 1 FROM episodes e WHERE e.title_id=t.id AND (e.video_asset=${expression} OR e.subtitle_asset=${expression} OR e.video_url='/assets/'||${expression}))))`;
}
export function linkedMediaReference(alias:string,kind:'poster'|'video') {
 return `COALESCE(${alias}.${kind}_asset,CASE WHEN ${alias}.${kind}_url LIKE '/assets/%' THEN substr(${alias}.${kind}_url,9) END)`;
}
