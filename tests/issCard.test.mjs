import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { test } from "node:test";
import { load, source } from "./load.mjs";

const require = createRequire(import.meta.url);
const feed = JSON.parse(readFileSync(new URL("./fixtures/iss/nasa-2026-12-18.json", import.meta.url), "utf8"));
const now = Date.parse(feed.validFromUtc) + 60_000;
const coordinates = { latitude: 38.25, longitude: -85.76 };

// Renders the card against a feed that, like the real one, holds nothing until it is enabled.
function render({ observer = {}, state = { data: feed }, at = now, passes, passNote } = {}) {
	const { createElement } = require("react");
	const { renderToStaticMarkup } = require("react-dom/server");
	const requested = [];
	const { default: IssCard } = load(join(source, "app/iss/IssCard.tsx"), {
		"@/components/useSpaceFeed": {
			useIss(enabled) {
				requested.push(enabled);
				const idle = { data: undefined, isLoading: false, error: false, retryAt: undefined, retry() {} };
				return enabled ? { ...idle, ...state } : idle;
			},
		},
		"next/link": { __esModule: true, default: ({ children }) => createElement("a", null, children) },
		"./useObserver": { useObserver: () => observer, requestLocation() {} },
		"./usePasses": { usePasses: () => ({ result: passes && { passes }, failed: false }) },
	});
	const markup = renderToStaticMarkup(createElement(IssCard, { now: at, passNote }));
	return { requested, markup, text: markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ") };
}

test("offers the location button at once and leaves the trajectory alone", () => {
	// Before the clock starts, as in the exported HTML, and after.
	for (const at of [undefined, now]) {
		const { requested, markup, text } = render({ at: at ?? null });
		assert.deepEqual(requested, [false]);
		assert.match(text, /Use my location/);
		assert.match(text, /You can enter coordinates in the tracker\./);
		assert.doesNotMatch(markup, /role="status"|Loading|trajectory|Try again|Older|sighting estimates/);
	}
});

test("waits for a location that is still being found or was refused", () => {
	const locating = render({ observer: { locating: true } });
	assert.deepEqual(locating.requested, [false]);
	assert.match(locating.markup, /<button[^>]*disabled=""/);
	assert.match(locating.text, /Finding location…/);

	const refused = render({ observer: { message: "Location permission was declined." } });
	assert.deepEqual(refused.requested, [false]);
	assert.match(refused.text, /Location permission was declined\..*Use my location/);
});

test("loads the trajectory once there is a location", () => {
	const { requested, text } = render({ observer: { coordinates }, state: { isLoading: true } });
	assert.deepEqual(requested, [true]);
	assert.match(text, /Loading the ISS trajectory…/);
	assert.doesNotMatch(text, /Use my location/);
});

test("offers a retry if the trajectory fails or does not cover now", () => {
	const failed = render({ observer: { coordinates }, state: { error: true } });
	assert.match(failed.text, /ISS trajectory unavailable\. Try again/);

	const expired = render({ observer: { coordinates }, at: Date.parse(feed.validUntilUtc) + 1 });
	assert.match(expired.text, /No ISS trajectory covers this time\. Try again/);
});

test("shows the next pass, or that there is none", () => {
	const point = (time) => ({ time, azimuth: 90, elevation: 45 });
	const passes = [{ start: point(now + 60_000), peak: point(now + 120_000), end: point(now + 180_000) }];
	const found = render({ observer: { coordinates }, passes, passNote: () => "Tonight" });
	assert.match(found.text, /Tonight .*2 min · E to E · 45° peak/);
	assert.doesNotMatch(found.text, /Older NASA trajectory/);

	const none = render({ observer: { coordinates }, passes: [] });
	assert.match(none.text, /No likely sightings in the available forecast\./);

	const aged = { ...feed, sourceGeneratedAtUtc: new Date(now - 5 * 24 * 60 * 60_000).toISOString() };
	assert.match(render({ observer: { coordinates }, state: { data: aged }, passes: [] }).text, /Older NASA trajectory/);
});
