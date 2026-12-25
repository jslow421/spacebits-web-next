import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
	day, formatDuration, formatLocalTime, isIssFeed, segmentAt, timeSegments, trajectoryStatus, utcMillis,
} from "../src/app/iss/feed.ts";
import { locationError, parseCoordinates } from "../src/app/iss/location.ts";
import { earthFrame, interpolate, isSunlit, observe, sunPosition } from "../src/app/iss/orbit.ts";
import { minimumElevation, searchPasses, twilightElevation } from "../src/app/iss/passes.ts";
import { groundTrack, mapPath, positionAt } from "../src/app/iss/track.ts";

function fixture(name) {
	return JSON.parse(readFileSync(new URL(`./fixtures/iss/${name}.json`, import.meta.url), "utf8"));
}

const feed = fixture("nasa-2026-12-18");
const reference = fixture("astropy-reference");
const segments = timeSegments(feed);
const start = Date.parse(feed.validFromUtc);
const end = Date.parse(feed.validUntilUtc);

function close(actual, expected, tolerance) {
	assert.ok(Math.abs(actual - expected) <= tolerance, `Expected ${actual} within ${tolerance} of ${expected}`);
}

test("accepts NASA v1 data and rejects invalid frame, time, overlap and samples", () => {
	assert.ok(isIssFeed(feed));
	for (const malformed of [undefined, null, { ...feed, schemaVersion: 2 }, { ...feed, referenceFrame: "TEME" },
		{ ...feed, validFromUtc: "2026-12-32T00:00:00Z" }, { ...feed, fetchedAtUtc: "2026-12-18T12:00:00Z" }]) {
		assert.equal(isIssFeed(malformed), false);
	}
	for (const patch of [
		(segment) => { segment.validFromUtc = "2026-12-18T11:59:00.000Z"; },
		(segment) => { segment.vectors[1][0] = Infinity; },
		(segment) => { segment.vectors[1][0] = 241; },
		(segment) => { segment.vectors[1][0] = 0; },
		(segment) => { segment.vectors[1][1] = null; },
		(segment) => { segment.vectors[1][4] = 7000; },
	]) {
		const malformed = structuredClone(feed);
		patch(malformed.segments[0]);
		assert.equal(isIssFeed(malformed), false);
	}
	const overlapping = { ...feed, segments: [feed.segments[0], ...feed.segments] };
	assert.equal(isIssFeed(overlapping), false);
});

test("interpolates across unequal fractional sample offsets with endpoint velocities", () => {
	const epoch = utcMillis("2026-12-18T12:00:00.1255Z");
	assert.equal(epoch - start, 125.5);
	const segment = {
		epoch, from: epoch + 100, until: epoch + 5500,
		vectors: [[0, 0, 0, 0, 0, 1, 2], [1.5, 3.375, 1.5, 3, 6.75, 1, 2], [6, 216, 6, 12, 108, 1, 2]],
	};
	assert.deepEqual(interpolate(segment, epoch + 1500), [3.375, 1.5, 3]);
	const result = interpolate(segment, epoch + 3000);
	for (const [axis, expected] of [27, 3, 6].entries()) close(result[axis], expected, 1e-10);
	assert.equal(interpolate(segment, epoch + 99), undefined);
	assert.equal(interpolate(segment, epoch + 5501), undefined);
	assert.equal(interpolate(segment, epoch + 5500)[1], 5.5);
});

test("requires current coverage and prefers the later segment at a shared boundary", () => {
	assert.equal(segmentAt(segments, start - 1), undefined);
	assert.equal(segmentAt(segments, segments[0].until + 1), undefined);
	assert.equal(segmentAt(segments, end + 1), undefined);
	assert.equal(segmentAt(segments, end), segments.at(-1));
	const second = { ...segments[1], from: segments[0].until };
	assert.equal(segmentAt([segments[0], second], second.from), second);
	assert.equal(trajectoryStatus(feed, undefined, end + 1), "unavailable");
	const fourDaysLater = Date.parse(feed.sourceGeneratedAtUtc) + 4 * day;
	assert.equal(trajectoryStatus(feed, second, fourDaysLater), "current");
	assert.equal(trajectoryStatus(feed, second, fourDaysLater + 1), "older");
});

test("agrees with the independent Astropy Earth-fixed NASA OEM ground positions", () => {
	for (const expected of reference.ground) {
		const time = Date.parse(expected.time);
		const result = positionAt(segmentAt(segments, time), time);
		close(result.latitude, expected.latitude, 0.005);
		close(result.longitude, expected.longitude, 0.005);
		close(result.altitudeKm, expected.altitudeKm, 0.01);
	}
});

for (const site of ["chicago", "sydney"]) {
	test(`agrees with Astropy/SciPy on the visible portions of NASA OEM passes over ${site}`, () => {
		const { location, passes: expected } = reference[site];
		const actual = searchPasses(segments, location, start);
		assert.equal(actual.length, expected.length);
		for (const [index, pass] of actual.entries()) {
			for (const phase of ["start", "peak", "end"]) {
				close(pass[phase].time, Date.parse(expected[index][phase].time), 4000);
				close(pass[phase].elevation, expected[index][phase].elevation, 0.35);
				const azimuthError = (pass[phase].azimuth - expected[index][phase].azimuth + 540) % 360 - 180;
				close(azimuthError, 0, 1.25);
			}
			assert.deepEqual(pass.skyPath[0], pass.start);
			assert.deepEqual(pass.skyPath.at(-1), pass.end);
		}
	});
}

