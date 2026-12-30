import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { calendarEvent, defaultDurationMs, googleCalendarUrl, icsFile } from "../src/components/launchCalendar.ts";
import {
	actionableLiftoff, hasPassed, isStale, isUpcomingLaunchesFeed, launchHref, launchNames, launchPad, launchSummary,
	launchWhen, launchWindow, legacyLaunchId, linkedLaunchId, maxLaunches, scheduledLaunches, staleAfterMs, statusLabel,
	upcoming,
} from "../src/components/launches.ts";
import { isLegacyLaunchesFeed, legacyLaunch } from "../src/components/legacyLaunches.ts";
import { shareLink } from "../src/components/shareLink.ts";
import { codes, confirmed, now, precision, snapshot, tentative, updatedAt, uuid } from "./fixtures/launches/snapshot.mjs";
import { load, source } from "./load.mjs";

// Node can't run the enum in this module as it stands.
const { getImageForType, getRocketType } = load(join(source, "models/rockets.ts"), {});

// Coarse dates and confirmed times are UTC, however far the reader is from it.
process.env.TZ = "America/Los_Angeles";

const url = `https://www.spacebits.net/upcominglaunches#launch-${uuid(1)}`;
const parse = (row) => scheduledLaunches(snapshot([row]))[0];
const event = (row, at = now, updated = updatedAt) => calendarEvent(parse(row), updated, at, url);

test("accepts the contract, including nulls, unknown codes, fields added later and an empty schedule", () => {
	const rows = [
		confirmed(1),
		tentative(2, "2026-12-29T00:00:00Z", codes.hold, 1),
		tentative(3, "2027-03-31T00:00:00Z", { id: 99, name: "", abbrev: "" }, 99, { extra: true }),
	];
	assert.equal(isUpcomingLaunchesFeed({ ...snapshot(rows), source: "new" }), true);
	assert.equal(isUpcomingLaunchesFeed(snapshot([])), true);
	assert.equal(scheduledLaunches(snapshot(rows)).length, 3);
});

test("rejects bodies that must not replace a schedule", () => {
	for (const invalid of [
		undefined, null, "<html>Service unavailable</html>", {}, { error: "Feed is temporarily unavailable." },
		{ launches: [] }, { launches: { result: [] } }, { ...snapshot(), updated_at: "yesterday" },
		{ ...snapshot(), launches: "none" }, snapshot([null]), snapshot([confirmed(1, "2026-12-28")]),
		snapshot([confirmed(1, undefined, { id: "6251" }), confirmed(2, undefined, { name: " " }), {}]),
	]) assert.equal(isUpcomingLaunchesFeed(invalid), false, JSON.stringify(invalid));
});

test("leaves out bad rows, lists each launch once, soonest first and no more than 25", () => {
	const rows = [
		confirmed(2, "2026-12-30T00:00:00Z"), null, confirmed(3, "soon"), confirmed(1), confirmed(1),
		confirmed(4, undefined, { id: undefined }),
	];
	assert.deepEqual(scheduledLaunches(snapshot(rows)).map(({ id }) => id), [uuid(1), uuid(2)]);
	const many = Array.from({ length: 30 }, (_, index) => confirmed(index + 1));
	assert.equal(scheduledLaunches(snapshot(many)).length, maxLaunches);
});

test("treats blank and wrongly typed fields as absent", () => {
	const launch = parse(confirmed(1, undefined, {
		mission: " ", provider: "", vehicle: 9, pad: "Unknown Pad", location: " Range ", orbit: "Unknown",
		status: { name: "Go" }, net_precision: "minute",
	}));
	assert.equal(launch.mission, undefined);
	assert.equal(launch.vehicle, undefined);
	assert.equal(launch.status, undefined);
	assert.equal(launch.precision, undefined);
	assert.equal(launch.location, "Range");
	assert.equal(launchPad(launch), undefined);
	assert.equal(launchSummary(launch), "Unknown orbit");
	assert.equal(statusLabel(launch), "Status unknown");
});

