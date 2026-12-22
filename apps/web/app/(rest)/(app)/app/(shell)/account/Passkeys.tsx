'use client';

import { useAppI18n } from '@/src/lib/i18n/client';

import { useId, useState, useSyncExternalStore, useTransition } from 'react';
import { KeyRoundIcon, LogInIcon, PencilIcon, PlusIcon } from 'lucide-react';
import { browserSupportsWebAuthn, startRegistration } from '@simplewebauthn/browser';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
    AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/src/components/ui/alert-dialog';
import { Badge } from '@/src/components/ui/badge';
import { Button } from '@/src/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/src/components/ui/dialog';
import { Field, FieldGroup, FieldLabel } from '@/src/components/ui/field';
import { Input } from '@/src/components/ui/input';
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@/src/components/ui/item';
import { Spinner } from '@/src/components/ui/spinner';
import { Section } from '@/src/components/app/PageHeader';
import { accountTitles } from '@/src/components/app/account/accountSections';
import { FormMessage } from '@/src/components/app/FormMessage';
import { nameFieldProps, useNameSave } from '@/src/components/app/NameSave';
import { DateTime } from '@/src/components/app/comments/DateTime';
import { forgetPasskey, passkeyPromptError } from '@/src/components/app/passkeyCeremony';
import type { ActionState } from '@/src/lib/app/actionResult';
import { MAX_PASSKEY_NAME_LENGTH } from '@/src/lib/app/limits';
import type { PasskeyView } from '@/src/lib/app/passkeys';
import { addPasskeyAction, passkeyRegistrationOptionsAction, removePasskeyAction, renamePasskeyAction, signInAgainAction, type PasskeyState } from './passkeyActions';

const subscribe = () => () => undefined;

export function Passkeys({ passkeys, recentSignIn }: { passkeys: PasskeyView[]; recentSignIn: boolean }) {
    const { t } = useAppI18n();
    // Rendered on the server as supported (nearly every browser is); hidden after hydration otherwise.
    const supported = useSyncExternalStore(subscribe, browserSupportsWebAuthn, () => true);
    const [state, setState] = useState<ActionState<unknown>>(null);
    const [expired, setExpired] = useState(false);
    const [pending, setPending] = useState(false);
    const signInAgain = !recentSignIn || expired;

    function finish(result: PasskeyState<unknown>) {
        setPending(false);
        // The sign-in panel below explains it; no second message.
        setExpired(previous => previous || !!result.signInAgain);
        setState(result.signInAgain ? null : result);
    }

    async function add() {
        setPending(true);
        setState(null);
        const options = await passkeyRegistrationOptionsAction();
        if (!options.ok)
            return finish(options);
        let response;
        try {
            response = await startRegistration({ optionsJSON: options.data });
        } catch (cause) {
            return finish({ ok: false, error: passkeyPromptError(cause, 'register') ?? 'No passkey was added. The prompt was closed or timed out.' });
        }
        finish(await addPasskeyAction(response));
    }

    return (
        <Section
            id="passkeys"
            icon={<KeyRoundIcon />}
            title={t(accountTitles.passkeys)}
            description={t("Sign in with your fingerprint, face or screen lock instead of an email code. Those never leave your device.")}
            actions={supported && !signInAgain ? (
                <Button variant="outline" disabled={pending} onClick={() => void add()}>
                    {pending ? <Spinner data-icon="inline-start" /> : <PlusIcon data-icon="inline-start" />}
                    {t("Add a passkey")}{' '}</Button>
            ) : undefined}>
            <div className="flex flex-col gap-4">
                {passkeys.length
                    ? <ItemGroup aria-label={t("Your passkeys")} className="gap-3">
                        {passkeys.map(passkey => <PasskeyRow key={passkey.id} passkey={passkey} />)}
                    </ItemGroup>
                    : <p className="m-0 text-sm text-muted-foreground">{t("No passkeys yet.")}</p>}
                {!supported && <p className="m-0 text-sm text-muted-foreground">{t("This browser does not support passkeys. You can still sign in with an email code.")}</p>}
                {supported && signInAgain && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
                        <p className="m-0 min-w-0 flex-1 text-sm text-muted-foreground">{t("To add a passkey, sign in again. Adding one needs a sign-in from the last 10 minutes.")}</p>
                        <form action={signInAgainAction}>
                            <Button type="submit" variant="outline">
                                <LogInIcon data-icon="inline-start" />
                                {t("Sign in again")}{' '}</Button>
                        </form>
                    </div>
                )}
                <FormMessage state={state} />
            </div>
        </Section>
    );
}

