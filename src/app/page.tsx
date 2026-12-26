"use client";

import { missDistance } from "@/components/approaches";
import LaunchCredit from "@/components/LaunchCredit";
import { launchTime, launchTimestamp, launchTitle, upcoming, windowOpening } from "@/components/launches";
import { useClock } from "@/components/useClock";
import { useLaunches, useNeo } from "@/components/useSpaceFeed";
import VoyagerCard from "@/components/VoyagerCard";
import { getImageForType, getRocketType } from "@/models/rockets";
import type { Result } from "@/models/upcomingLaunchModel";
import { ArrowRightIcon, ChevronRightIcon, GlobeAltIcon, MapPinIcon, RocketLaunchIcon } from "@heroicons/react/24/outline";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { Features } from "~/features";

const IssCard = dynamic(() => import("./iss/IssCard"));
const WeatherCard = dynamic(() => import("./space-weather/WeatherCard"));
const RecentLaunches = dynamic(() => import("@/components/RecentLaunches"));
const showIss = Features.isEnabled(Features.available.iss);
const showWeather = Features.isEnabled(Features.available.spaceWeather);
const showLaunches = Features.isEnabled(Features.available.upcomingLaunches);
const showLaunchResults = Features.isEnabled(Features.available.launchResults);
const showObjects = Features.isEnabled(Features.available.neo);
const showDeepSpace = Features.isEnabled(Features.available.deepSpace);

function Countdown({ remaining }: { remaining: number }) {
	const seconds = Math.ceil(remaining / 1000);
	const values = [
		Math.floor(seconds / 86400),
		Math.floor(seconds / 3600) % 24,
		Math.floor(seconds / 60) % 60,
		seconds % 60,
	];

	return (
		<div role="timer" aria-label="Time until launch" className="mt-8 flex gap-2 min-[360px]:gap-3 sm:gap-5">
			{["Days", "Hours", "Minutes", "Seconds"].map((unit, i) => (
				<div key={unit} className="flex gap-2 min-[360px]:gap-3 sm:gap-5">
					{i > 0 && <span aria-hidden className="text-3xl font-light text-slate-500 sm:text-4xl">:</span>}
					<div className="text-center">
						<div className="text-4xl font-medium tracking-tight tabular-nums sm:text-[44px] sm:leading-none">
							{String(values[i]).padStart(2, "0")}
						</div>
						<div className="mt-2 text-[10px] font-medium tracking-[0.14em] text-slate-300 uppercase sm:text-[11px]">
							{unit}
						</div>
					</div>
				</div>
			))}
		</div>
	);
}

function Mission({ launch, now }: { launch: Result; now: number }) {
	const site = launch.pad?.location;
	const timestamp = launchTimestamp(launch);
	const opening = windowOpening(launch, now);
	return (
		<>
			<p className="flex items-center gap-3 text-xs font-semibold tracking-[0.19em] text-cyan-300 uppercase">
				<span className="size-2 rounded-full bg-cyan-300 shadow-[0_0_12px_#53eaff]" />
				{Number.isFinite(timestamp) ? "Next timed launch" : "Next launch"}
			</p>
			<h1 className="mt-4 max-w-3xl text-[clamp(2.5rem,5.25vw,4.75rem)] leading-[1.08] font-semibold tracking-[-0.055em] text-balance wrap-anywhere">
				{launchTitle(launch)}
			</h1>
			<div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-slate-300 sm:text-base">
				<span className="flex items-center gap-2">
					<RocketLaunchIcon className="size-5 shrink-0" aria-hidden />
					{[launch.vehicle?.name, launch.provider?.name].filter(Boolean).join(" · ")}
				</span>
				{site?.country && (
					<span className="flex items-center gap-2">
						<MapPinIcon className="size-5 shrink-0" aria-hidden />
						{site.country}
					</span>
				)}
			</div>
			{Number.isFinite(timestamp) ? (
				<Countdown remaining={timestamp - now} />
			) : (
				<p className="mt-8 text-xl">
					{launch.date_str || "Date TBD"} ·{" "}
					{opening ? (
						<>
							{opening.label} <time dateTime={opening.time.iso} className="whitespace-nowrap">{opening.time.text} UTC</time>
						</>
					) : (
						"Time TBD"
					)}
				</p>
			)}
			<Link
				href={`/upcominglaunches#launch-${launch.id}`}
				className="mt-9 inline-flex items-center gap-4 rounded-full bg-cyan-300 px-6 py-3.5 text-sm font-semibold
					text-slate-950 transition-colors hover:bg-cyan-100"
			>
				Launch details <ArrowRightIcon aria-hidden className="size-[18px]" strokeWidth={2} />
			</Link>
		</>
	);
}

function PanelHeading({ href, title, icon }: { href: string; title: string; icon: React.ReactNode }) {
	return (
		<div className="flex flex-wrap items-center justify-between gap-2">
			<h2 className="flex items-center gap-2.5 text-base font-semibold tracking-tight min-[375px]:text-lg sm:text-[22px]">
				<span className="hidden min-[375px]:block">{icon}</span>
				{title}
			</h2>
			<Link href={href} className="flex items-center gap-1.5 py-2 text-xs font-medium text-cyan-300 hover:underline sm:text-sm">
				View all <span className="sr-only">{title}</span><ArrowRightIcon className="size-4" aria-hidden />
			</Link>
		</div>
	);
}

function FeedError({ retry }: { retry: () => void }) {
	return (
		<p className="py-8 text-slate-300" role="status">
			Feed unavailable. <button onClick={retry} className="font-semibold text-cyan-300 hover:underline">Try again</button>
		</p>
	);
}