test("names each status by its ID", () => {
	for (const [status, label] of [
		[codes.go, "Go for launch"], [codes.tbd, "To be determined"], [codes.hold, "On hold"], [codes.tbc, "To be confirmed"],
		[{ id: 42, name: "Something new", abbrev: "New" }, "Status unknown"], [null, "Status unknown"],
	]) assert.equal(statusLabel(parse(confirmed(1, undefined, { status }))), label);
});

test("only a Go time to the minute or second is a confirmed time", () => {
	for (const precisionId of [0, 1]) {
		const launch = parse(confirmed(1, "2026-12-28T09:44:00Z", { net_precision: precision(precisionId) }));
		assert.deepEqual(launchWhen(launch), { date: "Dec 28, 2026", time: "09:44 UTC", iso: "2026-12-28T09:44:00.000Z" });
	}
	// Even a row that claims a liftoff is held to the contract, along with everything that depends on one.
	const claims = [
		{ status: codes.hold }, { status: codes.tbc }, { status: codes.tbd }, { status: null },
		{ net_precision: precision(2) }, { net_precision: null }, { liftoff_at: null },
	];
	for (const changes of claims) {
		const launch = parse(confirmed(1, undefined, { ...changes, probability: 50, weather_concerns: "Winds" }));
		assert.equal(launch.liftoff, undefined, JSON.stringify(changes));
		assert.equal(launch.window, undefined);
		assert.equal(launch.probability, undefined);
		assert.equal(launch.weatherConcerns, undefined);
		assert.equal(launchWhen(launch).time, "Time TBD");
		assert.equal(launchWindow(launch), undefined);
		assert.equal(actionableLiftoff(launch, updatedAt, now), undefined);
	}
});

test("shows a coarse estimate only as precisely as the source does", () => {
	const at = (net, precisionId) => launchWhen(parse(tentative(1, net, codes.tbd, precisionId)));
	// Placeholders at midnight keep their UTC date, west of Greenwich as anywhere else.
	for (const [net, precisionId, date] of [
		["2027-01-29T00:00:00Z", 1, "Jan 29, 2027"],
		["2027-01-16T14:00:00Z", 2, "Jan 16, 2027"],
		["2027-01-29T00:00:00Z", 5, "Jan 29, 2027"],
		["2027-01-10T00:00:00Z", 6, "Week of Jan 4, 2027"],
		["2027-02-01T00:00:00Z", 7, "February 2027"],
		["2027-03-31T00:00:00Z", 7, "March 2027"],
		["2027-03-31T00:00:00Z", 8, "Q1 2027"],
		["2027-12-31T00:00:00Z", 11, "Q4 2027"],
		["2027-06-30T00:00:00Z", 12, "First half of 2027"],
		["2027-12-31T00:00:00Z", 13, "Second half of 2027"],
		["2027-12-31T00:00:00Z", 14, "2027"],
		["2027-12-31T00:00:00Z", 99, "Date TBD"],
		["2027-12-31T00:00:00Z", -1, "Date TBD"],
	]) assert.deepEqual(at(net, precisionId), { date, time: "Time TBD" }, `${net} at ${precisionId}`);
});

test("shows the window as bounds", () => {
	const window = (window_start, window_end, net = "2026-12-28T09:44:00Z") =>
		launchWindow(parse(confirmed(1, net, { window_start, window_end })));
	assert.equal(window("2026-12-28T09:44:00Z", "2026-12-28T09:44:00Z"), "Instantaneous window");
	assert.equal(window("2026-12-28T09:00:00Z", "2026-12-28T11:00:00Z"), "Window 09:00–11:00 UTC");
	assert.equal(window("2026-12-27T23:50:00Z", "2026-12-28T00:30:00Z", "2026-12-28T00:10:00Z"),
		"Window Dec 27 23:50 – Dec 28 00:30 UTC");
	// Missing, inverted or not around the liftoff: nothing is better than a wrong bound.
	for (const [start, end] of [
		[null, "2026-12-28T11:00:00Z"], ["2026-12-28T09:00:00Z", null], ["2026-12-28T11:00:00Z", "2026-12-28T09:00:00Z"],
		["2026-12-28T10:00:00Z", "2026-12-28T11:00:00Z"],
	]) assert.equal(window(start, end), undefined, `${start} ${end}`);
});

