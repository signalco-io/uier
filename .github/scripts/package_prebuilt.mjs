import { copyFile, lstat, mkdir, readFile, readdir, readlink, realpath, symlink, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { traceProofProcessorRuntime, usesProofPdf } from '../../apps/web/scripts/proof-processor-files.mjs';

const prefix = '.vercel/output/runtime-files';
function safePath(value) {
    if (typeof value !== 'string' || !value || isAbsolute(value) || value.includes('\\')
        || value.split('/').some(part => !part || part === '.' || part === '..' || part === '.env' || part.startsWith('.env.')))
        throw new Error('Invalid prebuilt dependency path.');
    return value;
}
function inside(root, path) {
    const value = relative(root, path);
    return value !== '..' && !value.startsWith('../') && !isAbsolute(value);
}

// Next's filePathMap points into the build checkout. Move that closure into the output, so
// the upload job needs neither a checkout nor dependencies and cannot read paths outside it.
export async function packagePrebuilt(directory) {
    const root = await realpath(resolve(directory));
    const output = resolve(root, '.vercel/output');
    const configs = (await readdir(resolve(output, 'functions'), { recursive: true }))
        .filter(name => name.endsWith('/.vc-config.json'));
    const copied = new Set();
    const existing = new Set();
    const updates = [];
    const links = [];
    let proofRuntime;
    for (const name of configs) {
        const path = resolve(output, 'functions', name);
        const config = JSON.parse(await readFile(path, 'utf8'));
        if (!config.filePathMap) continue;
        if (Object.values(config.filePathMap).some(source => usesProofPdf(source) && !source.startsWith(`${prefix}/`))) {
            proofRuntime ??= await traceProofProcessorRuntime(root);
            for (const source of proofRuntime) config.filePathMap[source] ??= source;
        }
        const packaged = {};
        for (const [destination, source] of Object.entries(config.filePathMap)) {
            // Next traces this setup example; it is not a runtime dependency or deployable environment.
            if (source === 'apps/web/.env.example') continue;
            safePath(source); safePath(destination);
            if (source.startsWith(`${prefix}/`)) {
                existing.add(source);
                packaged[destination] = source;
                continue;
            }
            copied.add(source);
            packaged[destination] = `${prefix}/${source}`;
        }
        config.filePathMap = packaged;
        updates.push([path, config]);
    }
    // Each dependency is copied once, even when hundreds of functions reference it. Bounded
    // batches overlap filesystem operations without exhausting file descriptors on large builds.
    const sources = [...copied];
    for (let offset = 0; offset < sources.length; offset += 16) {
        await Promise.all(sources.slice(offset, offset + 16).map(async source => {
            const original = resolve(root, source);
            if (!inside(root, await realpath(original))) throw new Error('Prebuilt dependency escapes checkout.');
            const stat = await lstat(original);
            const path = resolve(root, prefix, source);
            await mkdir(dirname(path), { recursive: true });
            if (stat.isSymbolicLink()) {
                const link = await readlink(original);
                if (isAbsolute(link) || !inside(root, resolve(dirname(original), link))) throw new Error('Invalid prebuilt dependency link.');
                await symlink(link, path);
                links.push(path);
            } else if (stat.isFile()) await copyFile(original, path);
            else throw new Error('Unsupported prebuilt dependency type.');
        }));
    }
    for (const source of existing) {
        if (!inside(output, await realpath(resolve(root, source)))) throw new Error('Prebuilt dependency escapes output.');
    }
    for (const [path, config] of updates) {
        await writeFile(path, JSON.stringify(config));
    }
    for (const path of links) {
        if (!inside(resolve(root, prefix), await realpath(path))) throw new Error('Prebuilt dependency link escapes packaged closure.');
    }
    console.info(`Packaged ${copied.size} dependency paths inside the prebuilt output.`);
}

// Vercel's Next.js adapter replaces Vary in initialHeaders with the Flight fields,
// even on the static Markdown route. Both destinations share the public URL /.
export async function varyHomepagePrerenders(directory) {
    const root = await realpath(resolve(directory));
    for (const route of ['index', 'api/markdown/landing']) {
        const path = resolve(root, '.vercel/output/functions', route + '.prerender-config.json');
        if (await realpath(path) !== path) throw new Error('Unexpected homepage prerender link.');
        const config = JSON.parse(await readFile(path, 'utf8'));
        const headers = config.initialHeaders;
        const key = Object.keys(headers).find(name => name.toLowerCase() === 'vary');
        if (!key || typeof headers[key] !== 'string') throw new Error('Missing Vary on prerender ' + route);
        const fields = headers[key].split(',').map(field => field.trim().toLowerCase());
        if (fields.includes('accept')) continue;
        headers[key] += ', Accept';
        await writeFile(path, JSON.stringify(config));
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    await packagePrebuilt(process.cwd());
    await varyHomepagePrerenders(process.cwd());
}
