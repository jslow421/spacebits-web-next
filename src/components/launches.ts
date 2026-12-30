import type { UpcomingLaunch, UpcomingLaunchesFeed } from "../models/upcomingLaunchModel";
import { isRecord, isTimestamp, text } from "./launchResults.ts";

export const maxLaunches = 25;

// The collector runs every 15 minutes and keeps its last good snapshot when the source fails.
export const staleAfterMs = 60 * 60 * 1000;

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const goStatus = 1;
const secondPrecision = 0;
const minutePrecision = 1;

function time(value: unknown) {
	return isTimestamp(value) ? Date.parse(value) : undefined;
}

function code(value: unknown) {
	return isRecord(value) && Number.isInteger(value.id) ? value.id as number : undefined;
}

function hasExactPrecision(precision: number | undefined) {
	return precision === secondPrecision || precision === minutePrecision;
}

function parseLaunch(row: unknown): UpcomingLaunch | undefined {
	if (!isRecord(row) || typeof row.id !== "string" || !uuid.test(row.id)) return undefined;
	const name = text(row.name);
	const net = time(row.net);
	if (!name || net === undefined) return undefined;

	const launch: UpcomingLaunch = {
		id: row.id,
		name,
		net,
		mission: text(row.mission),
		provider: text(row.provider),
		vehicle: text(row.vehicle),
		pad: text(row.pad),
		location: text(row.location),
		orbit: text(row.orbit),
		description: text(row.mission_description),
		status: code(row.status),
		precision: code(row.net_precision),
	};

	// A hold, a tentative time or a coarse estimate has no liftoff, whatever the row claims.
	if (launch.status !== goStatus || !hasExactPrecision(launch.precision)) return launch;
	launch.liftoff = time(row.liftoff_at);
	if (launch.liftoff === undefined) return launch;

	// The window, probability and concerns are only meaningful for a confirmed attempt.
	const start = time(row.window_start);
	const end = time(row.window_end);
	if (start !== undefined && end !== undefined && start <= launch.liftoff && launch.liftoff <= end) {
		launch.window = { start, end };
	}
	const { probability } = row;
	if (typeof probability === "number" && probability >= 0 && probability <= 100) launch.probability = probability;
	launch.weatherConcerns = text(row.weather_concerns);
	return launch;
}

// A bad entry is left out. A list with nothing usable in it counts as a bad response.
export function isUpcomingLaunchesFeed(data: unknown): data is UpcomingLaunchesFeed {
	return isRecord(data) && isTimestamp(data.updated_at) && Array.isArray(data.launches)
		&& (data.launches.length === 0 || data.launches.some((row) => parseLaunch(row) !== undefined));
}

// The usable rows, soonest first and listed once.
export function scheduledLaunches(feed: UpcomingLaunchesFeed): UpcomingLaunch[] {
	const byId = new Map<string, UpcomingLaunch>();
	for (const row of feed.launches) {
		const launch = parseLaunch(row);
		if (launch && !byId.has(launch.id)) byId.set(launch.id, launch);
	}
	return [...byId.values()].sort((a, b) => a.net - b.net).slice(0, maxLaunches);
}

export function isStale(updatedAt: string, now: number) {
	return now - Date.parse(updatedAt) > staleAfterMs;
}

// A countdown or a calendar entry needs a confirmed time, still ahead, from a schedule that is current.
export function actionableLiftoff(launch: UpcomingLaunch, updatedAt: string, now: number): number | undefined {
	const { liftoff } = launch;
	return liftoff !== undefined && liftoff > now && !isStale(updatedAt, now) ? liftoff : undefined;
}

// This says nothing about the outcome. A "Go" time that has gone by no longer arrives as a liftoff,
// so it is recognised here to stop the flight being presented as next.
export function hasPassed(launch: UpcomingLaunch, now: number): boolean {
	if (launch.liftoff !== undefined) return launch.liftoff <= now;
	return launch.status === goStatus && hasExactPrecision(launch.precision) && launch.net <= now;
}

export function upcoming(launches: UpcomingLaunch[], now: number): UpcomingLaunch[] {
	return launches.filter((launch) => !hasPassed(launch, now));
}