function PasskeyRow({ passkey }: { passkey: PasskeyView }) {
    const { t } = useAppI18n();
    return (
        <Item variant="outline" role="listitem" className="items-start">
            <ItemMedia variant="icon"><KeyRoundIcon /></ItemMedia>
            <ItemContent className="min-w-0">
                <ItemTitle className="line-clamp-none break-words">
                    {passkey.name}
                    {passkey.backedUp && <Badge variant="secondary">{t("Synced")}</Badge>}
                </ItemTitle>
                <ItemDescription className="line-clamp-none">
                    {t("Added")}{' '}<DateTime value={passkey.createdAt} />
                    {' · '}{passkey.lastUsedAt ? <>{t("Last used")}{' '}<DateTime value={passkey.lastUsedAt} /></> : t("Not used yet")}
                </ItemDescription>
            </ItemContent>
            <ItemActions>
                <RenamePasskey passkey={passkey} />
                <RemovePasskey passkey={passkey} />
            </ItemActions>
        </Item>
    );
}

function RenamePasskey({ passkey }: { passkey: PasskeyView }) {
    const { t } = useAppI18n();
    const [open, setOpen] = useState(false);
    const save = useNameSave(async (_, fields) => {
        const result = await renamePasskeyAction(passkey.id, String(fields.get('name')));
        if (result?.ok) setOpen(false);
        return result;
    });
    return (
        <Dialog open={open} onOpenChange={next => {
            if (save.pending) return;
            save.clear();
            setOpen(next);
        }}>
            <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t("Rename {value1}", { value1: passkey.name })} />}>
                <PencilIcon />
            </DialogTrigger>
            <DialogContent showCloseButton={!save.pending}>
                {/* Unmounted when closed, so every opening starts from the saved name */}
                <RenameForm passkey={passkey} save={save} />
            </DialogContent>
        </Dialog>
    );
}

function RenameForm({ passkey, save }: { passkey: PasskeyView; save: ReturnType<typeof useNameSave> }) {
    const { t } = useAppI18n();
    const id = useId();
    const [name, setName] = useState(passkey.name);
    const { state, formProps, pending, errorId } = save;
    return (
        <form {...formProps} className="flex flex-col gap-6">
            <DialogHeader>
                <DialogTitle>{t("Rename passkey")}</DialogTitle>
                <DialogDescription>{t("A name helps you tell your passkeys apart, such as the device or password manager it is on.")}</DialogDescription>
            </DialogHeader>
            <FieldGroup>
                <Field>
                    <FieldLabel htmlFor={`${id}-name`}>{t("Passkey name")}</FieldLabel>
                    <Input id={`${id}-name`} name="name" value={name} {...nameFieldProps(pending, errorId)}
                        onChange={event => setName(event.target.value)} required maxLength={MAX_PASSKEY_NAME_LENGTH} />
                </Field>
            </FieldGroup>
            <FormMessage state={state} errorId={errorId} pending={pending} />
            <DialogFooter>
                <DialogClose disabled={pending} render={<Button type="button" variant="outline" />}>{t("Cancel")}</DialogClose>
                <Button type="submit" disabled={pending}>
                    {pending && <Spinner data-icon="inline-start" />}
                    {errorId ? t("Try again") : t("Save")}
                </Button>
            </DialogFooter>
        </form>
    );
}

function RemovePasskey({ passkey }: { passkey: PasskeyView }) {
    const { t } = useAppI18n();
    const [confirming, setConfirming] = useState(false);
    const [state, setState] = useState<ActionState>(null);
    const [pending, startTransition] = useTransition();
    const remove = () => startTransition(async () => {
        const result = await removePasskeyAction(passkey.id);
        if (result?.ok) {
            if (result.data)
                forgetPasskey(result.data.rpId, result.data.credentialId);
            setConfirming(false);
            setState(null);
        } else setState(result);
    });
    return (
        <AlertDialog open={confirming} onOpenChange={setConfirming}>
            <AlertDialogTrigger render={<Button variant="outline" aria-label={t("Remove {value1}", { value1: passkey.name })} />}>{t("Remove")}</AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle className="break-words">{t("Remove")}{' '}{passkey.name}?</AlertDialogTitle>
                    <AlertDialogDescription>{t("It stops working for uier right away. Your browser or password manager may still list it until you delete it there.")}</AlertDialogDescription>
                </AlertDialogHeader>
                <FormMessage state={state} />
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={pending}>{t("Keep passkey")}</AlertDialogCancel>
                    <AlertDialogAction variant="destructive" disabled={pending} onClick={() => remove()}>
                        {pending && <Spinner data-icon="inline-start" />}
                        {t("Remove")}{' '}</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
