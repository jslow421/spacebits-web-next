import assert from "node:assert/strict";
import { test } from "node:test";
import { calendarEvent, defaultDurationMs, googleCalendarUrl, icsFile } from "../src/components/launchCalendar.ts";
import {
	hasPassed, isMissingLaunch, launchSchedule, launchTags, launchTime, launchTimestamp, padWeather, upcoming, windowOpening,
} from "../src/components/launches.ts";
import { shareLink } from "../src/components/shareLink.ts";

const now = Date.parse("2026-12-26T12:00:00Z");
const url = "https://www.spacebits.net/upcominglaunches#launch-6251";

function launch(changes = {}) {
	return {
		id: 6251,
		name: "Starlink (15-21)",
		slug: "starlink-15-21",
		t0: null,
		win_open: "2026-12-26T20:00Z",
		win_close: null,
		vehicle: { name: "Falcon 9" },
		provider: { name: "SpaceX" },
		pad: { name: "SLC-4E", location: { name: "Vandenberg SFB", state_name: "California", country: "United States" } },
		tags: [{ id: 148, text: "B1095" }, { id: 92, text: "Series: SpaceX Starlink" }],
		weather_summary: "Overcast\nTemp: 62\nWind: 11\n",
		weather_temp: 62,
		weather_condition: "Overcast",
		weather_wind_mph: 11,
		weather_updated: "2026-12-26T10:00:53+00:00",
		...changes,
	};
}

// What the schedule line reads, without the markup.
function line(changes, at = now) {
	const { liftoff, window } = launchSchedule(launch(changes), at);
	if (!liftoff && !window) return "Time TBD";
	const range = window && [window.opens?.text, window.closes?.text].filter(Boolean)
		.join(window.datesShown ? " – " : "–");
	return [liftoff && `${liftoff.text} UTC`, window && `${window.label} ${range} UTC`].filter(Boolean).join(" | ");
}

test("a missing liftoff time stays missing", () => {
	for (const t0 of [null, "", "2026-12-28", "2026-12-28T09:44"]) {
		assert.ok(Number.isNaN(launchTimestamp(launch({ t0 }))), String(t0));
		assert.equal(launchTime(launch({ t0 })), "Time TBD");
	}
	assert.equal(upcoming([launch()], Date.parse("2030-01-01T00:00Z")).length, 1);
});

test("the window opening is labelled as such, never as liftoff", () => {
	assert.equal(line({}), "Window opens 20:00 UTC");
	assert.equal(line({}, Date.parse("2026-12-26T21:00Z")), "Window opened 20:00 UTC");
	assert.equal(launchSchedule(launch(), now).liftoff, undefined);
	assert.equal(line({ win_close: "2026-12-26T20:00Z" }), "Window opens 20:00 UTC");
	assert.equal(line({ win_close: "2026-12-26T19:00Z" }), "Window opens 20:00 UTC");
	assert.equal(line({ win_close: "2026-12-26T23:30Z" }), "Window 20:00–23:30 UTC");
	assert.equal(line({ win_open: null, win_close: "2026-12-26T23:30Z" }), "Window closes 23:30 UTC");
	assert.equal(line({ win_open: null }), "Time TBD");
	assert.equal(line({ win_open: "2026-12-26" }), "Time TBD");
});

test("the window opening stands in only for a missing liftoff time", () => {
	assert.deepEqual(windowOpening(launch(), now), {
		label: "Window opens",
		time: { iso: "2026-12-26T20:00:00.000Z", text: "20:00" },
	});
	assert.equal(windowOpening(launch(), Date.parse("2026-12-26T21:00Z")).label, "Window opened");
	// A closing time doesn't change what the homepage says about the opening.
	assert.equal(windowOpening(launch({ win_close: "2026-12-26T23:30Z" }), now).label, "Window opens");
	assert.equal(windowOpening(launch({ t0: "2026-12-28T09:44Z" }), now), undefined);
	for (const win_open of [null, "", "2026-12-26"]) assert.equal(windowOpening(launch({ win_open }), now), undefined);
});

test("a window around an exact liftoff doesn't repeat it", () => {
	const t0 = "2026-12-28T09:44Z";
	assert.equal(line({ t0, win_open: null }), "09:44 UTC");
	assert.equal(line({ t0, win_open: t0 }), "09:44 UTC");
	assert.equal(line({ t0, win_open: t0, win_close: t0 }), "09:44 UTC");
	assert.equal(line({ t0, win_open: null, win_close: t0 }), "09:44 UTC");
	assert.equal(line({ t0, win_open: t0, win_close: "2026-12-28T11:00Z" }), "09:44 UTC | Window closes 11:00 UTC");
	assert.equal(line({ t0, win_open: "2026-12-28T09:00Z" }), "09:44 UTC | Window opens 09:00 UTC");
	assert.equal(line({ t0, win_open: "2026-12-28T09:00Z", win_close: "2026-12-28T11:00Z" }),
		"09:44 UTC | Window 09:00–11:00 UTC");
});

