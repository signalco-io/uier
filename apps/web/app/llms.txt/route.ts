import { instructions } from '@/src/lib/markdown/instructions';

export function GET() {
    return new Response(instructions, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
