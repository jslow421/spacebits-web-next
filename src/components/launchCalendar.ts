import type { UpcomingLaunch } from "../models/upcomingLaunchModel";
import { launchLibraryUrl } from "./launchResults.ts";
import { actionableLiftoff, launchSite, launchWindow } from "./launches.ts";

// Used when the feed gives no window that closes after liftoff.
export const defaultDurationMs = 30 * 60 * 1000;

export type CalendarEvent = {
	uid: string;
	// Goes up with each newer schedule, so that calendar apps move the entry they have.
	sequence: number;
	modified: number;
	title: string;
	description: string;
	location: string;
	url: string;
	start: number;
	end: number;
	filename: string;
};

export function calendarEvent(launch: UpcomingLaunch, updatedAt: string, now: number, url: string): CalendarEvent | undefined {
	const start = actionableLiftoff(launch, updatedAt, now);
	if (start === undefined) return undefined;

	const modified = Date.parse(updatedAt);
	const close = launch.window?.end;
	const slug = launch.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

	return {
		uid: `launch-${launch.id}@spacebits.net`,
		sequence: Math.floor(modified / 60_000),
		modified,
		title: `Launch: ${launch.name}`,
		description: [
			launch.provider,
			launchWindow(launch),
			"Launch schedules may change. Check the latest time:",
			url,
			`Data from The Space Devs: ${launchLibraryUrl}`,
		].filter(Boolean).join("\n"),
		location: launchSite(launch),
		url,
		start,
		end: close !== undefined && close > start ? close : start + defaultDurationMs,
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
		`SEQUENCE:${event.sequence}`,
		`LAST-MODIFIED:${utcStamp(event.modified)}`,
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
