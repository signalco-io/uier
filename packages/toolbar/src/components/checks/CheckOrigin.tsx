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
    // The icon itself, without a wrapper: the header's spans after it keep the anchors they had before it
    return <>
        <Icon size={14} role="img" aria-label={label} data-uier-check-origin={check.type} {...triggerProps}
            className="shrink-0 text-muted-foreground" />
        {tooltip}
    </>;
}
