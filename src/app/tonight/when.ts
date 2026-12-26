import { launchTimestamp, parseTime, upcoming, windowClose } from "../../components/launches.ts";
import type { Result } from "../../models/upcomingLaunchModel";

type Night = { start: number; end: number };

const day = 24 * 60 * 60_000;
const dayFormat = { weekday: "long", month: "long", day: "numeric" } satisfies Intl.DateTimeFormatOptions;

/** Names the day of an ISS pass by the reader's clock. */
export function passDay(start: number, now: number, night: Night): string {
	// Passes need a dark sky, so one after midday belongs to that evening, even if it comes before 6 PM.
	const midday = new Date(night.start).setHours(12, 0, 0, 0);
	if (start >= midday && start < night.end) return "Tonight";
	const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0);
	// Rounded, because a day that changes the clocks isn't 24 hours long.
	const days = Math.round((midnight(start) - midnight(now)) / day);
	const part = new Date(start).getHours() < 12 ? "morning" : "evening";
	if (days === 0) return `This ${part}`;
	if (days === 1) return `Tomorrow ${part}`;
	return new Date(start).toLocaleDateString("en-US", dayFormat);
}

/** What is left of the night: a forecast period that has ended is no longer part of the outlook. */
export function restOfNight(now: number, night: Night) {
	return { start: Math.max(night.start, now), end: night.end, underWay: now > night.start };
}

// A window with no closing time is taken to be over a day after it opened, as in the app.
function isStale(launch: Result, now: number): boolean {
	if (Number.isFinite(launchTimestamp(launch)) || Number.isFinite(windowClose(launch))) return false;
	return parseTime(launch.win_open) <= now - day;
}

/** The launches to show, and which of all the current ones could go before the night ends. */
export function pickLaunches(launches: Result[], now: number, night: Night, limit = 3) {
	const current = upcoming(launches, now).filter((launch) => !isStale(launch, now));
	const soon = current.filter((launch) => {
		const liftoff = launchTimestamp(launch);
		return (Number.isFinite(liftoff) ? liftoff : parseTime(launch.win_open)) < night.end;
	});
	// Those lead, followed by the schedule in its own order.
	const shown = [...soon, ...current.filter((launch) => !soon.includes(launch))].slice(0, limit);
	return { shown, soon };
}

/** How to introduce an asteroid's closest approach, if the feed says when it is. */
export function approachTiming(time: number | undefined, now: number) {
	if (typeof time !== "number" || !Number.isFinite(time) || time <= 0) return undefined;
	return { label: time > now ? "Closest at" : "Passed closest at", time };
}