test("keeps a launch probability of zero and drops impossible ones", () => {
	const probability = (value) => parse(confirmed(1, undefined, { probability: value })).probability;
	assert.equal(probability(0), 0);
	assert.equal(probability(100), 100);
	for (const value of [null, -1, 101, "70", NaN]) assert.equal(probability(value), undefined, String(value));
});

test("shows each mission and vehicle once", () => {
	const names = (changes) => launchNames(parse(confirmed(1, undefined, changes)));
	assert.deepEqual(names({}), { title: "Mission 1", vehicle: "Falcon 9 Block 5" });
	assert.deepEqual(names({ mission: null }), { title: "Mission 1", vehicle: "Falcon 9 Block 5" });
	assert.deepEqual(names({ mission: null, name: "Falcon 9 Block 5" }), { title: "Falcon 9 Block 5", vehicle: undefined });
	assert.deepEqual(names({ vehicle: null }), { title: "Falcon 9 Block 5 | Mission 1" });
});

test("a schedule goes stale after an hour, and stops anything timed", () => {
	const collected = Date.parse(updatedAt);
	assert.equal(staleAfterMs, 60 * 60 * 1000);
	assert.equal(isStale(updatedAt, collected + staleAfterMs), false);
	assert.equal(isStale(updatedAt, collected + staleAfterMs + 1), true);
	const launch = parse(confirmed(1));
	assert.equal(actionableLiftoff(launch, updatedAt, collected + staleAfterMs), launch.liftoff);
	assert.equal(actionableLiftoff(launch, updatedAt, collected + staleAfterMs + 1), undefined);
	assert.equal(event(confirmed(1), collected + staleAfterMs + 1), undefined);
});

test("a confirmed launch has passed at its liftoff, and estimates don't pass", () => {
	const launch = parse(confirmed(1));
	assert.equal(hasPassed(launch, launch.liftoff - 1), false);
	assert.equal(hasPassed(launch, launch.liftoff), true);
	// The collector stops sending a liftoff once a Go time is behind it.
	assert.equal(hasPassed(parse(confirmed(1, "2026-12-26T11:00:00Z", { liftoff_at: null })), now), true);
	const waiting = [
		tentative(2, "2026-12-26T11:00:00Z", codes.hold, 1), tentative(3, "2026-11-30T00:00:00Z"),
		tentative(4, "2026-12-26T11:00:00Z", codes.tbc, 1), tentative(5, "2026-12-26T00:00:00Z", codes.go, 5),
	].map(parse);
	assert.equal(upcoming(waiting, now).length, waiting.length);
});

test("reads UUID links, numeric links and nothing else", () => {
	assert.equal(launchHref(uuid(1)), `/upcominglaunches#launch-${uuid(1)}`);
	assert.equal(linkedLaunchId(`#launch-${uuid(1)}`), uuid(1));
	assert.equal(legacyLaunchId("#launch-6251"), "6251");
	for (const hash of ["", "#launch-", "#launch-list", "#launch-schedule", "#top", "#launch-12ab", `#${uuid(1)}`]) {
		assert.equal(linkedLaunchId(hash), undefined, hash);
		assert.equal(legacyLaunchId(hash), undefined, hash);
	}
	assert.equal(linkedLaunchId("#launch-6251"), undefined);
	assert.equal(legacyLaunchId(`#launch-${uuid(1)}`), undefined);
});

