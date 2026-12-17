'use client';

import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { Button } from '@uier/ui-primitives/Button';
import { ArrowUpRight, Stop, Undo } from '@uier/ui-icons';

type Point = { x: number; y: number };
type Shape = { kind: 'Arrow' | 'Box'; from: Point; to: Point };

function draw(context: CanvasRenderingContext2D, { from, to, kind }: Shape, width: number) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    context.beginPath();
    if (kind === 'Box') {
        context.rect(from.x, from.y, dx, dy);
    } else {
        const angle = Math.atan2(dy, dx);
        const length = Math.min(width * 5, Math.hypot(dx, dy) * 0.6);
        context.moveTo(from.x, from.y);
        context.lineTo(to.x, to.y);
        for (const turn of [-0.5, 0.5]) {
            context.moveTo(to.x, to.y);
            context.lineTo(to.x - Math.cos(angle + turn) * length, to.y - Math.sin(angle + turn) * length);
        }
    }
    context.lineCap = 'round';
    context.lineJoin = 'round';
    const style = getComputedStyle(context.canvas);
    for (const color of ['white', 'red']) {
        context.lineWidth = color === 'white' ? width * 1.6 : width;
        context.strokeStyle = `hsl(${style.getPropertyValue('--brand-draw-' + color)})`;
        context.stroke();
    }
}

function clamp(value: number, limit: number) {
    return Math.max(0, Math.min(limit - 1, Math.round(value)));
}

function locationOnImage(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
        x: clamp((event.clientX - rect.left) * canvas.width / rect.width, canvas.width),
        y: clamp((event.clientY - rect.top) * canvas.height / rect.height, canvas.height)
    };
}