function LaunchRow({ launch, now }: { launch: Result; now: number }) {
	const vehicle = launch.vehicle?.name;
	const opening = windowOpening(launch, now);
	return (
		<li>
			<Link href={`/upcominglaunches#launch-${launch.id}`} className="group flex items-center gap-3 py-4 sm:gap-4">
				<Image
					src={getImageForType(getRocketType(vehicle))}
					alt=""
					width={56}
					height={56}
					className="size-11 shrink-0 rounded-lg object-cover sm:size-14"
				/>
				<div className="min-w-0">
					<h3 className="truncate text-sm font-semibold group-hover:text-cyan-300 sm:text-base">{launchTitle(launch)}</h3>
					<p className="mt-1 truncate text-xs text-slate-400 sm:text-sm">
						{[launch.provider?.name, vehicle].filter(Boolean).join(" · ")}
					</p>
				</div>
				<div className="ml-auto shrink-0 text-right">
					<p className="text-sm font-medium">{launch.date_str || "Date TBD"}</p>
					<p className="mt-1 text-xs text-slate-400 sm:text-sm">
						{opening ? (
							<>
								{/* Two lines, to leave room for the mission name. */}
								<span className="block">{opening.label}</span>{" "}
								<time dateTime={opening.time.iso}>{opening.time.text} UTC</time>
							</>
						) : (
							launchTime(launch)
						)}
					</p>
				</div>
				<ChevronRightIcon className="hidden size-4 shrink-0 text-slate-500 group-hover:text-cyan-300 sm:block" aria-hidden />
			</Link>
		</li>
	);
}

function Asteroids() {
	const { data, error, isLoading, retry } = useNeo();
	const objects = data?.data?.near_earth_objects ?? [];
	const count = data?.data?.element_count ?? objects.length;
	const closest = objects
		.map((object) => ({ name: object.name, distance: missDistance(object) }))
		.filter(({ distance }) => Number.isFinite(distance))
		.sort((a, b) => a.distance - b.distance)[0];

	return (
		<section className="overflow-hidden rounded-2xl border border-white/10 bg-[#0f141e] p-5 sm:p-7">
			<PanelHeading href="/neo" title="Near-Earth objects" icon={<GlobeAltIcon aria-hidden className="size-6 text-cyan-300" />} />
			{isLoading && <p role="status" className="py-8 text-slate-400">Loading objects…</p>}
			{error && <FeedError retry={retry} />}
			{data && (
				<>
					<div className="relative isolate flex min-h-44 flex-col justify-center bg-[#0f141e]">
						<Image src="/asteroid.webp" alt="" width={200} height={200}
							className="absolute right-0 -z-10 w-[39%] max-w-36 mix-blend-screen" />
						<p className="text-6xl font-medium tracking-tight">{count}</p>
						<p className="mt-2 max-w-[58%] text-sm text-slate-300 sm:text-base">
							{count === 1 ? "Object" : "Objects"} in the daily feed
						</p>
					</div>
					{closest && (
						<div className="flex flex-wrap items-end justify-between gap-2 border-t border-white/10 pt-5">
							<div>
								<p className="text-sm text-slate-400">Closest approach</p>
								<p className="mt-1 font-semibold">{closest.name || "Unnamed object"}</p>
							</div>
							<p className="font-medium tabular-nums">
								{Math.round(closest.distance).toLocaleString("en-US")} <span className="text-slate-400">mi</span>
							</p>
						</div>
					)}
				</>
			)}
		</section>
	);
}

export default function Home() {
	const now = useClock();
	const { data, isLoading, error, retry } = useLaunches(showLaunches);
	const launches = now ? upcoming(data?.launches.result ?? [], now) : [];
	const next = launches
		.filter((launch) => Number.isFinite(launchTimestamp(launch)))
		.sort((a, b) => launchTimestamp(a) - launchTimestamp(b))[0] ?? launches[0];

	return (
		<>
			<section className="mission">
				<div className="shell flex min-h-[450px] flex-col items-start justify-center py-12 sm:min-h-[500px]">
					{next && now ? (
						<Mission launch={next} now={now} />
					) : (
						<>
							<h1 className="text-6xl font-semibold tracking-tight">SpaceBits</h1>
							<p className="mt-4 text-lg text-slate-300">
								{isLoading ? "Loading launch schedule…" : "Space at a glance"}
							</p>
						</>
					)}
				</div>
			</section>
			<div className={`shell grid gap-6 pt-3 pb-14 ${showLaunches && showObjects ? "lg:grid-cols-[1.25fr_1fr]" : ""}`}>
				{showLaunches && (
					<section className="min-w-0 rounded-2xl border border-white/10 bg-[#0f141e] p-5 pb-1 sm:p-7 sm:pb-2">
						<PanelHeading href="/upcominglaunches" title="Upcoming launches" icon={<RocketLaunchIcon aria-hidden className="size-6 text-cyan-300" />} />
						{isLoading && <p role="status" className="py-8 text-slate-400">Loading launches…</p>}
						{error && <FeedError retry={retry} />}
						{data && !launches.length && <p className="py-8 text-slate-400">No upcoming launches listed.</p>}
						<ul className="mt-2 divide-y divide-white/10">
							{now && launches.slice(0, 3).map((launch) => <LaunchRow key={launch.id} launch={launch} now={now} />)}
						</ul>
						<LaunchCredit className="border-t border-white/10 py-4" />
					</section>
				)}
				{showObjects && <Asteroids />}
				{showLaunchResults && <RecentLaunches now={now} />}
				{(showIss || showWeather) && (
					<div className={`col-span-full grid gap-6 ${showIss && showWeather ? "lg:grid-cols-2" : ""}`}>
						{showIss && <IssCard now={now} />}
						{showWeather && <WeatherCard now={now} />}
					</div>
				)}
				{showDeepSpace && <VoyagerCard now={now} />}
			</div>
		</>
	);
}
