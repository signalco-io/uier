import { countSources } from '@/src/lib/guides/privateCommentCounts';
import { InlineLink, PageSection } from '../ContentPage';
import { CommentCounts } from '../guides/CommentCounts';
import { sidebarDemo } from './content';

export function MarkerSidebarExample() {
    return (
        <PageSection id="sidebar-example" title={sidebarDemo.title} wide lead={
            <>{sidebarDemo.decision} In <InlineLink href={countSources.changes}>pull request 809</InlineLink>, we made the sidebar count only the open threads each person can read.</>
        }>
            <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
                <div className="min-w-0">
                    <figure>
                        <video className="aspect-video w-full rounded-2xl border bg-muted focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                            aria-label={sidebarDemo.title} controls playsInline preload="none" poster={sidebarDemo.poster} src={sidebarDemo.video}>
                            <track kind="captions" label="English" srcLang="en" src={sidebarDemo.captions} />
                        </video>
                        <figcaption className="mt-3 flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
                            <span>Test project · 35 seconds · No audio</span>
                            <InlineLink href={sidebarDemo.video}>Open the video (MP4)</InlineLink>
                        </figcaption>
                    </figure>
                    <details className="mt-2 text-sm">
                        <summary className="cursor-pointer py-3 font-medium">Video transcript</summary>
                        <ol className="flex flex-col gap-3 leading-relaxed text-muted-foreground">
                            {sidebarDemo.transcript.map(cue => (
                                <li key={cue.time} className="flex gap-4">
                                    <span className="shrink-0 tabular-nums">{cue.time}</span>
                                    <span>{cue.text}</span>
                                </li>
                            ))}
                        </ol>
                    </details>
                </div>
                <div className="flex min-w-0 flex-col gap-4 text-sm leading-relaxed text-muted-foreground">
                    <h3 className="text-xl font-semibold tracking-tight text-foreground">Read the tests</h3>
                    <figure className="flex flex-col gap-4">
                        <figcaption>{sidebarDemo.test}</figcaption>
                        <CommentCounts />
                    </figure>
                    <p>{sidebarDemo.browser}</p>
                    <div className="flex flex-wrap gap-x-5 gap-y-2">
                        <InlineLink href={countSources.fixture}>API test</InlineLink>
                        <InlineLink href={countSources.browser}>Browser test</InlineLink>
                    </div>
                </div>
            </div>
        </PageSection>
    );
}
