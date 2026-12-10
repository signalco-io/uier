import { publicPageMetadata } from '@/src/lib/metadata';
import { brand } from '@uier/brand';
import { LegalDocument } from '../../../../../src/components/legal/LegalDocument';
import { KnownPages } from '../../../../../src/knownPages';

// Describes what the site, the comments API and the app actually do (apps/web/src/lib/comments,
// apps/web/src/lib/app, README "Comments API" and "The app"). Change this page when what is collected,
// where it is stored or for how long changes.

export const metadata = publicPageMetadata('/legal/privacy-policy', {
    title: 'Privacy policy',
    description: `What ${brand.domain} collects, why, where it is stored and for how long.`
});

export default function PrivacyPolicyPage() {
    return (
        <LegalDocument href={KnownPages.LegalPrivacyPolicy} title="Privacy policy" effective="10 December 2026">
            <p>
                Aleksandar Toplek personally operates and funds {brand.domain} from Croatia as a free,
                noncommercial {brand.parent.name} project.
                He is the data controller for accounts, sign-in, service security, support and feedback on
                uier&rsquo;s own pages. For questions or to exercise your rights, email{' '}
                <a href={`mailto:${brand.contact.privacy}`}>{brand.contact.privacy}</a>.
            </p>
            <p>
                In a customer project, the organisation or person running the review decides why feedback is
                collected, who can see it and which services receive it. We process project data on their
                instructions under the <a href={`${KnownPages.LegalTermsOfService}#data-processing`}>data
                processing agreement</a>. If a customer runs a review on behalf of a client, that client may
                be the controller. Ask the organisation that invited you for its privacy notice. You can also
                contact us and we will pass your request to the customer.
            </p>
            <p>
                You can browse the public site without an account. To use features that require sign-in,
                you need to provide the account details described below. If an admin invites you, we receive
                your email address and access role from the workspace. When you choose an external sign-in
                provider, it supplies the profile details described below. Feedback, screenshots and replies
                can also contain information about you supplied by reviewers or connected project tools.
            </p>

            <h2>Browser extension</h2>
            <p>
                If you use the desktop browser extension, it sends the current site origin to find
                projects you can access only when you open the extension. Start review activates that
                tab. Submitted comments, selected text, anchors, reviewed page details and screenshots
                use the same project access and retention rules described below. The extension captures
                the visible viewport for feedback evidence and requests no browser history or cookie access.
            </p>
            <p>
                When you create a project from the extension, it sends the site origin, the project name and
                the workspace you choose, with a random id for the request. The extension keeps that id in its
                session storage until you sign out or the browser session ends, so the same request can be sent
                again. The server keeps a receipt of the request for 30 days, so a repeated request creates no
                second project. The receipt holds your account id, the project and workspace ids, a hash of the
                request and its time, and no name or address. An hourly count of these requests is kept under
                your account id for about an hour. A marker with the project id and its creation time stays in
                the workspace until 31 days after the request. Both stay for that time if the project is deleted
                or transferred. If a request is interrupted before its project exists and is not sent again, the
                project code it reserved stays reserved with the workspace id.
            </p>
            <p>
                The extension stores its refresh credential and pending renewal attempt in restricted
                extension local storage to keep you signed in across browser restarts. Access credentials,
                active tabs and unsent text drafts stay in extension session storage, separate from the
                reviewed site. Drafts expire after seven days or when the
                browser session ends, whichever comes first. Images and recordings are never stored in drafts.
                Sign-out clears both credential stores and revokes the server session. Access credentials
                last 15 minutes; renewal rotates the refresh credential. The separate server session ends
                after 30 days without renewal or one year after sign-in. The server stores only hashes of
                refresh credentials and renewal attempts; rotated records expire with their original
                token window, at most 30 days. One-use sign-in handoffs last up to 60 seconds. Older
                sessions keep their eight-hour limit until you sign in again with an updated package.
                Browser verification uses BotID on uier, with cookies omitted.
            </p>

            <h2>In short</h2>
            <ul>
                <li>Reading the public marketing pages sets no cookies and stores nothing in your browser.</li>
                <li>Guest feedback on our public pages is public. Feedback you leave while signed in to {brand.name} is private to you and the uier team.</li>
                <li>Feedback in uier&rsquo;s own feedback projects expires 90 days after its last change, including signed-in feedback. Our starter threads and their replies stay until we remove them.</li>
                <li>
                    Comments in a project, on a site that uses {brand.name}, are visible only to the people the
                    project allows, and stay until they are deleted.
                </li>
                <li>
                    Commenting on {brand.domain} needs no account. If you sign in to the {brand.name} app, we store your
                    email address, name and, if you have one, profile picture to sign you in and show who you work with. If you sign in with Google, we
                    also store your Google account id and address. If you sign in with Microsoft, we store a
                    hash of your Microsoft identity and its suggested email address.
                </li>
                <li>We do not show ads, sell data or follow you to other sites.</li>
            </ul>

            <h2>What we collect</h2>
            <h3>Comments and replies</h3>
            <p>When you post a comment or a reply with the toolbar, we store:</p>
            <ul>
                <li>the text you write and, for a comment on selected text, the words you selected;</li>
                <li>
                    the page it belongs to and where it is pinned. By default this is the domain and path. A project
                    owner can additionally choose non-sensitive query fields and hash routes that identify a view.
                    Tracking, review activation and recognized credential fields are excluded. For other query fields
                    on a project's page, only their names are stored, never their values, so the project's admins can
                    choose which ones identify a view.
                </li>
                <li>
                    if you or an allowed editor reattach a comment, the new position, original and immediately
                    previous anchors (including selected text), last change time and change count. This context
                    follows the comment&rsquo;s visibility and retention. Reattachment keeps messages and saved images;
                </li>
                <li>
                    if a member requests a fix check, the latest request and revision, requester and
                    reviewer identities, request time, optional short summary and fix link, outcome,
                    and latest decision actor and time, including an explicit admin override. This
                    follows the thread&rsquo;s visibility and retention; ordinary Done does not record
                    reviewer confirmation. Fix links are not fetched or embedded automatically;
                </li>
                <li>when it was posted or edited, and the time in your browser when feedback capture started;</li>
                <li>
                    details about the device it came from, worked out in your browser by the toolbar: its size
                    (desktop, tablet or mobile), the window size, the pixel ratio, the browser name and version, the
                    operating system and its version, the model of a phone or tablet when the browser reports it,
                    whether you used touch or a mouse, your light or dark colour scheme, whether reduced motion is on,
                    and the language the page declares. These help reproduce what you saw. We do not store the
                    browser&rsquo;s user-agent string, your IP address or anything worked out from it such as your
                    location, and we do not collect fonts, graphics hardware, time zone or other details that would
                    tell one browser from another;
                </li>
                <li>an author id: your account id when signed in on {brand.domain}, otherwise a hash of the random token in your <code>__Host-uier_visitor</code> cookie;</li>
                <li>
                    a screenshot of the part of the page the comment is about, when capture succeeds. Capture starts
                    automatically in your browser when you start a comment, rewrite, feedback or bug report. It can
                    include what is visible in that part of the page. The comment box shows the screenshot as a thumbnail
                    that you can preview; remove it before posting (in browser extension version 0.1.9 and earlier,
                    turn off Attach screenshot) and the automatic screenshot is not sent. An image or recording you
                    attach yourself is still sent. The
                    image is sent only when you post the feedback; discarding an unsent comment saves no image. Replies can also include images you attach. On saved feedback,
                    its author or a workspace admin can supply an uploaded or pasted image, or save a redacted replacement.
                    We read clipboard images only when you choose Paste image or paste an image into saved feedback.
                    Every image is decoded and re-encoded on our server before storage. We keep only the first frame
                    and remove embedded metadata, including location, camera and author tags, and trailing data.
                    Supplied images follow the same visibility and retention rules. The original stays until replacement
                    succeeds, then we delete the previous image. Failed image deletes are retried by our scheduled cleanup. We expose no image history. Replacement cannot remove
                    copies another person already downloaded. Image editing stays in memory in your browser until saved.
                </li>
            </ul>
            <p>
                On public guest feedback, other visitors see the text, the time, the device size, the window size (so a reviewer can see
                the page as you saw it), the screenshot if there is one, and a guest name such as &ldquo;Guest
                3F2A&rdquo;, derived from the author id. If you are signed in on {brand.domain}, comments and replies show your current account name.
                Signed-in feedback on our site and app is private to its author and the uier team. Public and guest views never expose the author id, browser,
                operating system, device model, input, colour scheme, reduced motion, page language, pixel ratio or capture-start time.
                Authorized members of a project can view and copy those reproduction details for that project, except the author id. Unsupported browser details are shown
                as unknown. The copied page link contains only the stored page path and any approved view state, with no review tokens. Comments on the public
                site left as a guest are public, so do not put personal information in them.
            </p>

            <h3>Screen recordings</h3>
            <p>
                You can explicitly record a screen, window or tab, or attach an existing MP4 or WebM video,
                to a comment or reply. Built-in recording asks for browser permission, captures no microphone
                or tab audio, and ends when the recording page unloads. An uploaded video can contain audio and embedded file metadata.
                You can preview and discard the recording before sending. Recording files stay in browser
                memory until you send them; a send uploads the video and its type, size, duration and dimensions.
            </p>
            <p>
                Recordings can include anything visible in the selected surface, including personal or
                confidential information. They have the same visibility as their comment: guest feedback on
                our public pages is public, while signed-in feedback and customer projects follow the access
                rules above. We store video bytes privately in Azure Blob Storage in Europe and only references
                and metadata in Cosmos DB. Playback uses temporary, read-only links after an access check.
                Recordings are not sent to our AI providers. Slack recording uploads are currently unavailable.
            </p>
            <p>
                Deleting the message or thread removes access to its recording and schedules deletion of the
                file. Expired threads and abandoned uploads are cleaned up by a scheduled sweep; failed file
                deletes are retried. Upload sessions and daily counters contain identifiers and bounded metadata,
                and expire after cleanup. Done and Archive keep the recording with the thread. Recordings have
                no in-product redaction; discard a draft before sending or delete the saved message.
            </p>

            <h3 id="file-reviews">Files, versions and approvals</h3>
            <p>
                A project member can upload a file for review or import selected Figma frames. We keep
                the original file or imported snapshot, earlier published versions, previews and comments.
                An original can include personal information in embedded metadata, attachments, audio or
                email headers. The rules for stripping metadata from comment screenshots apply only to those
                screenshots. PDF previews contain searchable text generated locally from page images.
                For a Figma import we use the member&rsquo;s token to request the selected material from Figma.
                We retain the source reference and selection with the version. We discard the token after the request.
            </p>
            <p>
                If a project enables incoming test email, Cloudflare routes the full message and its
                delivery address to uier. We keep the original message as a file. Its preview can show
                the sender, subject, message text, embedded images and link destinations. Project access
                settings control who can view each file. Someone with a valid share link can see the
                material within its scope. Downloading an original requires permission to do so.
            </p>
            <p>
                When a project asks for approval, it supplies reviewers&rsquo; account identities or external
                reviewers&rsquo; names and email addresses. We send invitations, reminders and identity
                verification links. We store the roster, version, deadlines, decisions, explanations and
                decision history. Authorised reviewers can view and export the review record within their
                access scope. Exports omit reviewer mailbox addresses from the roster. Closing a round
                preserves its history. Deleting the file or project removes access and starts cleanup of
                stored files, previews and approval records. Copies already exported can remain with recipients.
            </p>

            <h3>Teams and workspace access</h3>
            <p>
                We store workspace team names, descriptions, selected project ids, membership ids and an optional
                Internal or External relationship label set by a workspace admin. The label belongs to that workspace.
                Teams manage signed-in project access. Guest-link visitors are separate identities; an invitation
                does not transfer visitor comments, screenshots or read history to an account.
            </p>
            <p>
                Workspace admins can see team rosters and access history. Access history records the acting account,
                time, action, target ids and before/after access changes for 180 days. It contains no invitation tokens,
                credentials, comment text or screenshots. Removing a member removes their active team relationships;
                authored feedback stays under its existing retention rules. Deleted team ids and invitation revocation
                markers remain to prevent old links or references from restoring access. Erasure requests cover this
                metadata and history, subject to applicable retention requirements. Removing member access cannot retract
                information already delivered to a browser or email, or disable a project that still permits guest links.
            </p>

            <h3>Composer drafts and retries</h3>
            <p>
                The toolbar stores draft text and anchors in the current site&rsquo;s local storage for seven days
                after the last change, scoped to the project, authorized reviewer, page and item. Edit drafts also
                retain the original message text to detect conflicting edits. Discard, posting and toolbar sign-out
                clear relevant drafts. The app also stores reply text and selected mentions for seven days, scoped to
                its deployment, project, signed-in account and thread. App sign-out clears these app drafts on this
                browser origin. Drafts do not synchronize between the app and reviewed sites. Expired data is removed
                on next use. Site scripts can read
                local storage. If storage is unavailable, drafts remain only while the page stays open.
            </p>
            <p>
                Draft images, recordings and device details are kept only in memory. Reopening a draft refreshes automatic
                capture from the current page and viewport. Nothing is sent
                automatically after reload. The server keeps submission hashes and item ids for 30 days to prevent
                duplicate comments and replies when a response is lost. Receipts contain no message text or images.
            </p>
            <p>
                Project comments also keep internal change versions and pending-work markers. When a project
                thread is deleted, a text-free record of its project id, thread id and deletion version can remain
                for up to 30 days so queued synchronization work can recognize the deletion. This record contains
                no comment text, image or author details.
            </p>

            <h3>Review sessions</h3>
            <p>
                When you choose Add to session, we save the comment and its attachments to your project.
                People with access to the thread can see it before the review is sent. Members can return
                to an open session on another device. Guests use the same browser identity. Email notifications,
                connected-service delivery and coding tool event delivery for these comments wait until someone
                authorized chooses Send review. Discarding an open session removes its pending comments,
                replies and attachments. Sent comments follow their usual retention rules.
            </p>

            <h3>The visitor cookie</h3>
            <p>
                Starting a draft keeps a random visitor token in local storage to recover a lost response.
                Opening a thread without an existing guest identity or session creates no identity. Your first
                comment, reply or explicit Mark as read or Mark all as read action can set the <code>__Host-uier_visitor</code> cookie. The toolbar
                also sends its local visitor token in the <code>X-Uier-Visitor</code> header. An existing cookie takes
                precedence. The token recognises your feedback and read state; the server checks each action&rsquo;s
                author, member and admin permissions separately. We store a hash of the token, never the token
                itself. The <a href={KnownPages.LegalCookiePolicy}>cookie policy</a> has
                the details.
            </p>

            <p>Project feedback keeps its recorded source origin. Removing a site address does not delete its feedback or move it to another site. The inbox environment filter is saved in browser storage until you clear site data; app filters stay in the page URL.</p>
            <h3>Your account in the app</h3>
            <p>When you sign in to the {brand.name} app at {brand.domain}/app, we store:</p>
            <ul>
                <li>your email address, and the name shown with your work (it starts as the part of your email before the @, and you can change it);</li>
                <li>
                    your profile picture, if you upload one on your Account page or one comes from Google or Microsoft (below).
                    We keep only a copy we make: a square of at most 256 pixels, without the original file or its
                    metadata. Signed-in people of the app see it where your name is shown. Replacing or removing it
                    deletes the previous copy from our storage at once; browsers that already showed it may keep
                    their own cached copy;
                </li>
                <li>when your account was created;</li>
                <li>
                    your workspace and the projects in it: their names, optional client names, the site addresses you add, their environment labels and explicit alias groups, and their settings.
                    To show a project&rsquo;s icon, our servers request the page at its main address and the icon it declares,
                    with no cookies or details about you, so your browser does not contact the site for it. The icon stays
                    in our server&rsquo;s memory for up to a day and in your browser&rsquo;s cache.
                </li>
            </ul>
            <p>
                To sign you in, we email you a link and an eight-digit code. We store only a hash of the link token
                and a keyed hash of the code. Both are deleted when either is used, after five wrong codes, or
                after 15 minutes. The HttpOnly <code>__Host-uier_sign_in_request</code> cookie binds the code to the browser that asked for it.
                A new request replaces this binding; signing in removes it. We count code attempts with hashed
                request counters to limit guessing. Signing in sets the <code>__Host-uier_session</code> cookie, which keeps
                you signed in. The <code>__Host-uier_last_sign_in</code> cookie remembers only which option you
                signed in with, so the sign-in page can mark it; it stays after you sign out.
                The <code>__Host-uier_workspace</code> cookie remembers your selected workspace.
                If you sign in to several accounts in this browser, up to four additional cookies
                hold their signed credentials for account switching. Each expires with its original sign-in.
                The <a href={KnownPages.LegalCookiePolicy}>cookie policy</a> lists lifetimes and the temporary reads of old cookie names. We count
                sign-in emails per address and per IP address to stop abuse, in the same way as comments below.
            </p>
            <p>
                If you choose Sign in with Google, you sign in at Google, which tells us your Google account id, your
                email address and whether Google verified it, your Google Workspace domain if you have one, your name,
                your profile picture and, where Google provides it, when you last signed in to Google. We store the account id, that address (shown on your Account page) and when you
                linked the account. An account created for a Gmail or Google Workspace address takes your Google name
                as its display name. When you first sign in with Google or link it, and your account has no picture
                yet, we copy your Google profile picture once as your picture; later sign-ins never change it. We do
                not store any Google token. During sign-in we keep hashes of
                the values that tie Google&rsquo;s answer to your request for up to 10 minutes, and the HttpOnly
                <code>__Host-uier_google_sign_in</code> cookie ties them to your browser. For any other address, we keep
                the Google account id, address and that copy of your picture for up to 15 minutes while you confirm the address with an email
                code; the Google account is linked only in the browser that asked. We count Google sign-in attempts per
                IP address. Linking Google from your Account page needs a sign-in from the last 10 minutes. The time
                you last signed in to Google stays in your session cookie only: adding a passkey, linking a
                sign-in method and deleting your account need a recent sign-in, and a Google sign-in counts
                when Google confirms it was recent. Otherwise we ask for a passkey or an email code. You can
                unlink Google there at any time; email sign-in stays available.
            </p>
            <p>
                If you choose Sign in with Microsoft, you sign in at Microsoft with a work, school or personal
                account. Microsoft tells us your account and tenant ids, a suggested email or username, profile
                details and, where Microsoft provides it, when you last signed in there. We store a hash of your sign-in identity, its suggested address for display and when you
                linked it. When you first sign in with Microsoft or link it, and your account has no picture yet, we
                use that sign-in&rsquo;s access token once to copy your Microsoft profile photo, if you have one, as
                your picture. We store no Microsoft tokens or other profile details. Your first sign-in confirms an
                email address you choose before linking; an email claim alone never grants access to your account.
                We keep sign-in hashes for up to 10 minutes and an identity waiting for email confirmation, with
                that copy of your photo, for up to 15 minutes. The HttpOnly <code>__Host-uier_microsoft_sign_in</code> cookie binds these to your
                browser. Only the browser that requested the email can link the identity. We count starts per IP
                address. Linking from Account needs a sign-in from the last 10 minutes. The time you last signed in
                at Microsoft stays in your session cookie only and is used the same way as Google&rsquo;s above.
                You can unlink Microsoft there at any time; email sign-in stays available.
            </p>
            <p>
                You can also sign in with a passkey that you add on your Account page. A passkey is a key pair: its
                private key stays on your device or in your password manager. We store its public key and credential
                id, a signature counter, how your device can reach it (such as built in or USB), the authenticator
                model it reports, whether it is synced, the name you give it, and when it was added and last used.
                Your fingerprint, face or screen lock only unlocks the passkey on your device; none of it reaches us.
                Each passkey prompt uses a one-time challenge that we keep for at most five minutes, bound to your
                browser by the HttpOnly <code>__Host-uier_passkey_challenge</code> cookie. The sign-in page asks for
                one when it opens, so your browser can offer your passkeys in the email field. Adding a passkey
                needs a sign-in from the last 10 minutes. We count passkey attempts per IP address to stop abuse.
                Removing a passkey deletes it from our records at once.
            </p>
            <p>
                When an admin of a workspace invites you, we store your email address, the role and projects they
                chose, and who invited you, and we email you the invitation link. We store only a hash of the token
                in the link. The invitation is deleted when you accept it, when the admin revokes it, or after 7
                days. Accepting it creates your account if you don&rsquo;t have one yet.
            </p>
            <p>
                A workspace admin can add the domain of their own email (such as example.com) so that colleagues
                can join the workspace. We store the domain, the teams people who join get, who added it and when,
                and record it in the workspace&rsquo;s access history. Adding a domain, and joining through one, need a
                sign-in from the last 10 minutes that confirmed your email address: an email code or link, an
                invitation link, or Google confirming the address for its Google Workspace domain. After such a
                sign-in, we look up the domain of your account email. If a workspace offers it, we show you only that
                workspace&rsquo;s name, and you choose whether to join. Nobody in that workspace learns
                that you signed in unless you join. If you do, the workspace&rsquo;s admins see your name and email
                like any member&rsquo;s, and its access history records that you joined through the domain. The
                domain is kept until an admin removes it or the workspace is deleted.
            </p>
            <p>
                Every account automatically joins the uier feedback project as a commenter, so you can review
                uier and find your feedback in the app. No invitation email is sent for this membership. This
                signed-in feedback is visible only to its author and the uier team. Your email is not included
                in toolbar participant suggestions. Guest feedback on public pages is kept separately.
            </p>

            <h3>Comments in projects</h3>
            <p>
                When you comment with the toolbar on a site that uses a {brand.name} project, we store the same
                details as for comments above, and the address of the site you commented on. Members comment
                under their account name, guests under the name they give. Who sees the comments is the
                project&rsquo;s choice: its members, or anyone with its review link. A comment an admin makes
                private is visible only to the project&rsquo;s admins and its author. Members can assign comments
                to eligible members, set their priority and mark them done. We store the priority and the assignee&rsquo;s account id.
                The assignee can add the AI agent working on it with them (Claude, Codex, ChatGPT, Cursor or another), or a coding tool
                connected to their account adds itself: we store its kind, the session id, model and reasoning level it or the assignee entered, who
                set it and when, and the connection that added it. It is removed when the comment is assigned to someone else, is
                shown only to project members and is not sent to connected services. When a connected coding tool posts a reply for
                you, we store with it which agent wrote it and the model and reasoning level it reported (or those of the agent working
                on the comment), and show &ldquo;via&rdquo; and the agent beside your name; only project members see the model and reasoning level, and
                connected services get only your name and the agent. A selected
                @mention stores the recipient&rsquo;s account id and its range in the message text, so names can
                change without changing the recipient. Unsent selections are kept with the browser-local draft
                for up to seven days and are cleared on discard, submission or sign-out. Only signed-in project members can look up participants;
                suggestions contain names and opaque account ids, never email addresses. Assignments and mentions
                do not invite anyone or change access. Private threads can only target people who can already see
                them. Removed participants appear as former members and cannot receive new assignments or mentions.
            </p>
            <p>
                On that site, the toolbar keeps in the browser&rsquo;s local storage a review token while you are
                signed in to the project, or, as a guest, a random visitor id that recognises your comments and
                the name you gave. Signing out in the toolbar removes them.
            </p>
            <p>
                If you are already signed in to {brand.domain}, an empty frame can authenticate you in the
                background on a configured project site. A separate HttpOnly, Secure <code>__Secure-uier_review_sso</code> cookie authorizes only
                this review handoff; we check the requesting site and your current project membership.
                Browsers that block cross-site cookies or frames keep the explicit sign-in link. We do not
                open a popup or request storage access. Toolbar sign-out disables automatic sign-in on that
                site until you use an authenticated review link. A pending link code is kept in tab storage
                for up to ten minutes to survive the reviewed site&rsquo;s own authentication redirects.
                The <a href={KnownPages.LegalCookiePolicy}>cookie policy</a> describes these keys and controls.
            </p>
            <p>
                While a signed-in project member reviews a site with the toolbar, it checks each page they open in their
                browser and saves a summary to the project, which its members see as Page checks in the app: the page&rsquo;s
                address as its comments record it, its title and meta description, whether it asks not to be indexed, how many
                accessibility issues and SEO checks were found, each check&rsquo;s result, and its Core Web Vitals (load
                and response times, layout shift) when they were measured. It does not include the page&rsquo;s other content or who sent it.
                A newer summary of the page replaces it, a project keeps up to 200 pages, and a page not checked again
                for 90 days is deleted. Guests and public viewers do not send summaries.
            </p>
            <p>
                If you choose Check TLS and certificates, your browser sends the reviewed site&rsquo;s public
                hostname to an external checker. The request omits the page path, comments, credentials and
                referrer. The result stays in the toolbar&rsquo;s memory and is excluded from project summaries.
                Opening the external checker in a new tab can also prefill the hostname.
            </p>
            <p>
                A workspace admin can delete a project in its settings after typing its name. We then delete its
                settings, comments, replies, screenshots, page check summaries, notification preferences, subscriptions and delivery
                records, read cursors, author filters, review codes, invitations that name only that project, its
                place in team and member access and in coding tool connections, and its connected-service
                settings, credentials and delivery records. A connection or access token that selected only that
                project is revoked. Its review links and the script on its sites stop working at once. If a step
                fails, a scheduled job repeats it until it completes, using a deletion record that contains only
                identifiers. The project&rsquo;s code and public id stay reserved, without any content or names, so
                they are never given to another project. Access history keeps the change for 180 days.
                The public feedback project on {brand.domain} cannot be deleted this way.
            </p>
            <p>
                Someone who is an admin of two workspaces can transfer a project from one to the other after
                typing its name. Its settings, comments, replies, screenshots, page check summaries, read cursors and notification
                preferences move with it, and its code, public id and review links stay the same. From then on the
                new workspace&rsquo;s admins, and the people they give access, can see it; the old workspace&rsquo;s
                members cannot. Its place in the old workspace&rsquo;s team, member and invitation access, its
                connected-service settings, credentials and delivery records, its author filters and coding tool
                event subscriptions are deleted, and coding tool connections lose it as on deletion. A transfer
                record with only identifiers lets a scheduled job finish an interrupted transfer, or give it up and leave the project where it was. Access history in both workspaces
                records the transfer with the project&rsquo;s name for 180 days.
            </p>

            <h3>Read activity</h3>
            <p>
                We store the last activity you have read for each thread, the time you acknowledged it and your
                member or hashed visitor identity. This lets the inbox distinguish unread feedback from open work.
                Reading a thread does not resolve it. Members share their read state wherever they sign in. Guest
                read state belongs to that browser and site; signing out clears that identity. Automatic acknowledgement requires an existing name or session.
                Explicit Mark as read and Mark all as read can create a guest identity. Clearing identity storage, including the public site&rsquo;s
                visitor cookie when present, starts a new identity. The toolbar refreshes comments while it is in the foreground.
            </p>

            <h3>Optional connected services</h3>
            <p>
                A workspace admin can connect a project to Notion, GitHub, Linear, Azure DevOps or Slack and choose
                its destination. Shared feedback can then be copied to that service. Private feedback
                and the public showcase are excluded. Notion pages, GitHub or Linear issues and Azure DevOps
                work items can include feedback, replies, names, assignment, priority, status, page links and reproduction
                context. Notion can receive saved screenshots; Linear screenshot uploads are optional.
                GitHub and Azure DevOps use protected links to screenshots in uier. Azure DevOps work items are
                written as the Microsoft account that connected the project. Slack receives bounded excerpts,
                project and page context, priority, links and optional reply-count or status summaries.
                Screenshot and recording uploads to Slack are currently unavailable.
                People with access to the chosen destination can read these copies
                under the service&rsquo;s own permissions.
            </p>
            <p>
                Admins can optionally enable two-way status sync for Notion, GitHub, Linear and Azure DevOps.
                We then read the status of known linked items and update Open or Done in uier. For Notion,
                the admin chooses the status field and values. The option starts off and can be disabled
                independently of sending feedback. A separate reply-sync option, off by default for all five
                providers, copies new replies and follows edits or deletions of their originals. We store
                the reply text, provider author label, a derived author id, creation time and external
                identifiers needed to sync it. Imported replies are read-only in uier and follow the
                shared thread&rsquo;s access and retention rules. They can be copied to other connected
                services. Provider identities do not become uier members. Attachments and reactions
                are not imported. Slack reply sync requests public/private channel history access
                and Slack names through an explicit reconnect, but reads only known linked threads.
                With it, Slack also sends us new messages in the channels the uier app is in, as
                they are posted. We keep only replies in linked threads and discard every other
                message on arrival, without storing or logging it. Notion reply sync
                needs read and insert comment capabilities. These permissions can cover more data
                than the linked items; the worker limits reads to the configured destination.
            </p>
            <p>
                An admin can also connect a Notion database to manage workspace projects. We read its
                rows and selected address, name and completion fields to create invited projects and
                update their name, addresses and status. This import does not write to Notion or send
                feedback to it. We retain an identifier-only row-to-project association, including after
                manual override, deletion or transfer, to prevent unwanted recreation or updates.
                Disconnecting the workspace import stops future reads and removes its stored credentials;
                projects and feedback remain in uier.
            </p>
            <p>
                We store destination identifiers, connection settings, encrypted authorization grants
                and delivery metadata in Cosmos DB. A shared installation grant may serve several
                projects in the same uier workspace. Delivery records retain identifiers, hashes,
                progress and recovery evidence rather than feedback text or image bytes. A scheduled
                Vercel worker in Dublin, Ireland, processes the authorized feedback and credentials needed
                for delivery. We can run a GitHub-hosted workflow manually for recovery and maintenance.
                Logs exclude the feedback and credentials. Connected services are available only when
                configured and authorized.
            </p>
            <p>
                Making feedback private or deleting it schedules cleanup of known copies while the
                connection remains enabled and authorized. Delivery and cleanup run in the background;
                an in-flight request or unknown send can need manual reconciliation. Provider history,
                trash, retained files, notifications, human replies and copies made by others can
                remain. Disconnecting or turning off a connection stops further delivery and cleanup;
                it does not delete external copies. Disconnect removes an unused grant, but a grant
                still used by another project remains. Recovery identifiers are retained until the
                associated records are removed. Removing an app in the provider and requesting
                removal of retained external data are separate actions governed by that service.
                Deleting a project disconnects its services first and then deletes these records; copies
                already sent stay with the provider.
            </p>

            <h3>Optional reply notifications</h3>
            <p>
                Authorized project owners and admins receive new feedback by email. Members follow threads they post in and can
                follow or unfollow threads or mute a project. Guests can leave feedback with only a name.
                If a guest separately chooses Email me replies, we store the address with that browser
                identity and thread, and send a confirmation link. The address is used for replies and
                status changes only after confirmation. Pending addresses expire after 24 hours;
                unsubscribing removes the address from the subscription. Signing out of the toolbar does not unsubscribe email.
            </p>
            <p>
                We store notification preferences, activity sequence metadata and delivery records in
                Cosmos DB. We use the same read cursor as the toolbar and app to skip activity you have
                already read. Related activity is batched for five minutes. The scheduled Vercel worker
                processes it and sends email through Azure Communication Services. Emails
                name the actor, action, project and page, with authorized thread links. Comment text is
                excluded by default. Workspace admins can enable short comment excerpts for every
                recipient, including verified guests; commenters can see this project setting.
                Quoted page text, images and reproduction details stay out of these emails.
                Every digest links to unsubscribe or manage notifications. Thread subscriptions and delivery records are removed when their thread is deleted and expire
                no later than a thread with automatic expiry. Completed, caught-up delivery records expire after
                30 days. Project mute preferences remain until revoked or the associated project is removed. Delivery records can
                include the recipient address and the exact email while a send is pending or its result is uncertain.
                If excerpts were enabled, a retained failed or uncertain attempt can keep that comment
                text until reconciliation, acceptance, suppression or removal of the record. Failed and uncertain
                deliveries have no automatic expiry unless their thread expires. Later edits, deletions or disabling excerpts do not change that retained email.
                Unsubscribe prevents further sends. We do not
                add notification cookies or store guest email addresses in your browser.
            </p>

            <p>
                If an address hard-bounces or our email provider suppresses it, we retain only a hash of
                its normalized address and a bounded reason to stop further digests and invitations.
                Only workspace admins see an invitation notice, without any earlier workspace or date.
                Requested sign-in and confirmation emails still work; completing either clears our suppression.
                Delivery report receipts retain hashed event and operation identifiers for 30 days to prevent duplicate processing.
                Our provider may temporarily suppress an address independently.
            </p>

            <h3>Moderation</h3>
            <p>
                Staff can make public feedback private and delete threads or individual replies. Staff
                access to the shared feedback project is restricted by an email allowlist. To filter
                feedback by author, the server keeps an account and project-bound mapping from a random
                reference to the comment author id and display name for 24 hours. The URL contains only
                the random reference, and only admins can use it.
            </p>

            <h3>Coding tool access</h3>
            <p>
                A coding tool can connect to {brand.name} as your account in two ways: it signs in through your
                browser and you allow it access, or you create a named access token in Account. Either way it
                reaches only the accounts, workspaces, projects and operations you chose for it, subject to each account&rsquo;s current
                membership and private feedback permissions. Browser sign-in lets you include several accounts already
                signed in on that browser. The account that allows the connection manages and revokes it in Account.
            </p>
            <p>When a coding tool signs in, we store in Cosmos DB:</p>
            <ul>
                <li>
                    the tool&rsquo;s description of itself: the name it gives, the host that publishes that description
                    or the fact that the tool registered itself, and the addresses it asks to send you back to. To read
                    a published description we fetch it from the address the tool gives; that request carries nothing
                    about you;
                </li>
                <li>the pending sign-in request: the tool, its return address, the operations it asked for and the values it needs to finish sign-in;</li>
                <li>
                    each connection you allow: the tool, the connection name, the managing account id, the selected account ids,
                    the access you chose for each account and the operations you allowed,
                    when it was created and last used, and when it ends;
                </li>
                <li>hashes of its sign-in codes, access tokens and refresh tokens, never the codes or tokens themselves.</li>
            </ul>
            <p>
                For an access token from Account we store its hash, your account and workspace ids, name, project
                selection, scopes and expiry. We do not store the token itself.
            </p>
            <p>
                If you grant Create access tokens, the connection can create named tokens for scripts and
                watchers within its own projects and operations, for up to 30 days. It receives the secret
                once. These tokens cannot create more tokens. We store which connection created each token
                and the account it acts as, and keep a creation audit and retry receipt, without its secret, for 30 days. A counter
                serializes token creation and revocation and expires 90 days after its last update. You can see
                and revoke these tokens in Account, independently of the connection that created them.
            </p>
            <p>
                A coding tool can subscribe to feedback events, such as new feedback, replies and status changes.
                For each subscription we store the event and its filters, the managing and acting account ids, the callback address the tool gives,
                the signing secret it supplies (encrypted), when the subscription ends and the latest delivery
                outcome. Delivery records hold only event, thread and subscription identifiers and the delivery
                state. Before the first delivery we confirm the callback address with a signed request that
                carries nothing about you. A subscription that continues from an earlier position also gets the
                events since then, at most seven days back.
            </p>
            <p>
                Each event goes to that callback address: project and feedback ids, the page path, a link to the
                thread, the display name of whoever made the change and, for new feedback, replies and mentions,
                up to 280 characters of the message. We send only to public HTTPS addresses, sign every request,
                and check the connection&rsquo;s access and the feedback&rsquo;s visibility again before each delivery.
            </p>
            <p>
                A coding tool can also ask for the same events itself, since the last position it kept, or keep
                a request open and receive them on it as they happen. The position stays with the tool and
                contains only times and short event references. For an open request we store only that it is
                open, with the connection&rsquo;s id, until it ends.
            </p>
            <p>
                Replies and activity record your identity and the connection&rsquo;s name and id, so other reviewers
                can recognize changes made through your coding tool. These records stay with the feedback.
                Request counters expire after two minutes. Retry receipts contain hashes and feedback ids
                and expire after 30 days.
            </p>
            <p>
                To find failing requests and improve what coding tools can do, we record each coding tool request
                in our hosting logs: the operation and the tool, prompt, resource or event it used, the outcome and error
                codes, which arguments it gave with their sizes, numbers and fixed options (such as a status
                filter), the size of the answer, measured database usage, the tool&rsquo;s own name and version, and keyed hashes of your
                account and the connection. These records contain no feedback, replies, search text, page
                addresses, callback addresses, names, email addresses, tokens, secrets or plain account, project or feedback ids.
                They follow the hosting log retention settings.
            </p>
            <p>
                The client you choose receives the feedback and any screenshots you authorize, and events at the
                callback address it chose; its own terms and retention rules apply to copies it receives. You can revoke a connection or an access token in Account
                at any time. Revocation prevents further access but cannot remove copies already received by that
                client. MCP requests use the connection&rsquo;s tokens and rate limits instead of the browser&rsquo;s
                BotID challenge.
            </p>

            <h3>Rewrite suggestions</h3>
            <p>
                When you ask for rewrite suggestions for selected text, that text and your instruction (if you
                give one) are sent to Anthropic, whose Claude model writes the suggestions. For a project, this
                also includes the effective style instructions its admins have saved: the workspace default,
                with any project additions or replacement. These settings are stored until an admin changes
                or clears them, or the workspace or project is deleted; they are not shown to guests.
                We do not store the individual rewrite request or unused suggestions; only a suggestion
                you post is saved, like any comment.
            </p>
            <p>
                We record the model, token counts, time taken, outcome and estimated cost in our hosting logs.
                These records contain no selected text, instructions, generated suggestions or customer identifiers.
                They follow the hosting log retention settings.
            </p>

            <h3>Page suggestions</h3>
            <p>
                When you ask the toolbar&rsquo;s SEO panel to suggest a title or a meta description, or the questions a
                page answers, the start of that page&rsquo;s main text (up to 4,000 characters), its current title and
                its meta description are sent to Anthropic, whose Claude model writes the suggestions. For a project,
                this also includes the effective style instructions described above. Nothing is sent until you ask.
                We do not store the request or unused suggestions; only a suggestion you post is saved, like any
                comment. Our hosting logs get the same record as for a rewrite, without the page&rsquo;s text or the
                suggestions, and these requests count against the rewrite suggestion limits.
            </p>

            <h3>Thread titles</h3>
            <p>
                Comment threads in projects, including those on {brand.domain}, can get a short title written by AI. After a comment is posted, and
                after its first message is edited, that message is sent to Anthropic, whose Claude Haiku model writes
                the title. The request also contains the kind of comment, what it was left on (such as &ldquo;Link in
                navigation&rdquo;) and up to 300 characters of the selected text. It contains no names of the people
                in the project, no email addresses and no page address beyond what the message itself says. Threads
                posted before titles existed are sent the same way when the app shows them.
            </p>
            <p>
                We store the title with the thread. It is shown only to people who can see the thread&rsquo;s first
                message, in the app, in exports such as Copy issue, to connected coding tools and as the title of
                issues in connected services. It is removed when the first message is edited or deleted, and deleted
                with the thread. Workspace admins can turn titles off for their workspace, and project admins for a
                project; then no message is sent for titles and stored titles are not shown. We record the model, token
                counts, time taken, outcome and estimated cost in our hosting logs, without messages, titles or
                identifiers. They follow the hosting log retention settings.
            </p>

            <h3>Rate limits and bot protection</h3>
            <p>
                To stop spam we count new comments and replies per visitor or project member, and new comments per page.
                Project members have higher hourly limits and do not share the IP write limit. Guests, commenters on our
                public feedback project and every writer using the anonymous comments API keep the visitor and IP limits.
                An IP limit counts an IPv4 address or the /64 network of an IPv6 address. MCP replies also count per
                connection and against its owner&rsquo;s reply limit; MCP requests count per account per minute.
                Coding tool sign-in, token, registration and revocation requests count per IP address, and approvals,
                refreshes and client description fetches also count per account, connection and publishing host.
                Callback address confirmations for coding tool events count per callback host.
            </p>
            <p>
                Rewrite suggestions still count per visitor or reviewer, per IP address, per site or project and across
                the app. Screenshots count per site or project per day. Counters use keyed hashes, without plain-text
                IP addresses, account ids or credential ids, except the hourly count of extension project requests
                described above. They are deleted shortly after their minute, hour or day window ends. Comments
                never contain your IP address.
            </p>
            <p>
                Browser requests that post, change or delete comments are checked by Vercel BotID, which runs a challenge
                in your browser and inspects the request to tell people from bots.
                On reviewed sites this challenge runs in an empty frame on {brand.domain}. It returns a signed
                proof tied to the reviewed site, project and reviewer, valid for five minutes and kept only
                in the toolbar&rsquo;s memory. It does not need third-party cookies.
            </p>

            <h3>Analytics</h3>
            <p>
                Vercel Web Analytics collection is disabled for this project. We do not currently collect
                page-view or acquisition events through it.
            </p>

            <h3>Toolbar fonts and sign-in links</h3>
            <p>
                The toolbar loads its Geist fonts from the configured {brand.name} API origin, normally {brand.domain}.
                It sends no font requests to Google. When you choose Sign in on a reviewed page, the return address
                contains the page origin and path, plus only the query fields and hash routes the project approved.
            </p>

            <h3>Writing to us</h3>
            <p>
                If you email our contact, privacy or security address, Cloudflare Email Routing forwards
                your message to the operator&rsquo;s mailbox provider. The message includes your address,
                subject, contents, attachments and routing details. We use it to handle your enquiry,
                document the response and, where necessary, establish or defend a legal claim. We keep
                correspondence while the matter is open, then retain only what is needed to demonstrate
                our response, meet a legal obligation or deal with a claim within the applicable time limit.
            </p>

            <h3>Request logs</h3>
            <p>
                Like any website, our hosting provider receives the usual request details (IP address, browser
                user agent, the address requested) to deliver the site, and keeps them in short-lived logs.
            </p>

            <h2>Why we use it</h2>
            <ul>
                <li>To provide the account or public feedback service you request under our terms, we use
                    the sign-in details, messages and attachments needed to deliver it (Article 6(1)(b) GDPR).</li>
                <li>When an organisation holds the agreement, we use its members&rsquo; account and
                    contact details as necessary for our legitimate interest in administering access to
                    the service (Article 6(1)(f)). We also rely on our legitimate interests in answering
                    enquiries and keeping the service secure to handle support mail, moderate public
                    feedback, limit spam and investigate abuse using request logs. We use service operation
                    logs and usage totals to diagnose failures and manage capacity in our legitimate interest
                    in maintaining a reliable service. Where enabled on uier&rsquo;s own feedback,
                    automatic thread titles help us find and route reports. We rely on our legitimate
                    interest in managing that feedback. We also have a legitimate interest in keeping
                    evidence needed to establish or defend claims.</li>
                <li>Where the law requires us to respond to a privacy request or disclose information,
                    we use the data needed to meet that obligation (Article 6(1)(c)).</li>
            </ul>
            <p>
                For feedback handled on a customer&rsquo;s instructions, including workspace invitations,
                screenshots, AI features and deliveries to connected services, the controller of the
                review is responsible for identifying its legal basis and informing affected people.
            </p>

            <h2 id="providers">Where it is stored and who processes it</h2>
            <ul>
                <li>Comments, accounts, projects and rate-limit counters: Microsoft Azure Cosmos DB in the West Europe region (the Netherlands).</li>
                <li>Screenshots: private Microsoft Azure Blob Storage in West Europe. After checking your access, we issue a read-only link to one image for 60 seconds. Your browser downloads directly from Azure. A previously issued link can remain usable until it expires after a permission change. Earlier screenshots move from Cosmos DB in the background.</li>
                <li>Sign-in, invitation, review notification and account deletion emails: sent by Microsoft Azure Communication Services, with its data stored in Europe.</li>
                <li>Review delivery: Vercel&rsquo;s scheduled worker runs in Dublin, Ireland. It processes notification jobs and delivers project feedback to integrations enabled by an admin. We can run a GitHub-hosted workflow manually for recovery and maintenance. Notification logs contain delivery IDs and failure codes, without recipient addresses, comment text or images.</li>
                <li>File reviews: private Azure Blob Storage holds originals and previews. Azure Cosmos DB holds version, access and approval records. Microsoft Azure Communication Services sends approval emails. Figma receives requests for the frames a member chooses to import.</li>
                <li>Connected services chosen by an admin: Notion, GitHub, Linear, Azure DevOps and Slack receive the feedback described above. Their access, processing locations and retention follow the connected account and service settings.</li>
                <li>
                    Hosting and bot protection: Vercel. The server code runs in Dublin, Ireland; pages
                    are delivered from Vercel&rsquo;s global network.
                </li>
                <li>Rewrite suggestions: Anthropic receives the selected text, your instruction and any effective workspace or project style guidance to write them.</li>
                <li>Page suggestions: Anthropic receives the start of the page&rsquo;s main text, its title and meta description and any effective workspace or project style guidance to write them.</li>
                <li>TLS and certificate checks: the external checker Is my website post-quantum? receives the public hostname when you start a check. See the <a href="https://ismywebsitepostquantum.vercel.app/privacy">checker&rsquo;s privacy policy</a>.</li>
                <li>Thread titles: Anthropic receives a thread&rsquo;s first message, its kind, what it was left on and the start of the selected text to write the title, unless titles are turned off.</li>
                <li>Google sign-in, only if you choose it: you sign in at Google, which handles that under its own privacy policy and learns that you use {brand.name}.</li>
                <li>Microsoft sign-in, only if you choose it: you sign in at Microsoft, which handles that under its own privacy policy and learns that you use {brand.name}.</li>
                <li>Cloudflare answers DNS queries for {brand.domain}, forwards mail to our contact mailboxes and routes incoming test messages where a customer enables file review by email.</li>
            </ul>
            <p>
                We use service providers for the operations above. External sign-in providers also handle
                your sign-in under their own policies. A connected service receives the information its
                workspace admin chooses to send. Providers may process data outside the European Economic
                Area, including in the United States. For such transfers we must rely on an applicable
                adequacy decision or appropriate safeguards, such as the European Commission&rsquo;s standard
                contractual clauses. Email <a href={`mailto:${brand.contact.privacy}`}>{brand.contact.privacy}</a>{' '}
                to learn which mechanism applies to a particular transfer and obtain a copy of the safeguards.
            </p>

            <h2>How long we keep it</h2>
            <ul>
                <li>Threads in uier&rsquo;s own feedback projects, including signed-in feedback: 90 days after their last change, then they expire automatically. Our starter threads and their replies do not expire. You can delete your own messages earlier in the toolbar.</li>
                <li>Read cursors: removed when their thread is deleted, and expire no later than a thread with automatic expiry. Otherwise member cursors stay until the account or project is deleted; guest cursors expire one year after the last acknowledgement that advances the cursor.</li>
                <li>Screenshots: as long as their comment, and on {brand.domain} at most 90 days after they were taken. Deleting a comment, or its text, removes access to its screenshot and deletes the stored image. Failed image deletes are retried by a scheduled sweep once an unreferenced image is over an hour old. Legacy public-feedback copies are removed when the migrated thread is deleted or its screenshot is replaced. Cleanup intents contain only thread identifiers and expire one day after successful cleanup.</li>
                <li>Coding tool connections: until you revoke them, 30 days after the tool last renewed its access, or one year after you allowed them, whichever comes first. A tool&rsquo;s access tokens last one hour; its refresh tokens are replaced on each use and last at most 30 days, and the hash of a used one is kept for a day to detect reuse. Pending sign-in requests: 10 minutes. Sign-in codes: valid for 60 seconds, their hashes kept for 10 minutes. Descriptions of tools that registered themselves: 30 days after their last sign-in; published descriptions: cached for up to 24 hours. Expired records are deleted automatically. Attribution stays with the feedback.</li>
                <li>Coding tool access tokens: until revoked, at most 90 days through the credential service (30 days in the app and through MCP). Expired hashes and grant metadata are deleted automatically. MCP token-creation audits and retry receipts: 30 days, without secrets. Attribution stays with the feedback.</li>
                <li>Coding tool event subscriptions: until the tool unsubscribes, the connection loses access, or the subscription period ends without renewal (at most seven days). Delivery records: seven days. Confirmed callback addresses: one day. The record of an open event request: until the request ends, at most 90 seconds longer.</li>
                <li>Moderation author-filter references: 24 hours.</li>
                <li>Submission receipts: 30 days. Composer drafts: seven days in the app or reviewed site&rsquo;s browser storage, removed on next use after expiry.</li>
                <li>Project deletion markers: up to 30 days, with identifiers and a deletion version, without feedback text, images or author details.</li>
                <li>Rate-limit counters: about an hour, or about a day for the count per page.</li>
                <li>Your account and workspace: until you ask us to delete them.</li>
                <li>Your profile picture: until you replace or remove it on your Account page, or with your account.</li>
                <li>Projects: until a workspace admin deletes them or you ask us to. Deletion and transfer intents contain only identifiers and expire one day after the deletion or transfer completes; the reserved code and public id contain no names or content and are kept.</li>
                <li>Comments in customer projects: until their author or a project admin deletes them, or the project is deleted.</li>
                <li>Review files, versions and approval records stay until the file or project is deleted. Replacing a version, closing a round or revoking a link keeps the existing review record.</li>
                <li>Deleted data can stay in backups for up to seven days.</li>
                <li>Sign-in links: until you use them, at most 15 minutes.</li>
                <li>A linked Google account: until you unlink it or delete your account. Google sign-ins in progress: at most 10 minutes. A Google account waiting for an email code: at most 15 minutes.</li>
                <li>A linked Microsoft account: until you unlink it or delete your account. Microsoft sign-ins in progress: at most 10 minutes. A Microsoft identity waiting for an email code: at most 15 minutes.</li>
                <li>Passkeys: until you remove them on your Account page, or with your account. Passkey challenges: at most five minutes.</li>
                <li>Invitations: until they are accepted or revoked, at most 7 days.</li>
                <li>A workspace&rsquo;s email domains: until an admin removes them, or with the workspace.</li>
                <li>The <code>__Host-uier_visitor</code> cookie: one year after it is set. The <code>__Host-uier_session</code> cookie: 30 days after you sign in.</li>
                <li>Vercel Web Analytics collection is currently disabled.</li>
            </ul>

            <p>The seven-day backup window applies to the Azure Cosmos DB records described here.
                Email already delivered to a mailbox and copies exported to other services follow
                the retention arrangements for those systems.</p>

            <h2>Your rights</h2>
            <p>
                You can permanently delete your account in Account → General → Delete account.
                Confirm with your account email after a recent sign-in. This ends your sessions and removes
                your profile, sign-in methods, access tokens, personal preferences and workspace memberships.
                Projects, feedback you contributed and workspace history follow their existing retention periods.
                You can delete your own messages before closing your account.
                If you are the last admin in a shared workspace, make another member an admin first.
                If you are its only member, transfer or delete its projects first. Workspaces with no projects
                or other members close with your account. We send one email to your account address to
                confirm the deletion. If it cannot be sent, we try again for up to an hour and then remove
                the address.
            </p>
            <p>
                You can ask us for a copy of your data, to correct or delete it, to restrict or object to how we use
                it, and to receive it in a portable format. You can delete your own comments and replies with the
                toolbar at any time. For anything else, email <a href={`mailto:${brand.contact.privacy}`}>{brand.contact.privacy}</a>.
                For guest feedback, identify the page and comment. Your guest browser identity helps us
                verify the request. For signed-in feedback, writing from your account email helps.
                If you no longer have access, tell us so we can consider another way to verify your request.
            </p>
            <p>
                You may object on grounds relating to your circumstances when we rely on legitimate
                interests. Where consent is the legal basis, you can withdraw it at any time. Withdrawal
                leaves earlier lawful processing unaffected. Portability applies to data you supplied
                that we process automatically on the basis of consent or contract.
            </p>
            <p>
                We normally respond within one month. If the number or complexity of requests requires
                more time, we explain why within that first month and may take up to two additional months.
                You may complain directly to the <a href="https://azop.hr/kontakt/">Croatian Personal Data
                Protection Agency (AZOP)</a> or to the supervisory authority where you usually live, work
                or believe the infringement occurred.
            </p>

            <h2>Children</h2>
            <p>{brand.domain} is not meant for children under 16.</p>

            <h2>Changes</h2>
            <p>
                When what we collect, where we store it or how long we keep it changes, we update this page and
                the date at the top.
            </p>

            <h2>Contact</h2>
            <p>
                Privacy requests: <a href={`mailto:${brand.contact.privacy}`}>{brand.contact.privacy}</a>.
                Anything else: <a href={`mailto:${brand.contact.email}`}>{brand.contact.email}</a>.
            </p>
        </LegalDocument>
    );
}
