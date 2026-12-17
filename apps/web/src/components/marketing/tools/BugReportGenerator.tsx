'use client';

import { useState } from 'react';
import { Input } from '@uier/ui-primitives/Input';
import { CopyableGuideText } from '../guides/CopyableGuideText';

const prompts = [
    ['Title', 'One observable problem'],
    ['Page and environment', 'Safe address and deployed version'],
    ['Where', 'Element, area or selected words'],
    ['Expected', 'What should happen'],
    ['Actual', 'What happened instead'],
    ['Steps to reproduce', 'Start a new line for each step'],
    ['Browser / operating system', 'Include versions if known'],
    ['Viewport / input', 'Screen size, touch or keyboard'],
    ['Evidence', 'What a checked screenshot shows'],
    ['Impact', 'Who is blocked and why']
] as const;
const steps = 'Steps to reproduce';

export function BugReportGenerator() {
    const [values, setValues] = useState<Record<string, string>>({});
    const report = prompts.map(([label]) => {
        const value = values[label]?.trim() || 'unknown';
        if (label !== steps) return `${label}: ${value}`;
        const lines = value.split('\n').map(line => line.trim()).filter(Boolean);
        return `\n${label}:\n${lines.map((step, index) => `${index + 1}. ${step}`).join('\n')}\n`;
    }).join('\n');

    return <div data-uier-capture-exclude="" className="grid min-w-0 items-start gap-6 lg:grid-cols-2">
        <div className="grid min-w-0 gap-4 rounded-2xl border p-4 sm:grid-cols-2 sm:p-6">
            {prompts.map(([label, placeholder]) => {
                const props = { placeholder, value: values[label] ?? '', autoComplete: 'off' };
                function update(value: string) {
                    setValues(current => ({ ...current, [label]: value }));
                }
                if (label === steps) return <label key={label} className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
                    {label}
                    <textarea {...props} rows={4} onChange={event => update(event.target.value)}
                        className="w-full rounded-md border bg-background px-3 py-2 font-normal placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring" />
                </label>;
                return <div key={label} className={label === 'Title' ? 'min-w-0 sm:col-span-2' : 'min-w-0'}>
                    <Input {...props} fullWidth label={label} onChange={event => update(event.target.value)}
                        className="flex min-h-11 items-center focus-within:ring-2 focus-within:ring-ring" />
                </div>;
            })}
        </div>
        <div className="min-w-0 lg:sticky lg:top-24">
            <CopyableGuideText text={report} label="Copy generated report">
                <pre tabIndex={0} aria-label="Generated report" className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-xl bg-muted p-4 text-sm leading-relaxed [overflow-wrap:anywhere]">{report}</pre>
            </CopyableGuideText>
        </div>
    </div>;
}
