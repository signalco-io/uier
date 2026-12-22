// Only the screenshot and the open suggestion come from the public review.
export const gardenScreenshot = '/guides/gredice-website-review.png';
export const gardenSuggestion = 'Could we add a “Drag to rotate” hint above the garden?';

export const proposedReply = 'Can visitors rotate the preview, or do they need to open the 3D garden first? I’d show the hint above the garden as soon as dragging works and hide it after the first rotation.';

export const proposedChecks = [
    {
        title: 'Timing',
        text: 'Start on a fresh page. Try dragging before and after opening the garden. The hint should first appear in the view where the garden turns.'
    },
    {
        title: 'Placement',
        text: 'Check the hint at desktop and phone widths. Keep the text above the garden and leave the garden button and navigation arrows visible and usable.'
    },
    {
        title: 'Mouse',
        text: 'Drag across the garden with the mouse. The view should turn, the hint should disappear and releasing the button should stop the rotation.'
    },
    {
        title: 'Touch',
        text: 'Start again on a phone. Drag with one finger to turn the garden and dismiss the hint. Swipe outside the garden to check that the page still scrolls.'
    }
];
