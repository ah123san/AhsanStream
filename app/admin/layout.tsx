import { adminPage } from '@/lib/server/authorization';
import { chatGPTSignOutPath } from '@/app/chatgpt-auth';
export const dynamic='force-dynamic';
export const metadata={title:'Admin',robots:{index:false,follow:false}};
export default async function AdminLayout({children}:{children:React.ReactNode}){await adminPage('/admin');return <><header className="admin-header"><a className="brand" href="/admin">AHSAN<span className="brand-light">STREAM</span><span className="admin-badge">ADMIN</span></a><nav aria-label="Admin navigation"><a href="/admin">Catalog</a><a href="/admin/media">Media uploads</a><a href="/">View website</a><a href={chatGPTSignOutPath('/')} target="_top">Sign out</a></nav></header><main id="main-content" className="admin-page">{children}</main><script src="/admin.js" defer/></>}
