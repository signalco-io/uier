import { LockKeyholeIcon, MessageSquareIcon } from 'lucide-react';
import { countViews } from '@/src/lib/guides/privateCommentCounts';

/** Counts are text for assistive technology. The icons align the same six threads across rows. */
export function CommentCounts() {
    return (
        <div className="w-full max-w-md overflow-hidden rounded-2xl border bg-background">
            <table className="w-full text-center text-sm tabular-nums">
                <caption className="sr-only">Open comments by view</caption>
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                    <tr>
                        <th scope="col" className="py-3 pl-3 text-left font-medium">View</th>
                        <th scope="col" className="px-1 font-medium">Shared</th>
                        <th scope="col" className="px-1 font-medium">Private</th>
                        <th scope="col" className="pr-3 text-right font-medium">Total</th>
                    </tr>
                </thead>
                <tbody>
                    {countViews.map(view => (
                        <tr key={view.label} className="border-t">
                            <th scope="row" className="py-3 pl-3 text-left font-medium">{view.label}</th>
                            <td>
                                <span className="sr-only">{view.shared}</span>
                                <span aria-hidden="true" className="flex justify-center gap-1 text-muted-foreground">
                                    {Array.from({ length: view.shared }, (_, i) => <MessageSquareIcon key={i} size={15} strokeWidth={1.75} />)}
                                </span>
                            </td>
                            <td>
                                <span className="sr-only">{view.private}</span>
                                <span aria-hidden="true" className="flex justify-center gap-1">
                                    {[0, 1].map(i => i < view.private
                                        ? <LockKeyholeIcon key={i} size={15} strokeWidth={1.75} />
                                        : <span key={i} className="size-[15px] rounded-sm border border-dashed border-muted-foreground" />)}
                                </span>
                            </td>
                            <td className="pr-3 text-right">
                                <span className="inline-flex size-7 items-center justify-center rounded-lg bg-muted font-semibold">{view.shared + view.private}</span>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
