import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import {
	isLaunchResultsFeed, isOutOfDate, launchDetails, launchOutcome, outcomeLabels, staleAfterMs,
} from "../src/components/launchResults.ts";

const require = createRequire(import.meta.url);
const source = fileURLToPath(new URL("../src/", import.meta.url));
const now = Date.parse("2026-12-26T12:00:00Z");

// Node can't read TSX or the path aliases, so compile the app's modules here.
function load(file, mocks, cache = new Map()) {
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
		if (!id.startsWith("@/") && !id.startsWith(".")) return require(id);
		const base = id.startsWith("@/") ? join(source, id.slice(2)) : join(dirname(file), id);
		return load([".ts", ".tsx", ""].map((extension) => base + extension).find((path) => existsSync(path)), mocks, cache);
	};
	new Function("require", "module", "exports", outputText)(resolve, loaded, loaded.exports);
	return loaded.exports;
}

function launch(number, changes = {}) {
	return {
		id: `00000000-0000-4000-8000-00000000000${number}`,
		name: `Falcon 9 Block 5 | Starlink Group 10-${number}`,
		mission: `Starlink Group 10-${number}`,
		launched_at: "2026-12-24T11:30:00Z",
		outcome: "success",
		provider: "SpaceX",
		vehicle: "Falcon 9 Block 5",
		pad: "Space Launch Complex 40",
		location: "Cape Canaveral SFS, FL, USA",
		orbit: "Low Earth Orbit",
		mission_description: "A batch of satellites.",
		failure_reason: null,
		...changes,
	};
}

const snapshot = (launches = [launch(1)]) => ({ updated_at: "2026-12-26T11:05:22Z", launches });

const bare = {
	mission: null, provider: null, vehicle: null, pad: null, location: null, orbit: null,
	mission_description: null, failure_reason: null,
};

function render(state, at = now) {
	const { createElement } = require("react");
	const { renderToStaticMarkup } = require("react-dom/server");
	const hook = { data: undefined, isLoading: false, error: false, retryAt: undefined, retry() {}, ...state };
	const { default: RecentLaunches } = load(join(source, "components/RecentLaunches.tsx"), {
		"@/components/useSpaceFeed": { useLaunchResults: () => hook },
	});
	return renderToStaticMarkup(createElement(RecentLaunches, { now: at }));
}

const textOf = (markup) => markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

// Just enough of React to drive the shared feed hook without a browser.
function feedHook(get) {
	const state = [];
	let index, effect, dependencies, cleanup;
	const react = {
		useState(initial) {
			const slot = index++;
			if (!(slot in state)) state[slot] = initial;
			return [state[slot], (value) => { state[slot] = typeof value === "function" ? value(state[slot]) : value; }];
		},
		useEffect(run, next) { effect = { run, next }; },
	};
	const axios = { __esModule: true, default: { get, isAxiosError: (error) => Boolean(error?.isAxiosError) } };
	const { useLaunchResults: launchResults } = load(join(source, "components/useSpaceFeed.ts"), { react, axios });

	function mount() {
		state.length = 0;
		dependencies = undefined;
	}
	async function settle() {
		const call = () => {
			index = 0;
			const result = launchResults();
			if (!dependencies || effect.next.some((value, i) => value !== dependencies[i])) {
				cleanup?.();
				dependencies = effect.next;
				cleanup = effect.run();
			}
			return result;
		};
		call();
		await new Promise(setImmediate);
		return call();
	}
	return { mount, settle };
}

const unavailable = { isAxiosError: true, response: { status: 503, headers: { "retry-after": "60" } } };

test("accepts the contract, including nulls, unknown outcomes and fields added later", () => {
	const data = snapshot();
	assert.equal(isLaunchResultsFeed(data), true);
	assert.equal(isLaunchResultsFeed(snapshot([])), true);
	assert.equal(isLaunchResultsFeed({ ...data, source: "new" }), true);
	assert.equal(isLaunchResultsFeed(snapshot([launch(1, { ...bare, outcome: "scrubbed", extra: 1 })])), true);
});

test("rejects malformed bodies", () => {
	for (const invalid of [
		undefined,
		null,
		"<html>Service unavailable</html>",
		{},
		{ error: "Feed is temporarily unavailable." },
		{ launches: [] },
		{ ...snapshot(), updated_at: "yesterday" },
		{ ...snapshot(), launches: "none" },
		snapshot([null]),
		snapshot([launch(1, { id: "" })]),
		snapshot([launch(1, { name: " " })]),
		snapshot([launch(1, { launched_at: "2026-12-24" })]),
	]) assert.equal(isLaunchResultsFeed(invalid), false);
});

test("labels each outcome distinctly and treats anything else as unconfirmed", () => {
	const keys = ["success", "partial_failure", "failure", "in_flight", "unconfirmed"];
	assert.deepEqual(keys.map(launchOutcome), keys);
	assert.equal(new Set(keys.map((key) => outcomeLabels[key])).size, 5);
	for (const unknown of ["scrubbed", "", "SUCCESS", "constructor", "__proto__", null, undefined, 3]) {
		assert.equal(launchOutcome(unknown), "unconfirmed");
	}
});

test("joins only the details that are present", () => {
	assert.deepEqual(launchDetails(launch(1, bare)), {
		summary: "", site: "", description: undefined, failureReason: undefined,
	});
	const partial = launchDetails(launch(1, { provider: " ", pad: null, orbit: "Unknown", failure_reason: "" }));
	assert.equal(partial.summary, "Falcon 9 Block 5 · Unknown orbit");
	assert.equal(partial.site, "Cape Canaveral SFS, FL, USA");
	assert.equal(partial.failureReason, undefined);
});

