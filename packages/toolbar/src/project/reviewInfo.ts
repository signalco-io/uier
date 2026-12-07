import { toolbarConfig } from '../config';
import type { FeedbackType } from '../feedbackTypes';
import type { ToolbarLanguageInfo } from '../languages';
import type { PageStatePolicy } from '../pageState';
import type { ToolbarFeature } from '../toolbarFeatures';
import type { ReviewSessionView } from './reviewSessionTypes';

export const reviewApiUrl = `${toolbarConfig.apiUrl}/api/review/${toolbarConfig.project}`;

/** GET /api/review/<project> (apps/web/src/lib/review/routes.ts) */
export type ReviewInfo = {
    project: { verificationEnabled?: boolean; id: string; name: string; access: 'invited' | 'guests' | 'disabled'; brief?: string; feedbackTypes?: FeedbackType[]; toolbarFeatures?: ToolbarFeature[]; pageState?: PageStatePolicy; environments?: { origin: string; label: string; group?: string }[]; environmentOptions?: { id: string; label: string }[] };
    viewer: { kind: 'member' | 'guest' | 'anonymous'; name?: string; isAdmin?: boolean; draftScope?: string };
    canComment: boolean;
    reviewSessionsAvailable?: boolean;
    reviewSession?: ReviewSessionView;
    /** Review link of the project on uier: signs in and comes back (add `url`) */
    signInUrl: string;
    /** The toolbar's language: the project's default and a member's own choice (older APIs send none: English) */
    language?: ToolbarLanguageInfo;
};
