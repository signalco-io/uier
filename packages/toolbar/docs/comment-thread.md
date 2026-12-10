# Pins and threads

A saved comment is a pin on the page with its thread in a popover (`components/CommentBubble.tsx`,
`CommentThread*.tsx`, `PinParticipants.tsx`); the inbox shows the same thread. Where the pin and its popover go,
the people beside a pin, the hover preview and the new comment's form are in [popovers](composer-popovers.md).

The app's `CommentCard` follows the same layout, icons and words: change both together. The header's kind,
first avatar, number link, check icon, and Copy and Attach in Thread options ([the header](#the-header)) are the
toolbar's only for now: the app's card has its own title row and Copy menu. One difference: the app's
thread has its title and details between its top line and the messages, so its first message keeps its own header
line (author, time, device, Add reaction; its options are already in the thread's More actions).

## The pin

`<Pin />` from `@uier/brand`: the issue number inside, the message count as its bottom-right badge from the
first reply, named "Comment #6, 3 messages", and the thread's people beside it
([who is in the thread](composer-popovers.md#who-is-in-the-thread)).

The thread's status but Open is on the pin too (`PinStatus.tsx`, uier #364): an 8 px solid dot in the
status's colour (by category for custom statuses, uier #402) with a white ring like the pin's and a soft halo of
its colour, on its round top-right edge above the message count (uier #397), so the pin keeps its size and reads
on light and dark pages. It is the glowing dot of the app's board column headers (`GlowingStateDot`) scaled for
the pin (uier #408). The white ring is ink-scope like the pin's, but the dot takes the threads' theme (light or
dark status tokens), so it is the same colour as the app's status dots (uier #426). The pin's name
ends with the status ("Comment #6, 3 messages, In progress", a custom status's own name; `selectedWorkflowStatus`
as in the header). It follows the cached comment, so optimistic changes ([optimistic status](optimistic-status.md))
and realtime updates show at once. Done pins leave the page, so Done shows only on a pin kept for its draft.
Checked in `apps/web/e2e/toolbar-thread.spec.ts`.

## The thread

- The popover is bounded by the window and clear of the pill
  ([where it goes](composer-popovers.md#where-the-pin-and-its-popover-go)). A mouse resting on the pin previews
  it read-only ([hover preview](composer-popovers.md#hover-preview)). The popover has the reply form.
- One thread layout for the popover and the inbox, so an opened thread shows its messages and reply box first.
- The source line shows in the inbox, and on the page only when the original source is unavailable.
- Messages have an avatar column and no dividers. The first message is the thread itself
  ([uier #470](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fwl3q4fzid2uh&comment=comment_9tXqLlAhDRyRV0Y8QbPLq)):
  its author, time and device are in [the header](#the-header) line and its text starts right under that line, at
  full width (`CommentThreadItem`'s `header`). Replies keep their avatar, their own header line with Add reaction
  and More options; the avatar starts that line and the reply's text is under it at full width, as far left as the
  first message's ([uier #510](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000002&comment=comment_dEvtVlyuZ9dEGt5nvKoTm)). In the reply's line the name truncates on a line of its own when it is long, and "via" the
  agent and the time each move under it whole, so nothing runs under the actions.
- A longer thread shows its first and last message with "Show all N messages" between them, set between two
  `bg-border` lines so the gap reads as hidden messages (uier #443). Using it shows them and moves focus to the first.
- No thread activity (who changed what): that history is in the app only (uier #374).
- A saved screenshot is a thumbnail ([saved images](screenshots.md#saved-images)).
- Without a screenshot there is no row for one: its author adds one with **Attach to comment** in
  Thread options ([the header](#the-header)) ([uier #473](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects&comment=comment_qLw4Rx21hSb1QWTtYlSeN)).

## Reviewing a saved suggestion

The pin, on the element's top-right corner, opens with **Original** selected and the popover beside the element.
**Proposed** temporarily shows the suggestion on its target, including legacy rewrites whose existing quote and
message supply the text; holding \ outside a text field shows the original again until it is released. Under
the suggestion's title and change count, every change is a row (`ProposalChanges.tsx`): the text as a word diff,
then each style property with its original struck through and its new value (colours with a swatch, in hex;
opposite paddings that changed alike are one row). **Exact values** (with a chevron, collapsed unless the page no
longer matches) shows both sides as written, each with Copy icons for its text and CSS. A narrow touch screen uses
a bottom sheet whose title bar holds the Original/Proposed switch (portalled through `ProposalSwitchSlot`), so it
stays in reach while the thread scrolls. Its menus mount inside the native dialog, outside the scroll area, so
touch and keyboard focus reach them. Escape dismisses the open menu before the sheet.
`apps/web/e2e/change-proposal-handoff.spec.ts` follows the URL from the toolbar's Copy link as an invited reviewer
and checks the sheet's copy, status and verification controls.

**Changes** under the switch is a word diff of the saved original and the suggestion (`textChanges` in
`@uier/toolbar/change-proposal`, `TextChanges.tsx`): removed words struck through on a red tint, added ones underlined
on a green tint, each named "Removed:" or "Added:" for screen readers, so colour is never the only signal. Characters
are grapheme clusters, so a joined emoji or a skin tone changes whole. `textChangeSummary` tells the other states
apart: only spacing or line breaks changing reads "Only spacing changes. The words match the original text." (a page
that keeps line breaks shows them), the same words with the same spacing read "No text changes. The suggestion matches
the original text." Space around the whole text is not counted. A rewrite saved without a proposal (posted unchanged,
or older) compares its message with `rewriteOriginalText`: its quote, or the full saved selection when the quote is
missing or was cut to 1,000 characters (a selection holds 2,000). The app resolves it the same way; the pure helpers
are in `rewriteProposal.ts` ([uier #482](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000001&comment=comment_2879wT8igXK7L0lPt5yoG)). `text-changes.api.spec.ts` covers the diff, the states and the original;
`rewrite.spec.ts` both cases in the thread.

If the saved target or its captured values no longer match the page, the toolbar leaves the page unchanged and a
warning callout says so and what drifted (`proposalDrift`): each property that is different now with its current
and saved value, a changed text, or an element that is gone. The difference remains available to copy, and the first
message's existing **Reattach comment** flow is a button in the callout for reviewers who can edit the anchor on the
original page. Thread access and inbox visibility follow the same rules as other comments.

## The header

`CommentThreadHeader.tsx` is one line, the thread's and its first message's together (uier #470). It wraps only
where it is too narrow, as in a pin's 320 px popover (20rem, [uier #510](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000002&comment=comment_dEvtVlyuZ9dEGt5nvKoTm); a suggestion's is 24rem): the first message's author and time move under the status,
its name truncated and the time under it where that line is too narrow too, and the device marks and actions stay on the first line. Where even the status and
the actions don't fit side by side (touch screens, whose targets are 44 px, in a pin's popover), the actions wrap to a line of
their own, at the right, rather than cover the status. `e2e/toolbar-thread.spec.ts` checks it at 320 px, and
`e2e/tablet.spec.ts` the popover's width, the status pill and a reply's header on an 805 px touch screen.

- The status: a 24 px pill (32 px on a touch screen, whose hit area still reaches 44 px: not the 44 px blob every
  other touch button is, [uier #510](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000002&comment=comment_dEvtVlyuZ9dEGt5nvKoTm)). The first line is as tall as the actions (28 px, 44 px on touch), so the status, number
  and author centre on them.
- The status: a menu like the app's `StateMenu` (Open, In progress, Ready to verify, Done) for those who may
  change it, else a badge ([status changes](optimistic-status.md)). Its dot glows like the app's status chip
  (`GlowingStatusDot`, the app's `GlowingStateDot`, [uier #462](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_nq7Ckm6_THp5pfj30OEra)); the menu's options do not. The menu's button
  has no chevron, the outlined badge alone ([uier #501](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_a7dt7dpFEV6aNbnjhWEeD)).
  Pressing the button again while the menu is closing reopens it. A deferred outside-press event from the same
  shadow-root trigger leaves the reopened menu in place.
- `#id`. For members it is a link to the thread in the app, as Thread options' Open in app, in a new tab, named "Open in
  app" by its tooltip, a 44 × 44 px target of its own on a touch screen, beside the status ([uier #531](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fjoxfkuwjum7w&comment=comment_QaM1WoETKl4RG6kmn9194)); for everyone else it is text.
- For a thread posted from a page check (`comment.check`), that check's icon (`checks/CheckOrigin.tsx`): its panel's icon
  in Options, Accessibility, SEO (also Core Web Vitals, in its panel) or Security and compliance, named "From page check:
  SEO" ([uier #532](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fjoxfkuwjum7w&comment=comment_vkHZ74yzTHSLHjnx4MB2l)).
- Then the blue unread dot, which marks the thread read.
- A priority other than Normal.
- The first message's author with their avatar, as a reply's ([uier #530](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fjoxfkuwjum7w&comment=comment_2UTC0bKZJ6s0O12a53m6m)), "via" its agent, its time and then
  its kind ("Bug report", `CommentKindLabel`), so the kind takes no line of its own ([uier #525](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fjoxfkuwjum7w&comment=comment_PfOcs_KyXke12t-KzUQu9)).
- At the right: the assignee's avatar from `CommentAssignment.tsx`, with the AI agent working under them stacked on it (the
  marks from `agents.ts`), named by its tooltip ("Assigned to you, with Claude").
- The first message's device marks ([device details](device-details.md)).
- Add reaction to the first message ([reactions](reactions.md)), hidden while it is edited.
- Add reaction and Thread options are 24 px buttons with 14 px and 16 px icons; a coarse pointer still gets its 44 px
  hit area. Attach to comment and Copy are in Thread options ([uier #528](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fjoxfkuwjum7w&comment=comment_6hSfRv6SK5sV7gpAG_ECe)).
- Then **Thread options** (`CommentThreadMenu.tsx`), the thread's one menu: first the first message's Edit and
  Reattach, then the triage and email controls each person may use: assign (the people open under the line: Unassign, the people, Done; until the people load, two outlines of a
  person's row hold their place, `aria-hidden`, and a visually hidden `role="status"` says "Loading people…"),
  priority, Request verification ([fix verification](fix-verification.md)),
  Follow / Unfollow thread, Mute project emails and, once read, Mark as unread, Copy issue and Copy link, Open in app, and last the first message's
  Delete… (destructive), which asks in the menu what deleting does before Delete. The menu is no taller than the
  window's room on its side and scrolls inside, so Delete stays reachable by touch and End on a 480×320 screen
  (`e2e/toolbar-thread.spec.ts`). The first message's items are
  left out while it is edited, and wait while it saves. No menu when there is none, and none on a comment still
  on its way.
  Its items say what they do without repeating "comment" (Reattach, Archive, Restore): the menu is the thread's, and
  their accessible names keep it ("Reattach comment"), which contain the visible words. Icons sit 10 px from their
  labels ([uier #529](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fjoxfkuwjum7w&comment=comment_p-rx4F4ej0SS5Lx67cbIA)).
  - **Attach to comment** (`CommentAttach.tsx`, [uier #473](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects&comment=comment_qLw4Rx21hSb1QWTtYlSeN), in Thread options since [uier #528](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fjoxfkuwjum7w&comment=comment_6hSfRv6SK5sV7gpAG_ECe)),
    after Reattach comment, for those who may edit the comment, while it has no screenshot or no recording. It opens
    its ways under it like Priority: a screenshot of the page, an image, a paste or a recording
    ([saved images](screenshots.md#saved-images)); a keyboard paste on it or them attaches an image. What is being
    saved, a capture and its clip show under the first message's text. Hidden while the message is edited.
    `CommentAttach` lays out its items through `children` and keeps its file inputs and that panel in the thread.
  - **Copy issue** ([feedback export](feedback-export.md)) and **Copy link** (`?uier-comment=`, `src/review.ts`),
    each described, for everyone, so a guest has Thread options too. "Issue copied." shows under Thread options.
  Members (the project's viewer is a member, `useProjectViewer`) also get Open in app: a link to the thread in the
  app's inbox (`/app/projects/<code>?comment=<id>`, as in [the app's inbox](../../../apps/web/docs/comments-inbox.md)) in
  a new tab ([uier #445](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_z-D8sz84XrnMwNuGLXLMF)).
  Each item has a 16 px icon, like the toolbar's other menus. Opened from the inbox, the menu renders in the ink
  scope, so it stays dark like the inbox; a thread on the page opens it in the toolbar root, in the thread's theme.
  The menu can reopen while its previous close animation is still running. The packaged extension's strict-CSP
  test changes priority and immediately reopens Thread options to archive the thread.

## Message options

A reply's More options (`components/CommentThreadItemMenu.tsx`): edit, with Save and Cancel and stale-edit
protection; delete, with a confirmation. The first message's edit, Reattach comment ([anchor recovery](anchor-recovery.md))
and delete are in Thread options. For an edit, `CommentThreadItem.tsx` renders an inline `CommentComposer`, keeps
failed text and returns the focus to the menu it came from (Thread options for the first message).
The edit's Cancel (a cross) and Save changes (a check) are icon buttons with tooltips and those accessible names, so
long translations fit the narrow editor ([uier #395](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1%2Fpage-checks&comment=comment_F7pueH_f-8c5J-ATyyooS)).

## Icon buttons

Icon buttons show their names with `IconTooltip` / `useIconTooltip`: on hover after 300 ms, at once on keyboard
focus, portaled into the shadow root's container with a fixed position, decorative, never on touch. Use it
instead of `title` for icon-only controls.

Project member threads show effective assigned labels below the discussion. Members who can triage can open Labels to add/remove one label at a time; saves keep controls disabled, retain server values on failure and refresh the shared comment cache. Catalogs use the member-only review labels endpoint; guest DTOs omit assignments and guests never fetch the catalog.
