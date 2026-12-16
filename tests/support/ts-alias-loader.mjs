// Minimal Node loader hooks so integration tests can import the app's TypeScript
// modules (which use `@/` path aliases and extensionless relative imports).
// Node 26 strips TypeScript types natively; only resolution needs help.
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const repoRoot = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));

function resolveCandidate(basePath) {
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    `${basePath}.mjs`,
    `${basePath}.js`,
    path.join(basePath, "index.ts"),
    path.join(basePath, "index.mjs"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return pathToFileURL(candidate).href;
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const resolved = resolveCandidate(path.join(repoRoot, specifier.slice(2)));
      if (resolved) return { url: resolved, shortCircuit: true };
    }

    if (
      context.parentURL?.startsWith("file:") &&
      (specifier.startsWith("./") || specifier.startsWith("../"))
    ) {
      const parentPath = fileURLToPath(context.parentURL);
      if (parentPath.startsWith(repoRoot) && !parentPath.includes(`${path.sep}node_modules${path.sep}`)) {
        const resolved = resolveCandidate(path.resolve(path.dirname(parentPath), specifier));
        if (resolved) return { url: resolved, shortCircuit: true };
      }
    }

    return nextResolve(specifier, context);
  },

  load(url, context, nextLoad) {
    if (url.startsWith("file:")) {
      const filePath = fileURLToPath(url);
      if (
        filePath.startsWith(repoRoot) &&
        !filePath.includes(`${path.sep}node_modules${path.sep}`) &&
        /\.(ts|tsx|mts)$/.test(filePath)
      ) {
        const source = readFileSync(filePath, "utf8");
        const output = ts.transpileModule(source, {
          compilerOptions: {
            module: ts.ModuleKind.ESNext,
            target: ts.ScriptTarget.ES2022,
            moduleResolution: ts.ModuleResolutionKind.Bundler,
            jsx: ts.JsxEmit.ReactJSX,
            isolatedModules: true,
          },
          fileName: filePath,
        });
        return { format: "module", source: output.outputText, shortCircuit: true };
      }
    }
    return nextLoad(url, context);
  },
});
