"use client";

import { closestApproach } from "@/components/approaches";
import LaunchCredit from "@/components/LaunchCredit";
import LaunchDataAge from "@/components/LaunchDataAge";
import LaunchFeedStatus from "@/components/LaunchFeedStatus";
import LaunchRow from "@/components/LaunchRow";
import LaunchStatus from "@/components/LaunchStatus";
import {
	actionableLiftoff, isStale, launchHref, launchNames, launchWhen, scheduledLaunches, upcoming,
} from "@/components/launches";
import { useClock } from "@/components/useClock";
import { useLaunches, useNeo } from "@/components/useSpaceFeed";
import VoyagerCard from "@/components/VoyagerCard";
import type { UpcomingLaunch } from "@/models/upcomingLaunchModel";
import { ArrowRightIcon, GlobeAltIcon, MapPinIcon, RocketLaunchIcon } from "@heroicons/react/24/outline";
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

function Mission({ launch, updatedAt, now }: { launch: UpcomingLaunch; updatedAt: string; now: number }) {
	const { title, vehicle } = launchNames(launch);
	const when = launchWhen(launch);
	const liftoff = actionableLiftoff(launch, updatedAt, now);
	const rocket = [vehicle, launch.provider].filter(Boolean).join(" · ");
	return (
		<>
			<p className="flex items-center gap-3 text-xs font-semibold tracking-[0.19em] text-cyan-300 uppercase">
				<span aria-hidden className="size-2 rounded-full bg-cyan-300 shadow-[0_0_12px_#53eaff]" />
				Next launch
			</p>
			<h1 className="mt-4 max-w-3xl text-[clamp(2.5rem,5.25vw,4.75rem)] leading-[1.08] font-semibold tracking-[-0.055em] text-balance wrap-anywhere">
				{title}
			</h1>
			<div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-slate-300 sm:text-base">
				{rocket && (
					<span className="flex items-center gap-2">
						<RocketLaunchIcon className="size-5 shrink-0" aria-hidden />
						{rocket}
					</span>
				)}
				{launch.location && (
					<span className="flex items-center gap-2">
						<MapPinIcon className="size-5 shrink-0" aria-hidden />
						{launch.location}
					</span>
				)}
			</div>
			<p className="mt-6 text-xl">
				{when.iso ? <time dateTime={when.iso}>{when.date} · {when.time}</time> : <>{when.date} · {when.time}</>}
			</p>
			<LaunchStatus launch={launch} className="mt-1 text-sm" />
			{liftoff !== undefined && <Countdown remaining={liftoff - now} />}
			<Link
				href={launchHref(launch.id)}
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

function Asteroids() {
	const { data, error, isLoading, retry } = useNeo();
	const objects = data?.data?.near_earth_objects ?? [];
	const count = data?.data?.element_count ?? objects.length;
	const closest = closestApproach(objects);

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
								<p className="mt-1 font-semibold">{closest.object.name || "Unnamed object"}</p>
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
	const feed = useLaunches(showLaunches);
	const { data, isLoading } = feed;
	const launches = data ? scheduledLaunches(data) : [];
	const ahead = now ? upcoming(launches, now) : [];
	const next = ahead[0];

	return (
		<>
			<section className="mission">
				<div className="shell flex min-h-[450px] flex-col items-start justify-center py-12 sm:min-h-[500px]">
					{data && next && now ? (
						<>
							<Mission launch={next} updatedAt={data.updated_at} now={now} />
							{isStale(data.updated_at, now) && <LaunchDataAge updatedAt={data.updated_at} now={now} className="mt-4" />}
						</>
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
						<LaunchFeedStatus feed={feed} launches={launches} empty={Boolean(data && now) && !ahead.length} now={now}
							className="mt-3" />
						<ul className="mt-2 divide-y divide-white/10">
							{ahead.slice(0, 3).map((launch) => <LaunchRow key={launch.id} launch={launch} />)}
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
