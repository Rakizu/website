import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function resolveTsTarget(candidateBase) {
  if (existsSync(candidateBase)) return candidateBase;
  if (existsSync(`${candidateBase}.ts`)) return `${candidateBase}.ts`;
  if (existsSync(`${candidateBase}.tsx`)) return `${candidateBase}.tsx`;
  if (existsSync(path.join(candidateBase, 'index.ts'))) return path.join(candidateBase, 'index.ts');
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const target = resolveTsTarget(path.join(ROOT_DIR, specifier.slice(2)));
      if (target) return { shortCircuit: true, url: pathToFileURL(target).href };
    }
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file://')) {
      const parentDir = path.dirname(new URL(context.parentURL).pathname);
      const target = resolveTsTarget(path.resolve(parentDir, specifier));
      if (target) return { shortCircuit: true, url: pathToFileURL(target).href };
    }
    return nextResolve(specifier, context);
  },
});
