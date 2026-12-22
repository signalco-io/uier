'use client';

import { useAppI18n } from '@/src/lib/i18n/client';
import { useId, useState } from 'react';
import { Button } from '@/src/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/src/components/ui/field';
import { Input } from '@/src/components/ui/input';
import { Spinner } from '@/src/components/ui/spinner';
import { FormMessage } from '@/src/components/app/FormMessage';
import { nameFieldProps, useNameSave } from '@/src/components/app/NameSave';
import { Section } from '@/src/components/app/PageHeader';
import { MAX_WORKSPACE_NAME_LENGTH } from '@/src/lib/app/limits';
import { renameWorkspaceAction } from './actions';

export function WorkspaceNameForm({ name }: { name: string }) {
    const { t } = useAppI18n();
    const formId = useId();
    const { state, formProps, pending, errorId } = useNameSave(renameWorkspaceAction);
    const [value, setValue] = useState(name);
    return (
        <Section
            id="general"
            title={t("General")}
            footer={(
                <>
                    <FormMessage state={state} pending={pending} errorId={errorId} className="mr-auto" />
                    <Button type="submit" form={formId} disabled={pending}>
                        {pending && <Spinner data-icon="inline-start" />}
                        {errorId ? t("Try again") : t("Save")}
                    </Button>
                </>
            )}>
            <form id={formId} {...formProps}>
                <Field>
                    <FieldLabel htmlFor={`${formId}-name`}>{t("Workspace name")}</FieldLabel>
                    <Input
                        id={`${formId}-name`}
                        name="name"
                        value={value}
                        {...nameFieldProps(pending, errorId)}
                        onChange={(event) => setValue(event.target.value)}
                        required
                        maxLength={MAX_WORKSPACE_NAME_LENGTH}
                        className="max-w-md" />
                    <FieldDescription>{t("Everyone in the workspace sees it in the workspace menu, and when they connect a coding tool.")}</FieldDescription>
                </Field>
            </form>
        </Section>
    );
}
