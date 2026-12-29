"use client";

import LaunchActions from "@/components/LaunchActions";
import LaunchCredit from "@/components/LaunchCredit";
import LaunchDataAge from "@/components/LaunchDataAge";
import {
	hasPassed, isMissingLaunch, launchSchedule, launchTags, launchTitle, padWeather, type LaunchSchedule,
} from "@/components/launches";
import { useClock } from "@/components/useClock";
import { useLaunches } from "@/components/useSpaceFeed";
import { getImageForType, getRocketType } from "@/models/rockets";
import { CloudIcon, MapPinIcon } from "@heroicons/react/24/outline";
import Image from "next/image";
import { useEffect, useSyncExternalStore } from "react";

function subscribeToHash(onChange: () => void) {
	window.addEventListener("hashchange", onChange);
	return () => window.removeEventListener("hashchange", onChange);
}

function Schedule({ schedule: { liftoff, window: launchWindow } }: { schedule: LaunchSchedule }) {
	if (!liftoff && !launchWindow) return <span>Time TBD</span>;

	return (
		<>
			{liftoff && <time dateTime={liftoff.iso}>{liftoff.text} UTC</time>}
			{launchWindow && (
				<span>
					{launchWindow.label}{" "}
					{launchWindow.opens && <time dateTime={launchWindow.opens.iso}>{launchWindow.opens.text}</time>}
					{launchWindow.opens && launchWindow.closes && (launchWindow.datesShown ? " – " : "–")}
					{launchWindow.closes && <time dateTime={launchWindow.closes.iso}>{launchWindow.closes.text}</time>}
					{" UTC"}
				</span>
			)}
		</>
	);
}

export default function UpcomingLaunchesView() {
	const { data, isLoading, error, retry } = useLaunches();
	const now = useClock();
	// Every time on a card depends on the clock, so the cards wait for its first reading.
	const schedule = now === undefined ? undefined : data;
	const launches = schedule?.launches.result ?? [];
	// Next.js can drop the hash with pushState, which fires no hashchange. The clock's next render reads it again.
	const hash = useSyncExternalStore(subscribeToHash, () => window.location.hash, () => "");

	useEffect(() => {
		document.title = "Upcoming Launches - SpaceBits";
	}, []);

	// Runs when the cards first appear and when the hash changes, not on each tick of the clock.
	useEffect(() => {
		if (!schedule || !/^#launch-\d+$/.test(hash)) return;

		const linked = document.getElementById(hash.slice(1));
		linked?.setAttribute("aria-current", "location");
		linked?.scrollIntoView({ block: "start" });
		return () => linked?.removeAttribute("aria-current");
	}, [schedule, hash]);

	return (
		<section className="shell py-12 sm:py-16" aria-labelledby="launch-schedule">
			<h1 id="launch-schedule" className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
				Upcoming launches
			</h1>
			<p className="mt-3 max-w-prose text-base/7 text-slate-400">
				Track missions from launch sites around the world. All times are in UTC and schedules may change.
			</p>
			<LaunchDataAge collectedAt={data?.collected_at} now={now} className="mt-4" />

			{isLoading && <p role="status" className="mt-8 text-slate-400">Loading launch schedule…</p>}
			{error && (
				<div className="mt-8 rounded-xl border border-white/10 bg-[#0f141e] p-5">
					<p role="status" className="text-slate-300">The launch schedule is unavailable right now.</p>
					<button type="button" onClick={retry} className="mt-3 font-semibold text-cyan-300 hover:underline">
						Try again
					</button>
				</div>
			)}
			{schedule && launches.length === 0 && (
				<p role="status" className="mt-8 text-slate-400">No launches are listed in the schedule.</p>
			)}

			{schedule && isMissingLaunch(hash, launches) && (
				<p role="status" className="mt-8 rounded-xl border border-white/10 bg-[#0f141e] p-5 text-slate-300">
					The launch in your link is no longer in the current schedule.
				</p>
			)}

			{now !== undefined && launches.length > 0 && (
				<ul className="mt-8 grid gap-4" role="list">
					{launches.map((launch) => {
						const vehicle = launch.vehicle?.name || "Vehicle TBD";
						const provider = launch.provider?.name;
						const pad = launch.pad?.location?.name;
						const weather = padWeather(launch);
						const tags = launchTags(launch);

						return (
							<li
								id={`launch-${launch.id}`}
								key={launch.id}
								className="grid scroll-mt-24 gap-4 rounded-xl border border-white/10 bg-[#0f141e] p-4
									aria-[current=location]:border-cyan-300/60 sm:grid-cols-[8.5rem_1fr] sm:gap-6 sm:p-5"
							>
								<Image
									className="h-40 w-full rounded-lg bg-slate-800 object-cover sm:h-32"
									src={getImageForType(getRocketType(vehicle))}
									alt=""
									width={272}
									height={256}
								/>
								<div className="min-w-0">
									<div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-cyan-300">
										<span>{launch.date_str || "Date TBD"}</span>
										<Schedule schedule={launchSchedule(launch, now)} />
										{hasPassed(launch, now) && (
											<span className="text-slate-400">Scheduled time passed</span>
										)}
									</div>
									<h2 className="mt-2 text-xl font-semibold break-words text-white">{launchTitle(launch)}</h2>
									<p className="mt-1 text-sm text-slate-400">{[vehicle, provider].filter(Boolean).join(" · ")}</p>
									{pad && (
										<p className="mt-2 flex items-start gap-2 text-sm text-slate-400">
											<MapPinIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
											{pad}
										</p>
									)}
									{weather && (
										<p className="mt-2 flex items-start gap-2 text-sm text-slate-400">
											<CloudIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
											<span className="min-w-0 break-words">
												<span className="sr-only">Weather at the pad: </span>
												<span className="text-slate-300">{weather.forecast}</span>
												{weather.updated && (
													<span className="block text-xs">
														Pad weather as of{" "}
														<time dateTime={weather.updated.iso}>{weather.updated.text} UTC</time>
													</span>
												)}
											</span>
										</p>
									)}
									{launch.launch_description && (
										<p className="mt-3 text-sm/6 break-words text-slate-300">{launch.launch_description}</p>
									)}
									{launch.mission_description && launch.mission_description !== launch.launch_description && (
										<p className="mt-2 text-sm/6 break-words text-slate-300">{launch.mission_description}</p>
									)}
									{tags.length > 0 && (
										<ul className="mt-3 flex flex-wrap gap-2" role="list" aria-label="Tags">
											{tags.map((tag) => (
												<li
													key={tag}
													className="max-w-full rounded-full bg-white/5 px-2.5 py-1 text-xs wrap-anywhere text-slate-300"
												>
													{tag}
												</li>
											))}
										</ul>
									)}
									<LaunchActions launch={launch} now={now} />
								</div>
							</li>
						);
					})}
				</ul>
			)}
			<LaunchCredit className="mt-6" />
		</section>
	);
}
