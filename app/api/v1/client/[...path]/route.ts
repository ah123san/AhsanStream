import { GET as get, POST as post, OPTIONS as options } from '@/lib/server/viewer-api';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ path: string[] }> };
export async function GET(request: Request, context: Context) { return get(request, context); }
export async function POST(request: Request, context: Context) { return post(request, context); }
export async function OPTIONS(request: Request) { return options(request); }