test("is out of date only when more than three hours old", () => {
	const updated = "2026-12-26T09:00:00Z";
	assert.equal(staleAfterMs, 3 * 60 * 60 * 1000);
	assert.equal(isOutOfDate(updated, now), false);
	assert.equal(isOutOfDate(updated, now + 1), true);
});

test("announces loading while keeping the credit visible", () => {
	const markup = render({ isLoading: true });
	assert.match(markup, /role="status"[^>]*><p[^>]*>Loading recent launches…/);
	assert.match(markup, /href="https:\/\/thespacedevs\.com\/llapi"[^>]*>Launch Library 2 by The Space Devs/);
	assert.doesNotMatch(markup, /<ol|<button|Last updated|out of date/);
});

test("holds the retry button for the 503 cooldown", () => {
	const markup = render({ error: true, retryAt: now + 60_000 });
	assert.match(textOf(markup), /Recent launches are unavailable\. You can try again shortly\./);
	assert.match(markup, /<button[^>]*disabled=""[^>]*>Try again in 60s<\/button>/);
	assert.doesNotMatch(markup.match(/role="status".*?<\/div>/)[0], /Try again in/);

	const ready = render({ error: true, retryAt: now + 60_000 }, now + 60_000);
	assert.match(ready, /<button(?![^>]*disabled="")[^>]*>Try again<\/button>/);
});

test("offers an immediate retry after a network failure", () => {
	const markup = render({ error: true });
	assert.match(textOf(markup), /Recent launches are unavailable\./);
	assert.match(markup, /<button(?![^>]*disabled="")[^>]*>Try again<\/button>/);
	assert.doesNotMatch(markup, /shortly|<ol/);
});

test("warns about old results but keeps showing them", () => {
	const data = snapshot();
	assert.doesNotMatch(render({ data }), /out of date/);
	const markup = render({ data }, Date.parse("2026-12-26T14:05:23Z"));
	assert.match(markup, /Results may be out of date/);
	assert.match(markup, /Starlink Group 10-1/);
	assert.match(markup, /Last updated <time dateTime="2026-12-26T11:05:22Z">/);
});

test("shows the first three in feed order with local times and a time zone", (t) => {
	const previous = process.env.TZ;
	t.after(() => {
		if (previous === undefined) delete process.env.TZ;
		else process.env.TZ = previous;
	});
	process.env.TZ = "America/Chicago";

	// Deliberately not sorted by time: the page keeps the order it was given.
	const data = snapshot([3, 1, 4, 2].map((number) => launch(number, { launched_at: `2026-12-2${number}T11:30:00Z` })));
	const markup = render({ data });
	assert.deepEqual([...markup.matchAll(/<h3[^>]*>[^<]*Group 10-(\d)/g)].map((match) => match[1]), ["3", "1", "4"]);
	assert.match(textOf(markup), /Dec 23, 2026, 5:30 AM CST/);
	assert.match(markup, /<button[^>]*aria-expanded="false"[^>]*aria-controls="recent-launches-list"[^>]*>Show all 4 launches/);
	assert.match(markup, /<ol id="recent-launches-list"/);
	assert.doesNotMatch(render({ data: snapshot() }), /aria-expanded/);
});

test("omits missing fields and still labels a failure without a reason", () => {
	const markup = render({ data: snapshot([launch(1, { ...bare, outcome: "failure" })]) });
	assert.match(textOf(markup), /Outcome: Failure/);
	assert.doesNotMatch(markup, /null|undefined|·|<details|Failure reason|<p[^>]*><\/p>/);

	const reason = render({ data: snapshot([launch(1, { outcome: "failure", failure_reason: "Stage two shut down early." })]) });
	assert.match(textOf(reason), /Mission and failure details for Falcon 9/);
	assert.match(textOf(reason), /Failure reason: Stage two shut down early\./);
});

test("renders feed text as text", () => {
	const hostile = "<img src=x onerror=alert(1)>";
	const markup = render({
		data: snapshot([launch(1, {
			name: hostile, provider: hostile, pad: hostile, mission_description: hostile, failure_reason: hostile,
		})]),
	});
	assert.doesNotMatch(markup, /<img/);
	assert.match(markup, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

test("waits out Retry-After after a 503, even across a remount", async (t) => {
	t.mock.timers.enable({ apis: ["Date"], now });
	let requests = 0;
	const hook = feedHook(async () => {
		requests++;
		if (requests === 1) throw unavailable;
		return { data: snapshot() };
	});

	hook.mount();
	let feed = await hook.settle();
	assert.equal(feed.error, true);
	assert.equal(feed.retryAt, now + 60_000);

	t.mock.timers.setTime(now + 59_999);
	feed.retry();
	hook.mount();
	feed = await hook.settle();
	assert.equal(requests, 1);
	assert.equal(feed.retryAt, now + 60_000);

	t.mock.timers.setTime(now + 60_000);
	feed.retry();
	feed = await hook.settle();
	assert.equal(requests, 2);
	assert.equal(feed.error, false);
	assert.deepEqual(feed.data, snapshot());
});

test("loads without a key and can retry a network failure at once", async (t) => {
	t.mock.timers.enable({ apis: ["Date"], now });
	const requests = [];
	const hook = feedHook(async (url, options) => {
		requests.push({ url, options });
		if (requests.length === 1) throw { isAxiosError: true };
		return { data: snapshot() };
	});

	hook.mount();
	let feed = await hook.settle();
	assert.equal(feed.error, true);
	assert.equal(feed.retryAt, undefined);
	feed.retry();
	feed = await hook.settle();
	assert.deepEqual(feed.data, snapshot());
	assert.equal(requests[0].url, "https://api.spacebits.net/launch-results");
	assert.equal(requests[0].options.headers, undefined);
});
