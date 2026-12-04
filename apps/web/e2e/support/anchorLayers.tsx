import { useId, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from '@ui-sdk/react/popover';

// A real framework portal: every remount regenerates the popup, trigger, wrapper and content ids.
function Assignment({ changed }: { changed: boolean }) {
    const wrapper = useId();
    const content = useId();
    return <section id={wrapper}>
        <Popover container={document.body}>
            <PopoverTrigger aria-label="Inspect assignment">Inspect assignment</PopoverTrigger>
            <PopoverContent sideOffset={8} aria-label="Assignment details">
                <p id={content} role="note" aria-label="Assignment summary" data-testid={changed ? undefined : 'assignment-summary'}>
                    Assigned to the project reviewer.
                </p>
                <PopoverClose>Close assignment</PopoverClose>
            </PopoverContent>
        </Popover>
    </section>;
}

function AnchorLayers() {
    const [version, setVersion] = useState(0);
    return <>
        <Assignment key={version} changed={version > 0} />
        <button type="button" onClick={() => setVersion(version + 1)}>Remount assignment</button>
    </>;
}

createRoot(document.getElementById('anchor-layers')!).render(<AnchorLayers />);