test("excludes independently identified daylight and umbra passes above 10 degrees", () => {
	const { location, daylight, shadow } = reference.chicago;
	const look = observe(location);
	for (const [stamps, visibleSun] of [[daylight, true], [shadow, false]]) {
		for (const timestamp of stamps) {
			const time = Date.parse(timestamp);
			const position = interpolate(segmentAt(segments, time), time);
			const rotate = earthFrame(time);
			const sun = sunPosition(time);
			assert.ok(look(rotate(position)).elevation > minimumElevation);
			assert.equal(look(rotate(sun)).elevation > twilightElevation, visibleSun);
			assert.equal(isSunlit(position, sun), visibleSun);
			assert.deepEqual(searchPasses(segments, location, time - 300_000, { until: time + 300_000 }), []);
		}
	}
});

test("clips a visible pass at a segment boundary and never carries it through a gap", () => {
	const { location, passes: [first] } = reference.chicago;
	const boundary = Date.parse(first.start.time) + 20_000;
	const split = [
		{ ...segments.at(-1), until: boundary },
		{ ...segments.at(-1), from: boundary + 200_000 },
	];
	const [clipped] = searchPasses(split, location, boundary - 60_000, { until: boundary + 150_000 });
	assert.ok(clipped.limitedByCoverage);
	assert.equal(clipped.end.time, boundary);
	assert.deepEqual(searchPasses(split, location, boundary + 1, { until: boundary + 150_000 }), []);
});

test("a pass in the current time bucket does not consume the next preview's limit", () => {
	const { location, passes: expected } = reference.chicago;
	const bucketEnd = Date.parse(expected[0].end.time) + 5_000;
	const passes = searchPasses(segments, location, start, { limit: 1, limitAfter: bucketEnd });
	assert.equal(passes.length, 2);
	assert.ok(passes[1].start.time > bucketEnd);
});

test("the next visible pass can start more than three days into the available forecast", () => {
	const { location, passes: [expected] } = reference.chicago;
	const now = start - 4 * day;
	const initialSegment = {
		...segments[0], epoch: now, from: now, until: now + 1000,
	};
	const passes = searchPasses([initialSegment, ...segments], location, now, { limit: 1 });
	assert.equal(passes.length, 1);
	assert.ok(passes[0].start.time > now + 3 * day);
	close(passes[0].start.time, Date.parse(expected.start.time), 4000);
	close(passes[0].end.time, Date.parse(expected.end.time), 4000);
});

test("draws track discontinuities at the antimeridian and segment gaps", () => {
	const point = (longitude, latitude) => ({ longitude, latitude, altitudeKm: 400 });
	assert.equal(mapPath([point(170, 0), point(-170, 10)]), "M700.00,180.00L720.00,170.00M0.00,170.00L20.00,160.00");
	assert.equal(mapPath([point(-170, 0), point(170, -10)]), "M20.00,180.00L0.00,190.00M720.00,190.00L700.00,200.00");
	const split = [{ ...segments[0], until: start + 300_000 }, { ...segments[0], from: start + 600_000 }];
	const track = groundTrack(split, start + 700_000);
	assert.equal(track.past.length, 2);
	assert.equal(track.future.length, 1);
});

test("shows the second of a sub-minute pass start and its duration", () => {
	const { start, end } = reference.sydney.passes[0];
	assert.match(formatLocalTime(Date.parse(start.time), "UTC"), /12:50:18.*UTC/);
	assert.equal(formatDuration(Date.parse(end.time) - Date.parse(start.time)), "24 sec");
});

test("formats local date and zone across DST and the international date boundary", () => {
	const winter = Date.parse("2026-12-26T03:30:00Z");
	const summer = Date.parse("2026-07-26T03:30:00Z");
	assert.match(formatLocalTime(winter, "America/Chicago"), /Dec 25.*9:30.*CST/);
	assert.match(formatLocalTime(summer, "America/Chicago"), /Jul 25.*10:30.*CDT/);
	assert.match(formatLocalTime(winter, "Australia/Sydney"), /Dec 26.*2:30/);
});

test("validates manual coordinates and preserves a useful denied-location fallback", () => {
	assert.deepEqual(parseCoordinates(" 41.5 ", "-87.63"), { latitude: 41.5, longitude: -87.63 });
	assert.deepEqual(parseCoordinates("+90", "-180"), { latitude: 90, longitude: -180 });
	for (const [lat, lon] of [["", "0"], ["90.01", "0"], ["0", "-180.01"], ["40N", "20"], ["1e1", "0"]]) {
		assert.equal(parseCoordinates(lat, lon), undefined);
	}
	assert.match(locationError(1), /declined.*Enter your coordinates/);
	assert.match(locationError(3), /timed out/);
});