test("resolves a numeric link only to the launch that had that number", () => {
	const feed = {
		collected_at: "2026-12-26T11:45:00Z",
		launches: {
			result: [
				null,
				{ id: 6251, name: "Starlink (15-21)", date_str: "Dec 28", t0: "2026-12-28T09:44Z", vehicle: { name: "Falcon 9" },
					provider: { name: "SpaceX" }, pad: { name: "SLC-4E", location: { name: "Vandenberg SFB" } } },
				{ id: 6252, name: "TBD", provider: { name: "Rocket Lab" }, t0: null, win_open: "2026-12-26T11:00Z" },
			],
		},
	};
	assert.equal(isLegacyLaunchesFeed(feed), true);
	assert.equal(isLegacyLaunchesFeed({ error: "no" }), false);
	assert.deepEqual(legacyLaunch(feed, "6251", now), {
		title: "Starlink (15-21)", summary: "Falcon 9 · SpaceX", site: "SLC-4E, Vandenberg SFB",
		when: "Dec 28, 09:44 UTC", passed: false, asOf: "Dec 26, 11:45 UTC",
	});
	const opening = legacyLaunch(feed, "6252", now);
	assert.equal(opening.title, "Rocket Lab mission");
	assert.equal(opening.when, "Window opens Dec 26, 11:00 UTC");
	const dateOnly = { launches: { result: [{ id: 1, date_str: "Jan 05" }, { id: 2 }] } };
	assert.equal(legacyLaunch(dateOnly, "1", now).when, "Jan 05 · Time TBD");
	assert.equal(legacyLaunch(dateOnly, "2", now).when, "Date TBD · Time TBD");
	for (const id of ["625", "62510", "1"]) assert.equal(legacyLaunch(feed, id, now), undefined, id);
});

test("offers a calendar entry only for a confirmed time that is still ahead", () => {
	assert.ok(event(confirmed(1)));
	assert.equal(event(tentative(1, "2026-12-28T09:44:00Z", codes.hold, 1)), undefined);
	assert.equal(event(tentative(1, "2027-01-31T00:00:00Z")), undefined);
	// A window is never a stand-in for the liftoff.
	assert.equal(event(confirmed(1, undefined, { liftoff_at: null })), undefined);
	assert.equal(event(confirmed(1, "2026-12-26T12:05:00Z")), undefined);
});

test("builds the calendar entry from the UUID and the confirmed time", () => {
	const instant = event(confirmed(1));
	assert.equal(instant.uid, `launch-${uuid(1)}@spacebits.net`);
	assert.equal(instant.title, "Launch: Falcon 9 Block 5 | Mission 1");
	assert.equal(instant.start, Date.parse("2026-12-28T09:44:00Z"));
	assert.equal(instant.end, instant.start + defaultDurationMs);
	assert.equal(instant.location, "Space Launch Complex 4E, Vandenberg SFB, CA, USA");
	assert.equal(instant.filename, "falcon-9-block-5-mission-1.ics");
	assert.match(instant.description, /^SpaceX\nInstantaneous window\n/);
	assert.match(instant.description, /Data from The Space Devs: https:\/\/thespacedevs\.com\/llapi$/);
	assert.doesNotMatch(instant.description, /RocketLaunch/);

	const open = event(confirmed(1, undefined, { window_end: "2026-12-28T11:00:00Z" }));
	assert.equal(open.end, Date.parse("2026-12-28T11:00:00Z"));
});

test("a delay moves the same calendar entry instead of adding one", () => {
	const before = icsFile(event(confirmed(1, "2026-12-28T09:44:00Z")), now);
	const later = "2026-12-26T12:15:00Z";
	const after = icsFile(event(confirmed(1, "2026-12-29T01:00:00Z", { name: "Renamed" }), Date.parse(later), later), now);
	const field = (file, key) => file.match(new RegExp(`^${key}:(.*)\r$`, "m"))[1];
	assert.equal(field(after, "UID"), field(before, "UID"));
	assert.equal(field(before, "DTSTART"), "20261228T094400Z");
	assert.equal(field(after, "DTSTART"), "20261229T010000Z");
	assert.ok(Number(field(after, "SEQUENCE")) > Number(field(before, "SEQUENCE")));
	assert.equal(field(after, "LAST-MODIFIED"), "20261226T121500Z");
});