test("windows that cross midnight UTC carry their dates", () => {
	assert.equal(line({ win_open: "2026-12-26T23:00Z", win_close: "2026-12-27T01:00Z" }),
		"Window Dec 26 23:00 – Dec 27 01:00 UTC");
	assert.equal(line({ t0: "2026-12-28T00:10Z", win_open: "2026-12-27T23:50Z", win_close: "2026-12-28T00:30Z" }),
		"00:10 UTC | Window Dec 27 23:50 – Dec 28 00:30 UTC");
	// Offsets are converted to UTC before the days are compared.
	assert.equal(line({ win_open: "2026-12-26T18:00-05:00", win_close: "2026-12-26T20:00-05:00" }),
		"Window Dec 26 23:00 – Dec 27 01:00 UTC");
});

test("a launch has passed after its liftoff, or after its window closes", () => {
	assert.equal(hasPassed(launch(), Date.parse("2027-01-01T00:00Z")), false);
	assert.equal(hasPassed(launch({ win_open: "2026-12-26T10:00Z", win_close: "2026-12-26T11:00Z" }), now), true);
	assert.equal(hasPassed(launch({ t0: "2026-12-26T11:00Z" }), now), true);
	assert.equal(hasPassed(launch({ t0: "2026-12-26T13:00Z", win_close: "2026-12-26T11:00Z" }), now), false);
});

test("the homepage list and the schedule page agree on what has passed", () => {
	const cases = [
		{}, { win_open: "2026-12-26T10:00Z", win_close: "2026-12-26T11:00Z" }, { win_close: "2026-12-26T23:00Z" },
		{ t0: "2026-12-26T11:00Z" },
		{ t0: "2026-12-26T11:00Z", win_close: "2026-12-26T13:00Z" }, { t0: "2026-12-26T13:00Z" },
		{ win_open: null }, { win_open: null, win_close: "2026-12-26T11:00Z" },
	].map((changes) => launch(changes));
	for (const entry of cases) assert.equal(upcoming([entry], now).length, hasPassed(entry, now) ? 0 : 1);
});

test("a closing time before the opening is ignored", () => {
	const wrong = { win_open: "2026-12-26T20:00Z", win_close: "2026-12-26T11:00Z" };
	assert.equal(hasPassed(launch(wrong), now), false);
	assert.equal(line(wrong), "Window opens 20:00 UTC");
	assert.equal(calendarEvent(launch(wrong), now, url).end, Date.parse("2026-12-26T20:00Z") + defaultDurationMs);
});

test("weather needs a condition, and a temperature of 0 needs the summary", () => {
	assert.deepEqual(padWeather(launch()), {
		forecast: "Overcast · 62°F · wind 11 mph",
		updated: { iso: "2026-12-26T10:00:53.000Z", text: "Dec 26 10:00" },
	});
	for (const weather_condition of [null, "", "  "]) {
		assert.equal(padWeather(launch({ weather_condition, weather_temp: 0 })), undefined);
	}
	const bare = { weather_wind_mph: null, weather_updated: null };
	for (const weather_summary of [null, "", "Snow\nWind: 0\n", "Snow\nTemp: 05\n", "Snow\nTemp: \nWind: 0\n"]) {
		assert.equal(padWeather(launch({ ...bare, weather_temp: 0, weather_summary })).forecast, "Overcast",
			String(weather_summary));
	}
	assert.equal(padWeather(launch({ ...bare, weather_temp: 0, weather_summary: "Snow\nTemp: 0\nWind: 3\n" })).forecast,
		"Overcast · 0°F");
	assert.equal(padWeather(launch({ ...bare, weather_temp: null })).forecast, "Overcast");
	assert.equal(padWeather(launch({ weather_wind_mph: 0, weather_updated: "soon" })).updated, undefined);
	assert.match(padWeather(launch({ weather_wind_mph: 0 })).forecast, /wind 0 mph$/);
});

test("tags are trimmed and listed once", () => {
	assert.deepEqual(launchTags(launch()), ["B1095", "Series: SpaceX Starlink"]);
	assert.deepEqual(launchTags(launch({ tags: [{ id: 1, text: " A " }, { id: 2, text: "A" }, { id: 3, text: "" }] })), ["A"]);
	assert.deepEqual(launchTags(launch({ tags: null })), []);
});

test("only a launch link that matches nothing is reported missing", () => {
	assert.equal(isMissingLaunch("#launch-1", [launch()]), true);
	assert.equal(isMissingLaunch("#launch-1", []), true);
	assert.equal(isMissingLaunch("#launch-6251", [launch()]), false);
	for (const hash of ["", "#launch-", "#launch-schedule", "#top"]) assert.equal(isMissingLaunch(hash, []), false);
});

