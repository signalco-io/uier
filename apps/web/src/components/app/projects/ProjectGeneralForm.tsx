'use client';

import { useAppI18n } from '@/src/lib/i18n/client';
import { useId } from 'react';
import Link from 'next/link';
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldSeparator } from '@/src/components/ui/field';
import { Input } from '@/src/components/ui/input';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/src/components/ui/select';
import { KnownPages } from '../../../knownPages';
import { Section } from '../PageHeader';
import { SaveFooter, useSettingsDraft } from '../SettingsSave';
import { nameFieldProps, useNameSave } from '../NameSave';
import { projectSettingsTitles } from './projectSettingsSections';
import { MAX_PROJECT_NAME_LENGTH } from '../../../lib/app/limits';
import { ClientNameInput } from './ClientNameInput';
import { updateProjectGeneralAction } from './actions';
import { projectAiTitleModes, type ProjectAiTitleMode } from '../../../lib/titles/settings';
import type { ProjectSetting, ProjectSettingMode } from '../../../lib/app/inheritedSettings';
import { ProjectRewriteInstructionsFields } from './ProjectRewriteInstructionsFields';
import { keepValues } from './keepFormValues';
import { ProjectLinksFields, projectLinksPayload } from './ProjectLinksFields';
import type { ProjectLink } from '../../../lib/app/projectLinks';

/** General: the project's name, client, links, AI thread titles and rewrite guidance, one save */
export function ProjectGeneralForm({ projectId, name, clientName, clients, links, aiTitles, workspaceAiTitles, rewriteInstructions, workspaceRewriteInstructions }: {
    projectId: string;
    name: string;
    clientName?: string;
    clients: string[];
    /** Links to the project's other tools, shown in its header (uier #434) */
    links: ProjectLink[];
    /** The project's own choice, or the workspace's setting */
    aiTitles: ProjectAiTitleMode;
    /** The workspace's setting, which `workspace` follows */
    workspaceAiTitles: boolean;
    rewriteInstructions?: ProjectSetting<string>;
    workspaceRewriteInstructions: string;
}) {
    const { t } = useAppI18n();
    const formId = useId();
    const { state, formProps, pending, errorId, clear } = useNameSave(updateProjectGeneralAction);
    const { draft, dirty, update, discard } = useSettingsDraft({ name, clientName: clientName ?? '', links, aiTitles,
        rewriteMode: (rewriteInstructions?.mode ?? 'workspace') as ProjectSettingMode, rewriteInstructions: rewriteInstructions?.value ?? '' }, state);
    const aiTitleOptions = [
        { value: 'workspace', label: workspaceAiTitles ? t("Workspace setting (on)") : t("Workspace setting (off)") },
        { value: 'on', label: t("On") },
        { value: 'off', label: t("Off") }
    ] satisfies { value: ProjectAiTitleMode; label: string }[];
    return (
        <Section
            id="general"
            title={t(projectSettingsTitles.general)}
            stickyFooter
            footer={<SaveFooter formId={formId} state={state} pending={pending} dirty={dirty} errorId={draft.name !== name ? errorId : undefined}
                onDiscard={() => { clear(); discard(); }} />}>
            <form id={formId} {...formProps} onResetCapture={keepValues}>
                <input type="hidden" name="projectId" value={projectId} />
                <input type="hidden" name="links" value={JSON.stringify(projectLinksPayload(draft.links))} />
                <FieldGroup>
                    <Field>
                        <FieldLabel htmlFor={`${formId}-name`}>{t("Project name")}</FieldLabel>
                        <Input
                            id={`${formId}-name`}
                            name="name"
                            value={draft.name}
                            {...nameFieldProps(pending, draft.name !== name ? errorId : undefined)}
                            onChange={(event) => update(current => ({ ...current, name: event.target.value }))}
                            required
                            maxLength={MAX_PROJECT_NAME_LENGTH}
                            className="max-w-md" />
                        <FieldDescription>{t("Shown in the app and in invitations.")}</FieldDescription>
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${formId}-client`}>{t("Client name (optional)")}</FieldLabel>
                        <ClientNameInput id={`${formId}-client`} value={draft.clientName}
                            onValueChange={value => update(current => ({ ...current, clientName: value }))} clients={clients} className="max-w-md" />
                        <FieldDescription>{t("Who the project is for. Edit a client's name, icon and colour on")}{' '}<Link href={KnownPages.AppClients} className="underline underline-offset-4 hover:text-foreground">{t("Clients")}</Link>.
                        </FieldDescription>
                    </Field>
                    <ProjectLinksFields links={draft.links} disabled={pending} onChange={change => update(current => ({ ...current, links: change(current.links) }))} />
                    <Field>
                        <FieldLabel htmlFor={`${formId}-ai-titles`}>{t("Thread titles")}</FieldLabel>
                        <input type="hidden" name="aiTitles" value={draft.aiTitles} />
                        <Select value={draft.aiTitles} items={aiTitleOptions.map(option => ({ ...option, label: t(option.label) }))}
                            onValueChange={value => update(current => ({ ...current, aiTitles: projectAiTitleModes.find(mode => mode === value) ?? 'workspace' }))}>
                            <SelectTrigger id={`${formId}-ai-titles`} className="w-full max-w-md">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {aiTitleOptions.map(option => <SelectItem key={option.value} value={option.value}>{t(option.label)}</SelectItem>)}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        <FieldDescription>{t("A short title for each thread, written by Claude Haiku from its first message and shown in place of the first line. Change the workspace setting in")}{' '}<Link href={KnownPages.AppSettings} className="underline underline-offset-4 hover:text-foreground">{t("Workspace settings")}</Link>.
                        </FieldDescription>
                    </Field>
                    <FieldSeparator />
                    <ProjectRewriteInstructionsFields mode={draft.rewriteMode} value={draft.rewriteInstructions} workspace={workspaceRewriteInstructions} disabled={pending}
                        onModeChange={rewriteMode => update(current => ({ ...current, rewriteMode }))}
                        onValueChange={rewriteInstructions => update(current => ({ ...current, rewriteInstructions }))} />
                </FieldGroup>
            </form>
        </Section>
    );
}
