"use client";

import LaunchActions from "@/components/LaunchActions";
import LaunchCredit from "@/components/LaunchCredit";
import LaunchFeedStatus from "@/components/LaunchFeedStatus";
import LaunchStatus from "@/components/LaunchStatus";
import LegacyLaunchLink from "@/components/LegacyLaunchLink";
import {
	hasPassed, launchNames, launchSite, launchSummary, launchWhen, launchWindow, legacyLaunchId, linkedLaunchId,
	scheduledLaunches,
} from "@/components/launches";
import { useClock } from "@/components/useClock";
import { useLaunches } from "@/components/useSpaceFeed";
import { getImageForType, getRocketType } from "@/models/rockets";
import type { UpcomingLaunch } from "@/models/upcomingLaunchModel";
import { MapPinIcon } from "@heroicons/react/24/outline";
import Image from "next/image";
import { useEffect, useSyncExternalStore } from "react";

function subscribeToHash(onChange: () => void) {
	window.addEventListener("hashchange", onChange);
	return () => window.removeEventListener("hashchange", onChange);
}

function LaunchCard({ launch, updatedAt, now, linked }: {
	launch: UpcomingLaunch;
	updatedAt: string;
	now: number;
	linked: boolean;
}) {
	const { title } = launchNames(launch);
	const when = launchWhen(launch);
	const launchWindowText = launchWindow(launch);
	const summary = launchSummary(launch);
	const site = launchSite(launch);
	const headingId = `launch-title-${launch.id}`;

	return (
		<li
			id={`launch-${launch.id}`}
			tabIndex={-1}
			aria-labelledby={headingId}
			aria-current={linked ? "location" : undefined}
			className="grid scroll-mt-24 gap-4 rounded-xl border border-white/10 bg-[#0f141e] p-4
				aria-[current=location]:border-cyan-300/60 sm:grid-cols-[8.5rem_1fr] sm:gap-6 sm:p-5"
		>
			<Image
				className="h-40 w-full rounded-lg bg-slate-800 object-cover sm:h-32"
				src={getImageForType(getRocketType(launch.vehicle))}
				alt=""
				width={272}
				height={256}
			/>
			<div className="min-w-0">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-cyan-300">
					{when.iso ? (
						<time dateTime={when.iso}>{when.date} · {when.time}</time>
					) : (
						<span>{when.date} · {when.time}</span>
					)}
					{launchWindowText && <span>{launchWindowText}</span>}
					{hasPassed(launch, now) && <span className="text-slate-400">Scheduled time passed</span>}
				</div>
				<h2 id={headingId} className="mt-2 text-xl font-semibold wrap-anywhere text-white">{title}</h2>
				{summary && <p className="mt-1 text-sm wrap-anywhere text-slate-400">{summary}</p>}
				<LaunchStatus launch={launch} className="mt-1 text-sm" />
				{site && (
					<p className="mt-2 flex items-start gap-2 text-sm text-slate-400">
						<MapPinIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
						<span className="min-w-0 wrap-anywhere">{site}</span>
					</p>
				)}
				{launch.probability !== undefined && (
					<p className="mt-2 text-sm text-slate-300">Launch probability: {launch.probability}%</p>
				)}
				{launch.weatherConcerns && (
					<p className="mt-2 text-sm wrap-anywhere text-slate-300">Weather concerns: {launch.weatherConcerns}</p>
				)}
				{launch.description && (
					<p className="mt-3 text-sm/6 wrap-anywhere whitespace-pre-line text-slate-300">{launch.description}</p>
				)}
				<LaunchActions launch={launch} updatedAt={updatedAt} now={now} />
			</div>
		</li>
	);
}

export default function UpcomingLaunchesView() {
	const feed = useLaunches();
	const now = useClock();
	// Every card depends on the clock, so they wait for its first reading.
	const data = now === undefined ? undefined : feed.data;
	const launches = data ? scheduledLaunches(data) : [];
	// Next.js can drop the hash with pushState, which fires no hashchange. The clock's next render reads it again.
	const hash = useSyncExternalStore(subscribeToHash, () => window.location.hash, () => "");
	const linkedId = linkedLaunchId(hash);
	const legacyId = legacyLaunchId(hash);
	const linkedShown = linkedId !== undefined && launches.some((launch) => launch.id === linkedId);

	useEffect(() => {
		document.title = "Upcoming Launches - SpaceBits";
	}, []);

	// Runs when the linked card appears and when the hash changes, not on each tick or refresh.
	useEffect(() => {
		if (!linkedShown) return;
		const linked = document.getElementById(`launch-${linkedId}`);
		linked?.focus({ preventScroll: true });
		linked?.scrollIntoView({ block: "start" });
	}, [linkedId, linkedShown]);

	return (
		<section className="shell py-12 sm:py-16" aria-labelledby="launch-schedule">
			<h1 id="launch-schedule" className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
				Upcoming launches
			</h1>
			<p className="mt-3 max-w-prose text-base/7 text-slate-400">
				Track missions from launch sites around the world. All times are in UTC and schedules may change.
			</p>
			<LaunchFeedStatus feed={feed} launches={launches} empty={data !== undefined && launches.length === 0} now={now}
				className="mt-4" />

			{legacyId && <LegacyLaunchLink id={legacyId} now={now} />}

			<div role="status">
				{data && linkedId && !linkedShown && (
					<p className="mt-8 rounded-xl border border-white/10 bg-[#0f141e] p-5 text-slate-300">
						The launch in your link isn’t in this schedule. These are the launches listed now.
					</p>
				)}
			</div>

			{data && launches.length > 0 && (
				<ul id="launch-list" tabIndex={-1} className="mt-8 grid scroll-mt-24 gap-4" role="list">
					{launches.map((launch) => (
						<LaunchCard key={launch.id} launch={launch} updatedAt={data.updated_at} now={now!}
							linked={launch.id === linkedId} />
					))}
				</ul>
			)}
			<LaunchCredit className="mt-6" />
		</section>
	);
}
