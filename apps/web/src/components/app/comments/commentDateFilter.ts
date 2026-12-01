export const commentDateFields = ['created', 'completed', 'updated'] as const;
export const commentDatePresetDays = { 'last-7': 7, 'last-30': 30, 'last-90': 90, 'older-30': 30, 'older-90': 90 } as const;

type DateField = typeof commentDateFields[number];
type DatePreset = keyof typeof commentDatePresetDays;
export const commentDatePresets = Object.keys(commentDatePresetDays) as DatePreset[];
export type CommentDateFilter = { field: DateField } & (
    { range: DatePreset } | { range: 'custom'; from: string; to: string; zone: string }
);

export function validCalendarDate(value: string) {
    if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const time = Date.parse(`${value}T00:00:00Z`);
    return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function parseCommentDateFilter({ dateField, dateRange, dateFrom, dateTo, dateZone }: Record<string, string | string[] | undefined>): CommentDateFilter | undefined {
    const field = commentDateFields.find(value => value === dateField);
    if (!field) return;
    const preset = commentDatePresets.find(value => value === dateRange);
    if (preset) return { field, range: preset };
    if (dateRange !== 'custom' || typeof dateFrom !== 'string' || typeof dateTo !== 'string'
        || !validCalendarDate(dateFrom) || !validCalendarDate(dateTo) || dateFrom > dateTo) return;
    const zone = dateZone ?? 'UTC';
    if (typeof zone !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_+/-]{0,99}$/.test(zone)) return;
    try { new Intl.DateTimeFormat('en', { timeZone: zone }); } catch { return; }
    return { field, range: 'custom', from: dateFrom, to: dateTo, zone };
}

/** Includes empty keys so applying a preset or clearing it also removes old custom dates from the URL. */
export function commentDateParams(filter?: CommentDateFilter) {
    const custom = filter?.range === 'custom' ? filter : undefined;
    return { dateField: filter?.field, dateRange: filter?.range, dateFrom: custom?.from, dateTo: custom?.to, dateZone: custom?.zone };
}

export type CommentDateBounds = { field: DateField; from?: number; until?: number };

type CommentDates = { createdAt?: string; completedAt?: string; updatedAt?: string; resolved?: boolean };

export function matchesCommentDate(comment: CommentDates, bounds: CommentDateBounds) {
    // Same dates as the query API: a reopened thread keeps its recorded completion.
    const dates = bounds.field === 'created' ? [comment.createdAt] : bounds.field === 'updated' ? [comment.updatedAt, comment.createdAt]
        : [comment.completedAt, ...(comment.resolved ? [comment.updatedAt, comment.createdAt] : [])];
    const time = dates.map(date => Date.parse(date ?? '')).find(Number.isFinite);
    return time !== undefined && (bounds.from === undefined || time >= bounds.from) && (bounds.until === undefined || time < bounds.until);
}
