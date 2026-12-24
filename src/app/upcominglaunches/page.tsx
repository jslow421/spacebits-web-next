"use client";

import { launchTime, launchTitle, upcoming } from "@/components/launches";
import { useLaunches } from "@/components/useSpaceFeed";
import { getImageForType, getRocketType } from "@/models/rockets";
import { MapPinIcon } from "@heroicons/react/24/outline";
import Image from "next/image";
import { useEffect, useState } from "react";

export default function UpcomingLaunchesView() {
	const { data, isLoading, error, retry } = useLaunches();
	const [scheduleOpenedAt] = useState(() => Date.now());
	const launches = data?.launches.result ?? [];
	const upcomingIds = new Set(upcoming(launches, scheduleOpenedAt).map((launch) => launch.id));

	useEffect(() => {
		document.title = "Upcoming Launches - SpaceBits";
	}, []);

	useEffect(() => {
		if (!data) return;

		let currentLaunch: HTMLElement | null = null;

		function scrollToLaunch() {
			currentLaunch?.removeAttribute("aria-current");
			const { hash } = window.location;
			currentLaunch = /^#launch-\d+$/.test(hash) ? document.getElementById(hash.slice(1)) : null;
			currentLaunch?.setAttribute("aria-current", "location");
			currentLaunch?.scrollIntoView({ block: "start" });
		}

		scrollToLaunch();
		window.addEventListener("hashchange", scrollToLaunch);
		return () => {
			window.removeEventListener("hashchange", scrollToLaunch);
			currentLaunch?.removeAttribute("aria-current");
		};
	}, [data]);

	return (
		<section className="shell py-12 sm:py-16" aria-labelledby="launch-schedule">
			<h1 id="launch-schedule" className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
				Upcoming launches
			</h1>
			<p className="mt-3 max-w-prose text-base/7 text-slate-400">
				Track missions from launch sites around the world. All times are in UTC and schedules may change.
			</p>

			{isLoading && <p role="status" className="mt-8 text-slate-400">Loading launch schedule…</p>}
			{error && (
				<div className="mt-8 rounded-xl border border-white/10 bg-[#0f141e] p-5">
					<p role="status" className="text-slate-300">The launch schedule is unavailable right now.</p>
					<button type="button" onClick={retry} className="mt-3 font-semibold text-cyan-300 hover:underline">
						Try again
					</button>
				</div>
			)}
			{data && launches.length === 0 && (
				<p role="status" className="mt-8 text-slate-400">No launches are listed in the schedule.</p>
			)}

			{launches.length > 0 && (
				<ul className="mt-8 grid gap-4" role="list">
					{launches.map((launch) => {
						const vehicle = launch.vehicle?.name || "Vehicle TBD";
						const provider = launch.provider?.name;
						const pad = launch.pad?.location?.name;
						const time = launchTime(launch);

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
										{time === "Time TBD" ? <span>{time}</span> : <time dateTime={launch.t0}>{time}</time>}
										{!upcomingIds.has(launch.id) && (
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
									{launch.launch_description && (
										<p className="mt-3 text-sm/6 break-words text-slate-300">{launch.launch_description}</p>
									)}
									{launch.mission_description && launch.mission_description !== launch.launch_description && (
										<p className="mt-2 text-sm/6 break-words text-slate-300">{launch.mission_description}</p>
									)}
								</div>
							</li>
						);
					})}
				</ul>
			)}
		</section>
	);
}
