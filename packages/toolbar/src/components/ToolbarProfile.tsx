'use client';

import { useContext } from 'react';
import { useIconTooltip } from './IconTooltip';
import { Popper } from '@uier/ui-primitives/Popper';
import { IconButton } from '@uier/ui-primitives/IconButton';
import { Stack } from '@uier/ui-primitives/Stack';
import { Row } from '@uier/ui-primitives/Row';
import { Avatar } from '@uier/ui-primitives/Avatar';
import { Typography } from '@uier/ui-primitives/Typography';
import { Button } from '@uier/ui-primitives/Button';
import { cx } from '@uier/ui-primitives/cx';
import { LogIn, UserCircle } from '@uier/ui-icons';
import { useVisitor } from '../hooks/useVisitor';
import { CommentsBootstrapperContext } from './CommentsBootstrapperContext';
import { useInkContainer } from './InkScope';
import { avatarText } from './CommentThreadItem';
import { floatingShadowClassName } from './@types/Comments';
import { toolbarSurface } from '../toolbarReview';
import { useMessages } from '../i18n';
import { useProjectViewer } from '../project/ProjectGate';

/** Who the visitor comments as: the profile's popover, and the top of Options when the pill has no room for Profile */
export function ProfileSummary({ className }: { className?: string }) {
    const { query } = useVisitor();
    const { signIn } = useProjectViewer();
    const t = useMessages();
    const name = query.data?.name;
    return (
        <Stack spacing={1.5} className={className}>
            <Row spacing={1} className="min-w-0">
                <Avatar size="sm" aria-hidden="true" className="shrink-0 font-semibold">{avatarText(name ?? t.common.guest)}</Avatar>
                <Typography level="body2" semiBold noWrap className="text-foreground">
                    {name ?? t.common.guest}
                </Typography>
            </Row>
            <Typography level="body2" className="text-secondary-foreground">
                {query.data?.member
                    ? t.profile.member
                    : name
                        ? t.profile.guest
                        : t.profile.newGuest}
            </Typography>
            {/* A project open to anyone with the link: someone with an account can comment as themselves */}
            {signIn && !query.data?.member && (
                <Typography level="body2" className="text-secondary-foreground">{t.profile.signInHint}</Typography>
            )}
        </Stack>
    );
}

/** The toolbar's profile button: who the visitor comments as. Signed in, it shows their avatar (the app's initial), otherwise a person icon */
export function ToolbarProfile() {
    const { rootElement } = useContext(CommentsBootstrapperContext);
    // Dark like the pill it opens from
    const container = useInkContainer() ?? rootElement;
    const { query } = useVisitor();
    const { signIn } = useProjectViewer();
    const t = useMessages();
    const name = query.data?.name;
    const signedIn = Boolean(query.data?.member && name);

    const tip = useIconTooltip(signedIn ? t.profile.signedInAs(name!) : t.profile.label);
    return (
        <>{tip.tooltip}<Popper
            container={container}
            side="top"
            sideOffset={12}
            aria-label={t.profile.label}
            {...toolbarSurface('uier-profile', cx('w-72 rounded-xl p-4', floatingShadowClassName))}
            trigger={(
                <IconButton
                    variant="plain"
                    className="rounded-full"
                    {...tip.triggerProps}
                    aria-label={t.profile.label}>
                    {signedIn
                        ? <Avatar size="sm" aria-hidden="true" className="border bg-accent text-[11px] font-semibold text-foreground">{avatarText(name!)}</Avatar>
                        : <UserCircle />}
                </IconButton>
            )}>
            <ProfileSummary />
            {signIn && !query.data?.member && (
                <Button variant="outlined" size="sm" fullWidth startDecorator={<LogIn size={16} />} className="mt-3" onClick={signIn}>
                    {t.common.signIn}
                </Button>
            )}
        </Popper></>
    );
}
