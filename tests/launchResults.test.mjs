import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import {
	isLaunchResultsFeed, isOutOfDate, launchDetails, launchOutcome, outcomeLabels, staleAfterMs, validLaunches,
} from "../src/components/launchResults.ts";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../", import.meta.url));
const source = join(root, "src/");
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
		if (!/^(@\/|~\/|\.)/.test(id)) return require(id);
		const base = id.startsWith("@/") ? join(source, id.slice(2))
			: id.startsWith("~/") ? join(root, id.slice(2)) : join(dirname(file), id);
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

// The live region holds no nested blocks, so it ends at the first closing tag of its own kind.
const statusOf = (markup) => textOf(markup.match(/<div role="status"[^>]*>.*?<\/div>/)?.[0] ?? "");

function* elements(node) {
	if (Array.isArray(node)) {
		for (const child of node) yield* elements(child);
	} else if (node?.props) {
		yield node;
		yield* elements(node.props.children);
	}
}

// Calls the section as a function, keeping its state, so that its click handlers can be run.
function interact(state) {
	const values = [];
	const refs = [];
	let value, ref;
	const react = {
		useState(initial) {
			const slot = value++;
			if (!(slot in values)) values[slot] = initial;
			return [values[slot], (next) => { values[slot] = next; }];
		},
		useRef() {
			return refs[ref++] ??= { current: null };
		},
	};
	const { default: RecentLaunches } = load(join(source, "components/RecentLaunches.tsx"), {
		react,
		"@/components/useSpaceFeed": { useLaunchResults: () => state },
	});
	return () => {
		value = ref = 0;
		return [...elements(RecentLaunches({ now }))];
	};
}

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
	assert.equal(isLaunchResultsFeed(snapshot([null, launch(1)])), true);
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
		snapshot([null, launch(1, { name: null })]),
	]) assert.equal(isLaunchResultsFeed(invalid), false);
});

test("leaves out bad entries and keeps the rest", () => {
	const data = snapshot([
		launch(1, { name: " " }), launch(2), null, launch(3, { name: null }), launch(4, { launched_at: "soon" }), launch(5),
	]);
	assert.deepEqual(validLaunches(data), [launch(2), launch(5)]);
	const markup = render({ data });
	assert.deepEqual([...markup.matchAll(/<h3[^>]*>[^<]*Group 10-(\d)/g)].map((match) => match[1]), ["2", "5"]);
	assert.doesNotMatch(markup, /unavailable|<button/);
});

test("renders each outcome with its own label", () => {
	for (const [outcome, label] of [
		["success", "Success"],
		["partial_failure", "Partial failure"],
		["failure", "Failure"],
		["in_flight", "In flight"],
		["unconfirmed", "Unconfirmed"],
		["scrubbed", "Unconfirmed"],
	]) {
		const markup = render({ data: snapshot([launch(1, { outcome })]) });
		assert.equal(markup.match(/Outcome: <\/span>([^<]*)<\/p>/)?.[1], label, outcome);
	}
});

test("treats anything it doesn't know as unconfirmed", () => {
	const keys = Object.keys(outcomeLabels);
	assert.deepEqual(keys.map(launchOutcome), keys);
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
	assert.equal(statusOf(markup).trim(), "Loading recent launches…");
	assert.match(markup, /href="https:\/\/thespacedevs\.com\/llapi"[^>]*>Launch Library 2 by The Space Devs/);
	assert.doesNotMatch(markup, /<ol|<button|Last updated|out of date/);
});

test("holds the retry button for the 503 cooldown", () => {
	const markup = render({ error: true, retryAt: now + 60_000 });
	assert.match(statusOf(markup), /Recent launches are unavailable\. You can try again shortly\./);
	assert.match(markup, /<button[^>]*disabled=""[^>]*>Try again in 60s<\/button>/);
	assert.doesNotMatch(statusOf(markup), /Try again in/);

	const ready = render({ error: true, retryAt: now + 60_000 }, now + 60_000);
	assert.match(ready, /<button(?![^>]*disabled="")[^>]*>Try again<\/button>/);
});

test("offers an immediate retry after a network failure", () => {
	const markup = render({ error: true });
	assert.match(statusOf(markup), /Recent launches are unavailable\./);
	assert.match(markup, /<button(?![^>]*disabled="")[^>]*>Try again<\/button>/);
	assert.doesNotMatch(markup, /shortly|<ol/);
});

test("warns about old results but keeps showing them", () => {
	const data = snapshot();
	assert.doesNotMatch(render({ data }), /out of date/);
	const markup = render({ data }, Date.parse("2026-12-26T14:05:23Z"));
	assert.match(statusOf(markup), /Results may be out of date/);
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

test("shows the rest on request, starting at the fourth, and collapses again", (t) => {
	const previous = globalThis.requestAnimationFrame;
	t.after(() => { globalThis.requestAnimationFrame = previous; });
	globalThis.requestAnimationFrame = (callback) => callback();

	const renderSection = interact({ data: snapshot([1, 2, 3, 4, 5].map((number) => launch(number))) });
	const focused = [];
	let scrolls = 0;
	function view() {
		const tree = renderSection();
		const list = tree.find((element) => element.type === "ol");
		const button = tree.find((element) => element.props["aria-controls"] === list.props.id);
		list.props.ref.current = {
			querySelectorAll: () => [1, 2, 3, 4, 5].map((number) => ({ focus: () => focused.push(number) })),
		};
		button.props.ref.current = { scrollIntoView: () => scrolls++ };
		return { rows: list.props.children.length, button: button.props };
	}

	let { rows, button } = view();
	assert.deepEqual([rows, button["aria-expanded"]], [3, false]);
	button.onClick();
	({ rows, button } = view());
	assert.deepEqual([rows, button["aria-expanded"]], [5, true]);
	assert.deepEqual([focused, scrolls], [[4], 0]);
	button.onClick();
	({ rows, button } = view());
	assert.deepEqual([rows, button["aria-expanded"]], [3, false]);
	assert.deepEqual([focused, scrolls], [[4], 1]);
});

test("asks the feed again from Try again and keeps focus in the section", () => {
	let retries = 0;
	let focuses = 0;
	const tree = interact({ error: true, retry: () => retries++ })();
	tree.find((element) => element.type === "h2").props.ref.current = { focus: () => focuses++ };
	const retry = tree.find((element) => element.type.name === "FeedRetry");
	retry.type(retry.props).props.onClick();
	assert.deepEqual([retries, focuses], [1, 1]);
});

test("is on the homepage, after upcoming launches", async () => {
	const { createElement } = require("react");
	const { renderToStaticMarkup } = require("react-dom/server");
	const pending = [];
	const stub = () => ({ __esModule: true, default: () => null });
	const loading = () => ({ isLoading: true });
	const { default: Home } = load(join(source, "app/page.tsx"), {
		"next/dynamic": {
			__esModule: true,
			default(importer) {
				let Component;
				pending.push(importer().then((loaded) => { Component = loaded.default; }));
				return (props) => createElement(Component, props);
			},
		},
		"next/image": stub(),
		"next/link": stub(),
		"./iss/IssCard": stub(),
		"./space-weather/WeatherCard": stub(),
		"@/components/VoyagerCard": stub(),
		"@/components/useSpaceFeed": {
			useLaunches: loading, useNeo: loading, useLaunchResults: () => ({ data: snapshot() }),
		},
	});
	await Promise.all(pending);
	const markup = renderToStaticMarkup(createElement(Home));
	assert.match(textOf(markup), /Upcoming launches.*Recent launches.*Starlink Group 10-1/);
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