// The mission and vehicle are each shown once: as the title and in the line beneath it.
export function launchNames(launch: UpcomingLaunch): { title: string; vehicle?: string } {
	const { name, mission, vehicle } = launch;
	// Without a separate vehicle, the display name is the only place that may mention it.
	if (!vehicle) return { title: name };
	const prefix = `${vehicle} | `;
	const title = mission ?? (name.startsWith(prefix) ? name.slice(prefix.length).trim() : name);
	return { title, vehicle: title === vehicle ? undefined : vehicle };
}

export function launchSummary(launch: UpcomingLaunch): string {
	const orbit = launch.orbit === "Unknown" ? "Unknown orbit" : launch.orbit;
	return [launchNames(launch).vehicle, launch.provider, orbit].filter(Boolean).join(" · ");
}

export function launchPad(launch: UpcomingLaunch): string | undefined {
	return /^(unknown pad|pad tbd)$/i.test(launch.pad ?? "") ? undefined : launch.pad;
}

export function launchSite(launch: UpcomingLaunch): string {
	return [launchPad(launch), launch.location].filter(Boolean).join(", ");
}

const statusLabels: Record<number, string> = {
	1: "Go for launch",
	2: "To be determined",
	5: "On hold",
	8: "To be confirmed",
};

export function statusLabel(launch: UpcomingLaunch): string {
	return (launch.status !== undefined && statusLabels[launch.status]) || "Status unknown";
}

const utcTime = new Intl.DateTimeFormat("en-GB", {
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
	timeZone: "UTC",
});
const utcDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const utcDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const utcMonth = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

export function formatUtc(timestamp: number): string {
	return `${utcDate.format(timestamp)}, ${utcTime.format(timestamp)} UTC`;
}

// NET, cut to the precision the source gives it. A coarse estimate's day and time are placeholders.
function coarseDate(net: number, precision: number | undefined): string | undefined {
	if (precision === undefined || precision < 0) return undefined;
	// Second, minute, hour, morning, afternoon and day all settle the date.
	if (precision <= 5) return utcDate.format(net);
	const date = new Date(net);
	const year = date.getUTCFullYear();
	if (precision === 6) {
		const monday = net - ((date.getUTCDay() + 6) % 7) * 24 * 60 * 60 * 1000;
		return `Week of ${utcDate.format(monday)}`;
	}
	if (precision === 7) return utcMonth.format(net);
	if (precision <= 11) return `Q${precision - 7} ${year}`;
	if (precision <= 13) return `${precision === 12 ? "First" : "Second"} half of ${year}`;
	return precision === 14 ? String(year) : undefined;
}

export type LaunchWhen = {
	date: string;
	time: string;
	// For a <time> element, only when the time is confirmed.
	iso?: string;
};

export function launchWhen(launch: UpcomingLaunch): LaunchWhen {
	const { liftoff } = launch;
	if (liftoff !== undefined) {
		return { date: utcDate.format(liftoff), time: `${utcTime.format(liftoff)} UTC`, iso: new Date(liftoff).toISOString() };
	}
	return { date: coarseDate(launch.net, launch.precision) ?? "Date TBD", time: "Time TBD" };
}

export function launchWindow(launch: UpcomingLaunch): string | undefined {
	const { window, liftoff } = launch;
	if (!window || liftoff === undefined) return undefined;
	if (window.start === window.end) return "Instantaneous window";
	// Dates are only needed when a bound falls on another day than the launch itself.
	const days = new Set([liftoff, window.start, window.end].map((value) => utcDay.format(value)));
	const bound = (value: number) => `${days.size > 1 ? `${utcDay.format(value)} ` : ""}${utcTime.format(value)}`;
	return `Window ${bound(window.start)}${days.size > 1 ? " – " : "–"}${bound(window.end)} UTC`;
}

export function launchHref(id: string) {
	return `/upcominglaunches#launch-${id}`;
}

// The UUID in a #launch-<uuid> link.
export function linkedLaunchId(hash: string): string | undefined {
	const id = hash.startsWith("#launch-") ? hash.slice("#launch-".length) : "";
	return uuid.test(id) ? id : undefined;
}

// The number in a link shared before launches had UUIDs.
export function legacyLaunchId(hash: string): string | undefined {
	return /^#launch-(\d+)$/.exec(hash)?.[1];
}
