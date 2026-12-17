'use client';

import { useState } from 'react';
import { Button } from '@uier/ui-primitives/Button';
import { Input } from '@uier/ui-primitives/Input';
import { CopyableGuideText } from '../guides/CopyableGuideText';

const results = ['Not checked', 'Pass', 'Finding'] as const;
type Entry = { check: string; result: typeof results[number]; note: string };

export function ReviewChecklist({ title, checks }: { title: string; checks: string[] }) {
    const [scope, setScope] = useState('');
    const [entries, setEntries] = useState<Entry[]>(() => checks.map(check => ({ check, result: 'Not checked', note: '' })));
    function update(index: number, patch: Partial<Entry>) {
        setEntries(current => current.map((entry, i) => i === index ? { ...entry, ...patch } : entry));
    }
    const [unchecked, passed, findings] = results.map(result => entries.filter(item => item.result === result).length);
    const progress = `${passed} passed · ${findings} ${findings === 1 ? 'finding' : 'findings'} · ${unchecked} unchecked`;
    const report = [
        title, scope.trim(), progress, '',
        ...entries.map(({ result, note, check }) => `[${result}] ${check}${note.trim() ? '\n  ' + note.trim() : ''}`),
        '', 'Manual review notes only. The release decision stays with your team.'
    ].join('\n');

    return <div data-uier-capture-exclude="" className="flex min-w-0 flex-col gap-5">
        <Input fullWidth label="Review scope and environment" placeholder="Booking on staging, mobile Safari" autoComplete="off"
            value={scope} onChange={event => setScope(event.target.value)} className="flex min-h-11 items-center focus-within:ring-2 focus-within:ring-ring" />
        <div className="divide-y rounded-2xl border">
            <p role="status" className="px-4 py-3 text-sm font-medium tabular-nums">{progress}</p>
            {entries.map(({ check, result: selected, note }, i) => <div key={check} className="flex flex-col gap-3 p-4">
                <p id={`check-${i}`} className="text-sm leading-relaxed">{check}</p>
                <div role="group" aria-labelledby={`check-${i}`} className="flex flex-wrap gap-1">
                    {results.map(result => <Button key={result} type="button" size="lg" className="px-3"
                        variant={selected === result ? 'solid' : 'outlined'}
                        aria-pressed={selected === result} onClick={() => update(i, { result })}>
                        {result}
                    </Button>)}
                </div>
                <Input fullWidth aria-label={`Notes for ${check.split(':')[0]}`} placeholder="Observation or next action" autoComplete="off"
                    value={note} onChange={event => update(i, { note: event.target.value })}
                    className="flex min-h-11 items-center focus-within:ring-2 focus-within:ring-ring" />
            </div>)}
        </div>
        <CopyableGuideText text={report} label="Copy review notes">
            <pre tabIndex={0} aria-label="Review notes" className="max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-muted p-4 text-sm leading-relaxed [overflow-wrap:anywhere]">{report}</pre>
        </CopyableGuideText>
    </div>;
}
