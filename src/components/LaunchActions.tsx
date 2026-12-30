"use client";

import { calendarEvent, googleCalendarUrl, icsFile, type CalendarEvent } from "@/components/launchCalendar";
import { launchHref } from "@/components/launches";
import { shareLink, type ShareOutcome } from "@/components/shareLink";
import type { UpcomingLaunch } from "@/models/upcomingLaunchModel";
import { ArrowTopRightOnSquareIcon, CalendarDaysIcon, ShareIcon } from "@heroicons/react/24/outline";
import { useEffect, useState } from "react";

const actionStyle = `inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3.5 py-2 text-xs
	font-semibold text-cyan-300 hover:border-cyan-300/60 sm:text-sm`;

function download(event: CalendarEvent) {
	const file = new Blob([icsFile(event, Date.now())], { type: "text/calendar;charset=utf-8" });
	const link = document.createElement("a");
	link.href = URL.createObjectURL(file);
	link.download = event.filename;
	document.body.append(link);
	link.click();
	link.remove();
	// Some browsers read the file after the click returns.
	setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

// Only rendered once the feed has loaded in the browser, so window is available.
export default function LaunchActions({ launch, updatedAt, now }: {
	launch: UpcomingLaunch;
	updatedAt: string;
	now: number;
}) {
	const [outcome, setOutcome] = useState<ShareOutcome>();
	const title = launch.name;
	const url = `${window.location.origin}${launchHref(launch.id)}`;
	const event = calendarEvent(launch, updatedAt, now, url);

	useEffect(() => {
		if (outcome !== "copied") return;
		const timer = setTimeout(() => setOutcome(undefined), 4000);
		return () => clearTimeout(timer);
	}, [outcome]);

	async function share() {
		setOutcome(undefined);
		setOutcome(await shareLink({ title, url }, navigator));
	}

	return (
		<div className="mt-4">
			<div className="flex flex-wrap items-center gap-2">
				{event && (
					<>
						<button type="button" onClick={() => download(event)} className={actionStyle}>
							<CalendarDaysIcon aria-hidden className="size-4" />
							Add to calendar <span className="sr-only">(.ics file) for {title}</span>
						</button>
						<a href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer" className={actionStyle}>
							Google Calendar <span className="sr-only">for {title} (opens in a new tab)</span>
							<ArrowTopRightOnSquareIcon aria-hidden className="size-4" />
						</a>
					</>
				)}
				<button type="button" onClick={share} className={actionStyle}>
					<ShareIcon aria-hidden className="size-4" />
					Share <span className="sr-only">{title}</span>
				</button>
			</div>
			{/* Stays mounted so that screen readers hear each change. */}
			<div role="status" className="text-xs text-slate-300 sm:text-sm">
				{outcome === "copied" && <p className="mt-2">Link copied</p>}
				{outcome === "failed" && (
					<p className="mt-2 text-amber-200">
						Couldn’t copy the link. Copy it from here:{" "}
						<span className="break-all text-slate-300 select-all">{url}</span>
					</p>
				)}
			</div>
		</div>
	);
}
