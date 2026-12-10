import { useMessages } from '../../i18n';
import type { CommentCheck } from '../../feedbackTypes';
import { useIconTooltip } from '../IconTooltip';
import { AccessibilityIcon, ConsentIcon, SeoIcon } from './ChecksIcons';

/**
 * The page check a thread was posted from, as the icon of its panel in Options (uier #532): Accessibility, SEO
 * (Core Web Vitals are in its panel) or Security and compliance. Named "From page check: SEO" by its tooltip.
 */
export function CheckOrigin({ check }: { check: CommentCheck }) {
    const t = useMessages();
    const label = t.thread.fromCheck(t.checks.kinds[check.type]);
    const { triggerProps, tooltip } = useIconTooltip(label);
    const Icon = check.type === 'accessibility' ? AccessibilityIcon : check.type === 'consent' ? ConsentIcon : SeoIcon;
    return <>
        <span role="img" tabIndex={-1} aria-label={label} data-uier-check-origin={check.type} {...triggerProps}
            className="inline-flex shrink-0 items-center text-muted-foreground">
            <Icon size={14} aria-hidden="true" />
        </span>
        {tooltip}
    </>;
}