test("the .ics file follows RFC 5545", () => {
	const name = "Crew; Cargo, and a \\ slash 🚀".repeat(6);
	const entry = event(confirmed(1, undefined, { name }));
	const file = icsFile(entry, now);

	assert.ok(file.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
	assert.ok(file.endsWith("END:VEVENT\r\nEND:VCALENDAR\r\n"));
	assert.doesNotMatch(file.replaceAll("\r\n", ""), /[\r\n]/);
	for (const physical of file.split("\r\n")) {
		assert.ok(Buffer.byteLength(physical) <= 75, physical);
		// A split surrogate pair wouldn't survive the round trip through UTF-8.
		assert.equal(Buffer.from(physical).toString(), physical);
	}

	const lines = file.replaceAll("\r\n ", "").split("\r\n");
	assert.ok(lines.includes(`UID:launch-${uuid(1)}@spacebits.net`));
	assert.ok(lines.includes("DTSTAMP:20261226T120500Z"));
	assert.ok(lines.includes("DTSTART:20261228T094400Z"));
	assert.ok(lines.includes("DTEND:20261228T101400Z"));
	assert.ok(lines.includes(`URL:${url}`));
	assert.ok(lines.includes("LOCATION:Space Launch Complex 4E\\, Vandenberg SFB\\, CA\\, USA"));
	assert.ok(lines.includes(`SUMMARY:Launch: ${"Crew\\; Cargo\\, and a \\\\ slash 🚀".repeat(6)}`));
	assert.match(lines.find((line) => line.startsWith("DESCRIPTION:")), /^DESCRIPTION:SpaceX\\nInstantaneous window\\n/);

	const messy = icsFile({ ...entry, title: "a\r\nb\rc\nd\u0007" }, now);
	assert.ok(messy.includes("SUMMARY:a\\nb\\nc\\nd\r\n"));
});

test("the Google Calendar link carries the same event", () => {
	const link = new URL(googleCalendarUrl(event(confirmed(1, undefined, { name: "A & B #1" }))));
	assert.equal(link.origin + link.pathname, "https://calendar.google.com/calendar/render");
	assert.equal(link.searchParams.get("action"), "TEMPLATE");
	assert.equal(link.searchParams.get("text"), "Launch: A & B #1");
	assert.equal(link.searchParams.get("dates"), "20261228T094400Z/20261228T101400Z");
	assert.ok(link.searchParams.get("details").includes(url));
	assert.match(link.searchParams.get("location"), /^Space Launch Complex 4E, /);
});

test("pictures the rocket whatever its variant", () => {
	const image = (name) => getImageForType(getRocketType(name));
	assert.equal(image("Falcon 9 Block 5"), "/rockets/falcon9.jpg");
	assert.equal(image("Firefly Alpha Block 2"), "/rockets/alpha.png");
	assert.equal(image("Soyuz 2.1b/Fregat"), "/rockets/soyuz2.jpg");
	assert.equal(image("Ariane 62"), "/rockets/launch.webp");
	assert.equal(image(undefined), "/rockets/launch.webp");
});

test("sharing falls back to copying, and a cancelled share sheet is left alone", async () => {
	const data = { title: "Starlink", url };
	const copied = [];
	const clipboard = { writeText: async (text) => copied.push(text) };
	const rejects = (name) => async () => {
		throw Object.assign(new Error(name), { name });
	};

	assert.equal(await shareLink(data, { share: async () => {}, clipboard }), "shared");
	assert.equal(await shareLink(data, { share: rejects("AbortError"), clipboard }), "cancelled");
	assert.equal(await shareLink(data, { share: rejects("InvalidStateError"), clipboard }), "cancelled");
	assert.deepEqual(copied, []);
	assert.equal(await shareLink(data, { clipboard }), "copied");
	assert.equal(await shareLink(data, { share: rejects("NotAllowedError"), clipboard }), "copied");
	assert.deepEqual(copied, [url, url]);
	assert.equal(await shareLink(data, {}), "failed");
	assert.equal(await shareLink(data, { clipboard: { writeText: rejects("NotAllowedError") } }), "failed");
});
