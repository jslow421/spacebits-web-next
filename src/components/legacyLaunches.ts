import type { LegacyLaunch, LegacyLaunchesFeed } from "../models/upcomingLaunchModel";
import { isRecord, text } from "./launchResults.ts";

export const rocketLaunchLiveUrl = "https://www.rocketlaunch.live";

// A date without a time (or an explicit time zone) isn't a time of day.
function parseTime(value: unknown): number {
	if (typeof value !== "string" || !/T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)) return NaN;
	return Date.parse(value);
}

const utc = new Intl.DateTimeFormat("en-US", {
	month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC",
});

export function isLegacyLaunchesFeed(data: unknown): data is LegacyLaunchesFeed {
	return isRecord(data) && isRecord(data.launches) && Array.isArray(data.launches.result);
}

// Looked up by its own number only. Nothing ties it to a flight in the current schedule.
export function legacyLaunch(feed: LegacyLaunchesFeed, id: string, now: number) {
	const found: LegacyLaunch | undefined = feed.launches.result.find((launch) => isRecord(launch) && String(launch.id) === id);
	if (!found) return undefined;

	const provider = text(found.provider?.name);
	const name = text(found.name);
	const liftoff = parseTime(found.t0);
	const opens = parseTime(found.win_open);
	const collected = parseTime(feed.collected_at);
	return {
		title: name && name.toUpperCase() !== "TBD" ? name : provider ? `${provider} mission` : "Mission TBD",
		summary: [text(found.vehicle?.name), provider].filter(Boolean).join(" · "),
		site: [text(found.pad?.name), text(found.pad?.location?.name)].filter(Boolean).join(", "),
		// A timestamp carries its own date, so the feed's date text is only needed without one.
		when: Number.isFinite(liftoff) ? `${utc.format(liftoff)} UTC`
			: Number.isFinite(opens) ? `Window opens ${utc.format(opens)} UTC`
				: `${text(found.date_str) ?? "Date TBD"} · Time TBD`,
		passed: liftoff <= now,
		asOf: Number.isFinite(collected) ? `${utc.format(collected)} UTC` : undefined,
	};
}
