import type { Result } from "@/models/upcomingLaunchModel";

export const rocketLaunchLiveUrl = "https://www.rocketlaunch.live";

// A date without a time (or an explicit time zone) can't drive a UTC countdown.
export function parseTime(value: string | null | undefined): number {
	if (!value || !/T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)) return NaN;
	return Date.parse(value);
}

export function launchTimestamp(launch: Result): number {
	return parseTime(launch.t0);
}

// A closing time before the opening is a mistake in the feed, so it's left out.
export function windowClose(launch: Result): number {
	const closes = parseTime(launch.win_close);
	return closes < parseTime(launch.win_open) ? NaN : closes;
}

// A launch has passed after its liftoff time or, without one, after its window closes.
export function hasPassed(launch: Result, now: number): boolean {
	const timestamp = launchTimestamp(launch);
	return (Number.isFinite(timestamp) ? timestamp : windowClose(launch)) < now;
}

export function upcoming(launches: Result[], now: number): Result[] {
	return launches.filter((launch) => !hasPassed(launch, now));
}

export function launchTitle(launch: Result): string {
	const name = launch.name?.trim();
	if (name && name.toUpperCase() !== "TBD") return name;

	const provider = launch.provider?.name?.trim();
	return provider ? `${provider} mission` : "Mission TBD";
}

const utcTime = new Intl.DateTimeFormat("en-GB", {
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
	timeZone: "UTC",
});

const utcDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

// The collector runs every 15 minutes.
export const staleAfterMs = 2 * 60 * 60 * 1000;

// When the schedule was collected, if that was long enough ago for it to be out of date.
// A missing or unreadable time gives no reason to doubt the schedule.
export function outdatedSince(collectedAt: string | undefined, now: number) {
	const collected = parseTime(collectedAt);
	if (!(now - collected > staleAfterMs)) return undefined;
	return { iso: new Date(collected).toISOString(), text: `${utcDate.format(collected)}, ${utcTime.format(collected)} UTC` };
}

export function launchTime(launch: Result): string {
	const timestamp = launchTimestamp(launch);
	return Number.isFinite(timestamp) ? `${utcTime.format(timestamp)} UTC` : "Time TBD";
}

export type ScheduleTime = { iso: string; text: string };

export type LaunchSchedule = {
	liftoff?: ScheduleTime;
	window?: { label: string; opens?: ScheduleTime; closes?: ScheduleTime; datesShown: boolean };
};

function scheduleTime(timestamp: number, withDate: boolean): ScheduleTime {
	const time = utcTime.format(timestamp);
	return { iso: new Date(timestamp).toISOString(), text: withDate ? `${utcDate.format(timestamp)} ${time}` : time };
}

function openingLabel(opens: number, now: number) {
	return `Window ${opens > now ? "opens" : "opened"}`;
}

// What to show in place of a liftoff time that isn't known yet. It is never the liftoff itself.
export function windowOpening(launch: Result, now: number): { label: string; time: ScheduleTime } | undefined {
	const opens = parseTime(launch.win_open);
	if (Number.isFinite(launchTimestamp(launch)) || !Number.isFinite(opens)) return undefined;
	return { label: openingLabel(opens, now), time: scheduleTime(opens, false) };
}

// The exact liftoff time and the launch window, leaving out whatever would only repeat the liftoff.
export function launchSchedule(launch: Result, now: number): LaunchSchedule {
	const liftoff = launchTimestamp(launch);
	let opens = parseTime(launch.win_open);
	let closes = windowClose(launch);

	if (Number.isFinite(liftoff)) {
		if (opens === liftoff) opens = NaN;
		if (closes === liftoff && !Number.isFinite(opens)) closes = NaN;
	} else if (closes === opens) {
		closes = NaN;
	}

	// Dates are only needed when a time falls on another day than the launch itself.
	const times = [liftoff, opens, closes].filter(Number.isFinite);
	const datesShown = new Set(times.map((time) => utcDate.format(time))).size > 1;
	const schedule: LaunchSchedule = {};
	if (Number.isFinite(liftoff)) schedule.liftoff = scheduleTime(liftoff, false);

	const hasOpening = Number.isFinite(opens);
	const hasClosing = Number.isFinite(closes);
	if (hasOpening || hasClosing) {
		const label = hasOpening && hasClosing
			? "Window"
			: hasOpening
				? openingLabel(opens, now)
				: `Window ${closes > now ? "closes" : "closed"}`;
		schedule.window = {
			label,
			opens: hasOpening ? scheduleTime(opens, datesShown) : undefined,
			closes: hasClosing ? scheduleTime(closes, datesShown) : undefined,
			datesShown,
		};
	}
	return schedule;
}

// The backend stores a missing temperature as 0, so a 0 needs the summary to back it up.
function temperature(launch: Result): number | undefined {
	const value = launch.weather_temp;
	if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
	if (value !== 0) return value;
	const summary = /^Temp:[ \t]*(-?\d+(?:\.\d+)?)[ \t]*$/m.exec(launch.weather_summary ?? "")?.[1];
	return summary !== undefined && Number(summary) === 0 ? 0 : undefined;
}

export function padWeather(launch: Result): { forecast: string; updated?: ScheduleTime } | undefined {
	const condition = launch.weather_condition?.trim();
	if (!condition) return undefined;

	const degrees = temperature(launch);
	const wind = launch.weather_wind_mph;
	const updated = parseTime(launch.weather_updated);
	return {
		forecast: [
			condition,
			degrees !== undefined && `${Math.round(degrees)}°F`,
			typeof wind === "number" && Number.isFinite(wind) && `wind ${Math.round(wind)} mph`,
		].filter(Boolean).join(" · "),
		updated: Number.isFinite(updated) ? scheduleTime(updated, true) : undefined,
	};
}

export function launchTags(launch: Result): string[] {
	return [...new Set((launch.tags ?? []).map((tag) => tag.text?.trim()).filter(Boolean))];
}

// True for a #launch-<id> link whose launch has dropped out of the schedule.
export function isMissingLaunch(hash: string, launches: Result[]): boolean {
	const id = /^#launch-(\d+)$/.exec(hash)?.[1];
	return id !== undefined && !launches.some((launch) => String(launch.id) === id);
}
