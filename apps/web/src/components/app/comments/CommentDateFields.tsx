'use client';

import { useId, useState } from 'react';
import { Button } from '@/src/components/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/src/components/ui/field';
import { Input } from '@/src/components/ui/input';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/src/components/ui/select';
import { useAppI18n } from '@/src/lib/i18n/client';
import type { AppLanguage } from '@/src/lib/i18n/languages';
import type { AppTranslator } from '@/src/lib/i18n/types';
import { commentDateFields, commentDatePresetDays, commentDatePresets, validCalendarDate, type CommentDateFilter } from './commentDateFilter';

const fieldLabels = { created: 'Created', completed: 'Completed', updated: 'Last activity' } as const;
type DateRange = CommentDateFilter['range'] | 'any';

function rangeLabel(range: DateRange, t: AppTranslator) {
    if (range === 'any') return t('Any time');
    if (range === 'custom') return t('Custom range');
    const days = commentDatePresetDays[range];
    return range.startsWith('last-') ? t('Last {days} days', { days }) : t('Older than {days} days', { days });
}

export function commentDateChip(filter: CommentDateFilter, language: AppLanguage, t: AppTranslator) {
    const name = t(fieldLabels[filter.field]);
    if (filter.range !== 'custom') return { name, value: rangeLabel(filter.range, t) };
    // The chip formats calendar dates, independently of the browser's time zone.
    const formatter = new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : language, { dateStyle: 'medium', timeZone: 'UTC' });
    return { name, value: formatter.formatRange(new Date(filter.from), new Date(filter.to)) };
}

export function CommentDateFields({ initial, onApply }: { initial?: CommentDateFilter; onApply: (filter?: CommentDateFilter) => void }) {
    const { t } = useAppI18n();
    const id = useId();
    const [field, setField] = useState(initial?.field ?? 'created');
    const [range, setRange] = useState<DateRange>(initial?.range ?? 'any');
    const [from, setFrom] = useState(initial?.range === 'custom' ? initial.from : '');
    const [to, setTo] = useState(initial?.range === 'custom' ? initial.to : '');
    const zone = initial?.range === 'custom' ? initial.zone : Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const datesValid = validCalendarDate(from) && validCalendarDate(to);
    const reversed = datesValid && from > to;
    const next = range === 'any' ? undefined : range === 'custom' ? { field, range, from, to, zone } as const : { field, range };
    const canApply = JSON.stringify(next) !== JSON.stringify(initial) && (range !== 'custom' || datesValid && !reversed);
    const fieldOptions = commentDateFields.map(value => ({ value, label: t(fieldLabels[value]) }));
    const ranges: DateRange[] = ['any', ...commentDatePresets, 'custom'];
    const rangeOptions = ranges.map(value => ({ value, label: rangeLabel(value, t) }));

    return (
        <form onSubmit={event => { event.preventDefault(); if (canApply) onApply(next); }}>
            <FieldSet className="min-w-0 gap-2">
                <FieldLegend variant="label" className="mb-2">{t('Date')}</FieldLegend>
                <FieldGroup className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2">
                    <Select value={field} items={fieldOptions} onValueChange={value => { if (value) setField(value); }}>
                        <SelectTrigger aria-label={t('Date field')} className="w-full pointer-coarse:min-h-11"><SelectValue /></SelectTrigger>
                        <SelectContent align="start" alignItemWithTrigger={false}><SelectGroup>{fieldOptions.map(({ value, label }) => (
                            <SelectItem className="pointer-coarse:min-h-11" key={value} value={value}>{label}</SelectItem>
                        ))}</SelectGroup></SelectContent>
                    </Select>
                    <Select value={range} items={rangeOptions} onValueChange={value => { if (value) setRange(value); }}>
                        <SelectTrigger aria-label={t('Date range')} className="w-full pointer-coarse:min-h-11"><SelectValue /></SelectTrigger>
                        <SelectContent align="end" alignItemWithTrigger={false}><SelectGroup>{rangeOptions.map(({ value, label }) => (
                            <SelectItem className="pointer-coarse:min-h-11" key={value} value={value}>{label}</SelectItem>
                        ))}</SelectGroup></SelectContent>
                    </Select>
                </FieldGroup>
                {range === 'custom' && <FieldGroup className="gap-2">
                    <Field className="gap-1">
                        <FieldLabel htmlFor={`${id}-from`}>{t('Start date')}</FieldLabel>
                        <Input id={`${id}-from`} type="date" min="0001-01-01" max={to || '9999-12-31'} value={from} required
                            aria-describedby={`${id}-zone`} className="pointer-coarse:min-h-11" onChange={event => setFrom(event.target.value)} />
                    </Field>
                    <Field data-invalid={reversed || undefined} className="gap-1">
                        <FieldLabel htmlFor={`${id}-to`}>{t('End date')}</FieldLabel>
                        <Input id={`${id}-to`} type="date" min={from || '0001-01-01'} max="9999-12-31" value={to} required
                            aria-invalid={reversed || undefined} aria-describedby={reversed ? `${id}-error ${id}-zone` : `${id}-zone`}
                            className="pointer-coarse:min-h-11" onChange={event => setTo(event.target.value)} />
                        {reversed && <FieldError id={`${id}-error`}>{t('End date must be on or after the start date.')}</FieldError>}
                    </Field>
                    <FieldDescription id={`${id}-zone`}>{t('Dates use {zone}.', { zone })}</FieldDescription>
                </FieldGroup>}
                <Button type="submit" size="sm" variant="outline" disabled={!canApply} className="self-end pointer-coarse:min-h-11">{t('Apply date filter')}</Button>
            </FieldSet>
        </form>
    );
}
