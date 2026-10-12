import { adminRequest } from '@/lib/server/authorization';
import { readForm } from '@/lib/server/request-body';
import { accountRemovalForm, removeAccountData } from '@/lib/server/account-removal';
import { formError, formSuccess } from '@/lib/server/forms';

export async function POST(request: Request) {
  try {
    const owner = await adminRequest(request, 'owner');
    const target = accountRemovalForm(await readForm(request));
    await removeAccountData(owner, target, 'owner');
    return formSuccess(request, `/admin/users?q=${encodeURIComponent(target.email)}&notice=removed`);
  } catch (error) {
    return formError(request, error, '/admin/users');
  }
}
