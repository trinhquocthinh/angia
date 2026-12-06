import type { HouseholdCreationValues } from './HouseholdCreationValues';
import { prepareHouseholdCreation } from './prepareHouseholdCreation';
import { clearPendingInvitation } from './pendingHouseholdInvitation';
import { useRef, useState, type BaseSyntheticEvent } from 'react';
import { useForm } from 'react-hook-form';
import { householdErrorMessage } from './householdErrorMessage';
import type { SubmitHousehold } from './ports';

export function useCreateHousehold(
  action: SubmitHousehold,
  token: string,
  refresh: () => Promise<unknown>,
  invitationToken?: string,
) {
  const form = useForm<HouseholdCreationValues>({ defaultValues: { name: '', birthYear: '' } });
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [invitationInvalid, setInvitationInvalid] = useState(false);
  const invalid = useRef(false);
  const locked = useRef(false);
  const needsSession = useRef(false);
  async function recover() {
    setRefreshing(true);
    try {
      await refresh();
    } catch {
      setError('Chưa thể tải thông tin nhà. Vui lòng thử lại.');
    } finally {
      setRefreshing(false);
    }
  }
  async function create({ name, birthYear }: HouseholdCreationValues) {
    if (locked.current || invalid.current) return;
    locked.current = true;
    setError(null);
    form.clearErrors();
    try {
      if (needsSession.current) return await recover();
      const body = prepareHouseholdCreation({ name, birthYear }, invitationToken);
      if ('error' in body) {
        form.setError(body.field, { type: 'validate', message: body.error });
        return;
      }
      const result = await action(body, token);
      if (result.ok || result.code === 'ERR_ACCOUNT_ALREADY_IN_FAMILY') {
        if (invitationToken) clearPendingInvitation();
        needsSession.current = true;
        setCreated(true);
        await recover();
      } else if (invitationToken && ['ERR_NOT_FOUND', 'ERR_REGISTRATION_CLOSED'].includes(result.code)) {
        clearPendingInvitation();
        invalid.current = true;
        setInvitationInvalid(true);
        setError('Lời mời lập nhà không còn dùng được. Hãy nhờ quản trị viên gửi link mới.');
      } else if (result.code === 'ERR_UNAUTHENTICATED') await recover();
      else setError(householdErrorMessage(result.code));
    } catch {
      setError(householdErrorMessage('NETWORK'));
    } finally {
      locked.current = false;
    }
  }
  const submit = (event?: BaseSyntheticEvent) => form.handleSubmit(create)(event);
  return { form, submit, error, created, refreshing, invitationInvalid };
}
