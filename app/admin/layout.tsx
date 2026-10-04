import { adminPage } from '@/lib/server/authorization';
import { getAccess } from '@/lib/server/access';
import { chatGPTSignOutPath } from '@/app/chatgpt-auth';
export const dynamic='force-dynamic';
export const metadata={title:'Admin',robots:{index:false,follow:false}};
export default async function AdminLayout({children}:{children:React.ReactNode}){
 const user=await adminPage('/admin','staff'),access=await getAccess(user);
 return <><header className="admin-header"><a className="brand" href={access.catalog?'/admin':'/admin/support'}>AHSAN<span className="brand-light">STREAM</span><span className="admin-badge">{access.role.toUpperCase()}</span></a><nav aria-label="Admin navigation">{access.catalog&&<><a href="/admin">Catalog</a><a href="/admin/media">Media uploads</a></>}{access.analytics&&<a href="/admin/dashboard">Analytics</a>}{access.support&&<a href="/admin/support">Support</a>}{access.owner&&<><a href="/admin/users">Users & permissions</a><a href="/admin/operations">Website & backups</a><a href="/admin/billing">Membership & payments</a><a href="/admin/activity">Activity</a><a href="/admin/handover">Handover</a></>}<a href="/">View website</a><a href={chatGPTSignOutPath('/')} target="_top">Sign out</a></nav></header><main id="main-content" className="admin-page">{children}</main><script src="/admin.js?v=resilient-upload-2" defer/><script src="/media-picker.js?v=media-search-1" defer/></>;
}