test("calendar entries are offered only while there's still something to attend", () => {
	assert.ok(calendarEvent(launch(), now, url));
	assert.equal(calendarEvent(launch({ win_open: null }), now, url), undefined);
	assert.equal(calendarEvent(launch({ win_open: "2026-12-26T11:00Z" }), now, url), undefined);
	assert.equal(calendarEvent(launch({ t0: "2026-12-26T11:00Z" }), now, url), undefined);
	assert.equal(calendarEvent(launch({ win_open: "2026-12-26T10:00Z", win_close: "2026-12-26T11:00Z" }), now, url),
		undefined);
	assert.ok(calendarEvent(launch({ win_open: "2026-12-26T11:00Z", win_close: "2026-12-26T13:00Z" }), now, url));
});

test("a launch marked as passed gets no calendar entry", () => {
	const late = launch({ t0: "2026-12-26T11:00Z", win_open: "2026-12-26T10:00Z", win_close: "2026-12-26T13:00Z" });
	assert.equal(hasPassed(late, now), true);
	assert.equal(calendarEvent(late, now, url), undefined);
});

test("a placeholder pad name is left out of the calendar location", () => {
	const pad = { name: "Pad TBD", location: { name: "Mahia Peninsula", state_name: null, country: "New Zealand" } };
	assert.equal(calendarEvent(launch({ pad }), now, url).location, "Mahia Peninsula, New Zealand");
});

test("calendar entries start at liftoff or the window opening, and say which", () => {
	const opening = calendarEvent(launch(), now, url);
	assert.equal(opening.start, Date.parse("2026-12-26T20:00Z"));
	assert.equal(opening.end, opening.start + defaultDurationMs);
	assert.equal(opening.title, "Launch window opens: Starlink (15-21)");
	assert.match(opening.description, /launch window opens, not a confirmed liftoff time/);
	assert.equal(opening.location, "SLC-4E, Vandenberg SFB, California, United States");
	assert.equal(opening.uid, "launch-6251@spacebits.net");
	assert.equal(opening.filename, "starlink-15-21.ics");

	const exact = calendarEvent(launch({ t0: "2026-12-28T09:44Z", win_close: "2026-12-28T10:44Z", slug: "" }), now, url);
	assert.equal(exact.title, "Launch: Starlink (15-21)");
	assert.doesNotMatch(exact.description, /window/);
	assert.equal(exact.end, Date.parse("2026-12-28T10:44Z"));
	assert.equal(exact.filename, "launch-6251.ics");
	assert.equal(calendarEvent(launch({ t0: "2026-12-28T09:44Z", win_close: "2026-12-28T09:44Z" }), now, url).end,
		Date.parse("2026-12-28T09:44Z") + defaultDurationMs);
});

test("the .ics file follows RFC 5545", () => {
	const name = "Crew; Cargo, and a \\ slash 🚀".repeat(6);
	const event = calendarEvent(launch({ name }), now, url);
	const file = icsFile(event, now);

	assert.ok(file.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
	assert.ok(file.endsWith("END:VEVENT\r\nEND:VCALENDAR\r\n"));
	assert.doesNotMatch(file.replaceAll("\r\n", ""), /[\r\n]/);
	for (const physical of file.split("\r\n")) {
		assert.ok(Buffer.byteLength(physical) <= 75, physical);
		// A split surrogate pair wouldn't survive the round trip through UTF-8.
		assert.equal(Buffer.from(physical).toString(), physical);
	}

	const lines = file.replaceAll("\r\n ", "").split("\r\n");
	assert.ok(lines.includes("UID:launch-6251@spacebits.net"));
	assert.ok(lines.includes("DTSTAMP:20261226T120000Z"));
	assert.ok(lines.includes("DTSTART:20261226T200000Z"));
	assert.ok(lines.includes("DTEND:20261226T203000Z"));
	assert.ok(lines.includes(`URL:${url}`));
	assert.ok(lines.includes("LOCATION:SLC-4E\\, Vandenberg SFB\\, California\\, United States"));
	const summary = lines.find((entry) => entry.startsWith("SUMMARY:"));
	assert.equal(summary, `SUMMARY:Launch window opens: ${"Crew\\; Cargo\\, and a \\\\ slash 🚀".repeat(6)}`);
	const description = lines.find((entry) => entry.startsWith("DESCRIPTION:"));
	assert.match(description, /not a confirmed liftoff time\.\\nFalcon 9 · SpaceX\\n/);

	const messy = icsFile({ ...event, title: "a\r\nb\rc\nd\u0007" }, now);
	assert.ok(messy.includes("SUMMARY:a\\nb\\nc\\nd\r\n"));
});

test("the Google Calendar link carries the same event", () => {
	const link = new URL(googleCalendarUrl(calendarEvent(launch({ name: "A & B #1" }), now, url)));
	assert.equal(link.origin + link.pathname, "https://calendar.google.com/calendar/render");
	assert.equal(link.searchParams.get("action"), "TEMPLATE");
	assert.equal(link.searchParams.get("text"), "Launch window opens: A & B #1");
	assert.equal(link.searchParams.get("dates"), "20261226T200000Z/20261226T203000Z");
	assert.ok(link.searchParams.get("details").includes(url));
	assert.match(link.searchParams.get("location"), /^SLC-4E, /);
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