function Drawing({ image, remove }: { image: ImageBitmap; remove: () => void }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [kind, setKind] = useState<Shape['kind']>('Arrow');
    const [marks, setMarks] = useState<Shape[]>([]);
    const [start, setStart] = useState<Point>();
    const [cursor, setCursor] = useState<Point>({ x: Math.floor(image.width / 2), y: Math.floor(image.height / 2) });
    const [keyboard, setKeyboard] = useState(false);
    const [error, setError] = useState('');
    const width = Math.max(2, Math.max(image.width, image.height) / 320);

    useLayoutEffect(() => {
        const ctx = canvas.current?.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, image.width, image.height);
        ctx.drawImage(image, 0, 0);
        for (const shape of marks) draw(ctx, shape, width);
        if (start) draw(ctx, { kind, from: start, to: cursor }, width);
    }, [image, marks, start, cursor, kind, width]);

    function place(point: Point) {
        setCursor(point);
        if (!start) {
            setStart(point);
        } else if (Math.hypot(start.x - point.x, start.y - point.y) >= width) {
            setMarks(current => [...current, { kind, from: start, to: point }]);
            setStart(undefined);
        }
    }

    function download() {
        canvas.current?.toBlob(blob => {
            if (!blob) {
                setError('Could not export this image. Try a smaller screenshot.');
                return;
            }
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = 'annotated-screenshot.png';
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
        }, 'image/png');
    }

    return <>
        <div className="flex flex-wrap gap-2">
            {(['Arrow', 'Box'] as const).map(tool => <Button key={tool} type="button" size="lg" className="px-3"
                startDecorator={tool === 'Arrow' ? <ArrowUpRight size={20} strokeWidth={1.75} /> : <Stop size={20} strokeWidth={1.75} />}
                variant={kind === tool ? 'solid' : 'outlined'} aria-pressed={kind === tool}
                onClick={() => { setKind(tool); setStart(undefined); }}>{tool}</Button>)}
            <Button type="button" size="lg" className="px-3" variant="plain" startDecorator={<Undo size={20} strokeWidth={1.75} />}
                disabled={!start && !marks.length} onClick={() => start ? setStart(undefined) : setMarks(marks.slice(0, -1))}>Undo</Button>
        </div>
        <p id="drawing-help" className="text-sm leading-relaxed text-muted-foreground">
            Drag or tap two points. With a keyboard, use arrow keys to move and Enter to set each point. Hold Shift to move faster. Escape cancels a mark.
        </p>
        <div className="relative mx-auto w-fit max-w-full">
            <canvas ref={canvas} width={image.width} height={image.height} role="application" tabIndex={0}
                aria-label="Screenshot drawing area" aria-describedby="drawing-help"
                className="block h-auto max-h-[65vh] w-auto max-w-full touch-none cursor-crosshair focus-visible:ring-2 focus-visible:ring-ring"
                onPointerDown={event => {
                    if (!event.isPrimary || event.button !== 0) return;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setKeyboard(false);
                    if (!start) place(locationOnImage(event));
                }}
                onPointerMove={event => {
                    if (start && event.isPrimary && event.currentTarget.hasPointerCapture(event.pointerId)) setCursor(locationOnImage(event));
                }}
                onPointerUp={event => {
                    if (event.isPrimary && event.button === 0 && event.currentTarget.hasPointerCapture(event.pointerId)) place(locationOnImage(event));
                }}
                onPointerCancel={() => setStart(undefined)}
                onFocus={() => setKeyboard(true)}
                onBlur={() => setKeyboard(false)}
                onKeyDown={event => {
                    if (event.key === 'Escape') setStart(undefined);
                    else if (event.key === 'Enter' || event.key === ' ') place(cursor);
                    else if (event.key.startsWith('Arrow')) {
                        const step = event.shiftKey ? Math.max(10, Math.round(width * 10)) : 1;
                        setCursor({
                            x: clamp(cursor.x + (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0), image.width),
                            y: clamp(cursor.y + (event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0), image.height)
                        });
                    } else return;
                    event.preventDefault();
                    setKeyboard(true);
                }} />
            {keyboard && <span aria-hidden="true" className="pointer-events-none absolute size-3 -translate-1/2 rounded-full border-2 border-background ring-2 ring-foreground"
                style={{ left: `${100 * cursor.x / image.width}%`, top: `${100 * cursor.y / image.height}%` }} />}
        </div>
        <p role="status" className="text-sm tabular-nums text-muted-foreground">
            {image.width} × {image.height} · {marks.length} {marks.length === 1 ? 'mark' : 'marks'} · {start ? 'Set the end point' : 'Set the start point'}
            {keyboard && ` at ${cursor.x}, ${cursor.y}`}
        </p>
        <div className="flex flex-wrap gap-2">
            <Button type="button" size="lg" variant="solid" disabled={!!start || !marks.length} onClick={download}>Download PNG</Button>
            <Button type="button" size="lg" variant="outlined" onClick={remove}>Remove image</Button>
        </div>
        {error && <p role="alert">{error}</p>}
    </>;
}

export function ScreenshotAnnotator() {
    const input = useRef<HTMLInputElement>(null);
    const [image, setImage] = useState<ImageBitmap>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function open(file: File) {
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) {
            setError('Choose a PNG, JPEG or WebP file up to 20 MiB.');
            return;
        }
        setBusy(true);
        setError('');
        try {
            const bitmap = await createImageBitmap(file);
            if (bitmap.width * bitmap.height > 16_000_000 || Math.max(bitmap.width, bitmap.height) > 8192) {
                bitmap.close();
                setError('Choose an image up to 16 megapixels and 8,192 pixels per side.');
            } else {
                setImage(bitmap);
            }
        } catch {
            setError('Could not open this image. Check the file or choose another screenshot.');
        } finally {
            setBusy(false);
        }
    }

    return <div data-uier-capture-exclude="" className="flex min-w-0 flex-col gap-4 rounded-2xl border p-4 sm:p-6">
        {image ? <Drawing image={image} remove={() => { image.close(); setImage(undefined); }} /> :
            <div className="flex flex-col items-center gap-3 py-8 text-center">
                <input ref={input} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={event => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) void open(file);
                }} />
                <Button type="button" size="lg" variant="solid" loading={busy} onClick={() => input.current?.click()}>Choose screenshot</Button>
                <p className="text-sm text-muted-foreground">PNG, JPEG or WebP up to 20 MiB and 16 megapixels.</p>
            </div>}
        {error && <p role="alert">{error}</p>}
    </div>;
}
