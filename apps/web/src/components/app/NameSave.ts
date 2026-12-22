'use client';

import { useActionState, useId, useState, type FormEvent } from 'react';
import { unstable_rethrow } from 'next/navigation';
import type { ActionState } from '@/src/lib/app/actionResult';

/** Keep focus and the submitted value in FormData while a rename is in flight. */
export function nameFieldProps(pending: boolean, errorId?: string) {
    return {
        readOnly: pending,
        'aria-busy': pending || undefined,
        'aria-describedby': errorId
    };
}

/** Server validation returns an ActionState. A failed connection also needs an inline retry. */
export function useNameSave(save: (previous: ActionState, data: FormData) => Promise<ActionState>) {
    const id = useId();
    const [result, action, pending] = useActionState(async (previous: ActionState, data: FormData): Promise<ActionState> => {
        try {
            return await save(previous, data);
        } catch (error) {
            unstable_rethrow(error);
            return { ok: false, error: 'Something went wrong. Try again.' };
        }
    }, null);
    const [dismissed, setDismissed] = useState<ActionState>(null);
    const clear = () => setDismissed(result);
    const state = pending || dismissed === result ? null : result;
    return {
        state, pending, clear,
        errorId: state?.ok === false ? id : undefined,
        formProps: {
            action,
            onChange: clear,
            onSubmit: (event: FormEvent) => { if (pending) event.preventDefault(); }
        }
    };
}
