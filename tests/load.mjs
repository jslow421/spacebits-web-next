import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../", import.meta.url));
export const source = join(root, "src/");

// Node can't read TSX or the path aliases, so compile the app's modules here.
export function load(file, mocks, cache = new Map()) {
	if (cache.has(file)) return cache.get(file).exports;
	const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
		fileName: file,
		compilerOptions: {
			module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
		},
	});
	const loaded = { exports: {} };
	cache.set(file, loaded);
	const resolve = (id) => {
		if (id in mocks) return mocks[id];
		if (!/^(@\/|~\/|\.)/.test(id)) return require(id);
		const base = id.startsWith("@/") ? join(source, id.slice(2))
			: id.startsWith("~/") ? join(root, id.slice(2)) : join(dirname(file), id);
		return load([".ts", ".tsx", ""].map((extension) => base + extension).find((path) => existsSync(path)), mocks, cache);
	};
	new Function("require", "module", "exports", outputText)(resolve, loaded, loaded.exports);
	return loaded.exports;
}
