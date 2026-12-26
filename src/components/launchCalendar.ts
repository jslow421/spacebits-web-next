import type { Result } from "@/models/upcomingLaunchModel";
import {
	hasPassed, launchTimestamp, launchTitle, parseTime, rocketLaunchLiveUrl, windowClose,
} from "./launches.ts";

// Used when the feed gives no closing time.
export const defaultDurationMs = 30 * 60 * 1000;

export type CalendarEvent = {
	uid: string;
	title: string;
	description: string;
	location: string;
	url: string;
	start: number;
	end: number;
	filename: string;
};

export function calendarEvent(launch: Result, now: number, url: string): CalendarEvent | undefined {
	const liftoff = launchTimestamp(launch);
	const isExact = Number.isFinite(liftoff);
	const start = isExact ? liftoff : parseTime(launch.win_open);
	const close = windowClose(launch);
	if (hasPassed(launch, now) || !Number.isFinite(start) || !(start > now || close > now)) return undefined;

	const title = launchTitle(launch);
	const { name: pad, location } = launch.pad ?? {};
	const slug = launch.slug?.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

	return {
		uid: `launch-${launch.id}@spacebits.net`,
		title: isExact ? `Launch: ${title}` : `Launch window opens: ${title}`,
		description: [
			!isExact && "This is when the launch window opens, not a confirmed liftoff time.",
			[launch.vehicle?.name, launch.provider?.name].filter(Boolean).join(" · "),
			"Launch schedules may change. Check the latest time:",
			url,
			`Data by RocketLaunch.Live: ${rocketLaunchLiveUrl}`,
		].filter(Boolean).join("\n"),
		location: [!/^pad tbd$/i.test(pad?.trim() ?? "") && pad, location?.name, location?.state_name, location?.country]
			.filter(Boolean)
			.join(", "),
		url,
		start,
		end: close > start ? close : start + defaultDurationMs,
		filename: `${slug || `launch-${launch.id}`}.ics`,
	};
}

// 20261226T200000Z
function utcStamp(timestamp: number) {
	return new Date(timestamp).toISOString().replace(/[-:]|\.\d{3}/g, "");
}

// RFC 5545 section 3.3.11. Other control characters aren't allowed in text at all.
function escapeText(value: string) {
	return value
		.replace(/[\\;,]/g, "\\$&")
		.replace(/\r\n|\r|\n/g, "\\n")
		.replace(/(?!\t)\p{Cc}/gu, "");
}

const encoder = new TextEncoder();

// Lines are limited to 75 octets, and a character must not be split across two of them.
function fold(line: string) {
	let folded = "";
	let octets = 0;
	for (const character of line) {
		const size = encoder.encode(character).length;
		if (octets + size > 75) {
			folded += "\r\n ";
			octets = 1;
		}
		folded += character;
		octets += size;
	}
	return folded;
}

export function icsFile(event: CalendarEvent, createdAt: number): string {
	return [
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//SpaceBits//Upcoming Launches//EN",
		"CALSCALE:GREGORIAN",
		"BEGIN:VEVENT",
		`UID:${event.uid}`,
		`DTSTAMP:${utcStamp(createdAt)}`,
		`DTSTART:${utcStamp(event.start)}`,
		`DTEND:${utcStamp(event.end)}`,
		`SUMMARY:${escapeText(event.title)}`,
		`DESCRIPTION:${escapeText(event.description)}`,
		event.location && `LOCATION:${escapeText(event.location)}`,
		`URL:${event.url}`,
		"END:VEVENT",
		"END:VCALENDAR",
	].filter(Boolean).map((line) => `${fold(line)}\r\n`).join("");
}

export function googleCalendarUrl(event: CalendarEvent): string {
	const query = new URLSearchParams({
		action: "TEMPLATE",
		text: event.title,
		dates: `${utcStamp(event.start)}/${utcStamp(event.end)}`,
		details: event.description,
	});
	if (event.location) query.set("location", event.location);
	return `https://calendar.google.com/calendar/render?${query}`;
}
