"use client";

import { formatAu, formatKm, formatLightTime, formatUtc, readings } from "@/components/deepSpace";
import type { Estimate, Reading, SpacecraftId } from "@/components/deepSpace";
import { useClock } from "@/components/useClock";
import { useDeepSpace } from "@/components/useSpaceFeed";
import { ArrowPathIcon, ArrowUpRightIcon } from "@heroicons/react/24/outline";
import { Features } from "~/features";
import { missions } from "./missions";
import PingVoyager from "./ping-voyager";
import Voyager from "./voyager";
import styles from "./explorer.module.css";

const enabled = Features.isEnabled(Features.available.deepSpace);
const horizonsUrl = "https://ssd.jpl.nasa.gov/horizons/";
const missionIds = Object.keys(missions) as SpacecraftId[];
const speedFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

function EstimateTime({ timestamp }: { timestamp: string }) {
	return <time dateTime={timestamp} className="tabular-nums">{formatUtc(timestamp)}</time>;
}

function DistanceScale({ current }: { current: (Reading & { estimate: Estimate })[] }) {
	const maxDistance = Math.max(...current.map(({ estimate }) => estimate.distanceAu));
	const step = Math.ceil(maxDistance / 50) * 10;
	const ticks = Array.from({ length: 6 }, (_, index) => step * index);
	const scaleEnd = step * 5;

	return (
		<div className="mt-6">
			<div className="flex justify-between gap-2 text-xs font-medium text-slate-300" aria-hidden="true">
				<span className="flex items-center gap-1.5">
					<span className="size-2 rounded-full bg-cyan-200 shadow-[0_0_10px_#68e4ffaa]" />
					Earth
				</span>
				<span>Distance from Earth (AU)</span>
			</div>
			<div className="relative mt-3 rounded-sm border-l border-cyan-200/45">
				<div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${styles.gridlines}`} />
				<ul className="relative space-y-3 pb-3 pt-2">
					{current.map(({ id, estimate }) => (
						<li key={id}>
							<p className="flex flex-wrap justify-between gap-x-3 pl-3 text-sm text-white">
								<span className="font-semibold">{missions[id].name}</span>
								<span className="font-medium tabular-nums text-cyan-200">{formatAu(estimate.distanceAu)}</span>
							</p>
							<div
								aria-hidden="true"
								className={`relative mt-2 h-1.5 rounded-r-full ${styles.bar}`}
								style={{ width: `${(estimate.distanceAu / scaleEnd) * 100}%` }}
							/>
						</li>
					))}
				</ul>
			</div>
			<div aria-hidden="true" className="relative h-7 border-t border-white/15 text-[11px] tabular-nums text-slate-400">
				{ticks.map((tick, index) => (
					<span
						key={tick}
						className="absolute top-2"
						style={{ left: `${index * 20}%`, transform: `translateX(${index === 0 ? 0 : index === 5 ? -100 : -50}%)` }}
					>
						{tick}
					</span>
				))}
			</div>
		</div>
	);
}

function Measurements({ estimate }: { estimate: Estimate }) {
	return (
		<dl className="grid grid-cols-2 gap-x-2 gap-y-1 text-sm">
			<div className="col-span-2 mb-3">
				<dt className="text-xs text-slate-400">Distance from Earth</dt>
				<dd className="mt-1 flex flex-wrap items-baseline gap-x-2 font-medium tabular-nums text-white">
					{formatAu(estimate.distanceAu)}
					<span className="text-xs font-normal text-slate-300">{formatKm(estimate.distanceAu)}</span>
				</dd>
			</div>
			<div className="row-span-2 grid grid-rows-subgrid">
				<dt className="text-xs text-slate-400">One-way light time to Earth</dt>
				<dd className="font-medium tabular-nums text-white">{formatLightTime(estimate.oneWayLightTimeSeconds)}</dd>
			</div>
			<div className="row-span-2 grid grid-rows-subgrid">
				<dt className="text-xs text-slate-400">Speed relative to the Sun</dt>
				<dd className="font-medium tabular-nums text-white">{speedFormat.format(estimate.sunRelativeSpeedKmS)} km/s</dd>
			</div>
		</dl>
	);
}

function MissionEstimate({ reading }: { reading?: Reading }) {
	const { estimate, status, asOfUtc } = reading ?? {};
	if (!reading) return null;

	return (
		<div className="border-b border-white/10 pb-5">
			{estimate && status !== "expired" && status !== "missing" ? (
				<>
					<p className={`mb-4 text-xs font-medium ${status === "current" ? "text-slate-400" : "text-amber-200"}`}>
						{status === "current" ? "Estimate" : status === "earlier" ? "Earlier estimate" : "Stale estimate"}
						{" · "}<EstimateTime timestamp={estimate.asOfUtc} />
					</p>
					<Measurements estimate={estimate} />
				</>
			) : (
				<p className="text-sm text-slate-400">
					{status === "expired"
						? <>Estimate expired{asOfUtc && <> · <EstimateTime timestamp={asOfUtc} /></>}.</>
						: "No estimate available."}
				</p>
			)}
		</div>
	);
}

export default function Explorer() {
	const now = useClock();
	const { data, error, isLoading, retry } = useDeepSpace(enabled);
	const estimates = enabled && data && now !== undefined ? readings(data, now) : [];
	const current = estimates.filter(
		(reading): reading is Reading & { estimate: Estimate } => reading.status === "current" && reading.estimate !== undefined,
	);
	const voyager = estimates.find(({ id }) => id === "voyager-1");
	const voyagerEstimate = voyager?.estimate;
	const comparisonEpoch = current[0]?.estimate.asOfUtc;
	const loading = enabled && !error && (isLoading || now === undefined);
	const hasOlderEstimates = estimates.some(({ status }) => status === "earlier" || status === "stale");
	const incomplete = !loading && current.length < missionIds.length;

	return (
		<>
			<section className={`relative isolate overflow-hidden ${styles.hero}`} aria-labelledby="deep-space-heading">
				<div className="shell relative pt-9 sm:pt-14 lg:py-16">
					<div className="relative z-10 max-w-2xl lg:max-w-[57%]">
						<p className="flex items-center gap-2.5 text-xs font-semibold tracking-[0.18em] text-cyan-300 uppercase">
							<span className="size-1.5 rounded-full bg-cyan-300 shadow-[0_0_10px_#53eaff]" />
							Deep Space Explorer
						</p>
						<h1 id="deep-space-heading" className="mt-4 text-[clamp(2.125rem,5.2vw,4rem)] leading-[1.07] font-semibold tracking-[-0.05em] text-balance">
							How long would a signal from <span className="whitespace-nowrap">Voyager 1</span> take to reach Earth?
						</h1>
						<div aria-live="polite" className="mt-5 sm:mt-7">
							{voyagerEstimate && voyager.status === "current" ? (
								<>
									<p className="text-[clamp(1.625rem,4vw,3.25rem)] leading-tight font-semibold tracking-[-0.045em] tabular-nums text-cyan-200">
										{formatLightTime(voyagerEstimate.oneWayLightTimeSeconds)}
									</p>
									<p className="mt-1.5 text-sm text-slate-300">
										One way · <EstimateTime timestamp={voyagerEstimate.asOfUtc} />
									</p>
								</>
							) : voyagerEstimate && (voyager.status === "earlier" || voyager.status === "stale") ? (
								<>
									<p className="text-lg font-semibold text-slate-100">
										{formatLightTime(voyagerEstimate.oneWayLightTimeSeconds)} one way
									</p>
									<p className="mt-1.5 text-sm text-amber-200">
										{voyager.status === "earlier" ? "Earlier estimate" : "Stale estimate"}
										{" · "}<EstimateTime timestamp={voyagerEstimate.asOfUtc} />
									</p>
								</>
							) : (
								<p className="text-sm font-medium text-slate-300">
									{!enabled ? "Spacecraft estimates are currently disabled." : loading ? "Loading trajectory estimates…" : "A current Voyager 1 estimate is unavailable."}
								</p>
							)}
						</div>
						{enabled && (
							<a href="#ping-voyager" className="mt-5 inline-flex min-h-10 items-center rounded-full border border-cyan-300/30 px-4 py-2 text-sm font-semibold text-cyan-200 hover:bg-cyan-300/10">
								Try Ping Voyager
							</a>
						)}
					</div>
					<div className={styles.illustration}>
						<Voyager />
					</div>
				</div>
			</section>
			<div className="shell space-y-9 pb-12 sm:space-y-11 sm:pb-16">
				{enabled && (
					<section className="rounded-2xl border border-white/10 bg-[#0f141e] p-5 sm:p-7" aria-labelledby="distance-heading">
						<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
							<h2 id="distance-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">How far from Earth?</h2>
							{comparisonEpoch && (
								<p className="text-xs text-slate-300">Estimate time · <EstimateTime timestamp={comparisonEpoch} /></p>
							)}
						</div>
						{current.length > 0 && <DistanceScale current={current} />}
						{(error || incomplete) && (
							<div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
								<p role="status" className="text-sm text-slate-300">
									{error
										? "The spacecraft feed is unavailable right now."
										: current.length === 0
											? "No current estimates are available for comparison."
											: "Current estimates are available for some spacecraft."}
									{hasOlderEstimates && " Earlier and stale estimates appear in the mission details below."}
								</p>
								<button type="button" onClick={retry} className="inline-flex items-center gap-2 rounded-full border border-cyan-300/30 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-300/10">
									<ArrowPathIcon aria-hidden="true" className="size-4" />
									Try again
								</button>
							</div>
						)}
						<p className="mt-3 text-sm/6 text-slate-300">
							1 astronomical unit (AU) is about the average distance between Earth and the Sun. The scale shows distance only. It gives no direction.
						</p>
						<p className="mt-2 text-sm/6 text-slate-400">
							<a href={horizonsUrl} className="font-medium text-cyan-300 hover:underline">NASA/JPL Horizons</a>
							{" "}uses modeled trajectories to estimate how long a radio signal would take to reach Earth. These estimates don’t indicate whether a spacecraft is transmitting.
						</p>
					</section>
				)}
				{enabled && <PingVoyager now={now} data={data} estimates={estimates} loading={loading} retry={retry} />}
				<section aria-labelledby="missions-heading">
					<h2 id="missions-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">Spacecraft missions</h2>
					<div className="mt-4 grid gap-4 lg:grid-cols-3">
						{missionIds.map((id) => {
							const { name, nasaUrl, milestones } = missions[id];
							return (
								<article key={id} className="flex flex-col rounded-2xl border border-white/10 bg-[#0f141e] p-5 sm:p-6" aria-labelledby={id}>
									<h3 id={id} className="mb-3 text-xl font-semibold tracking-tight">{name}</h3>
									<MissionEstimate reading={estimates.find((reading) => reading.id === id)} />
									<ol className="my-4 ml-1 space-y-3 border-l border-white/15 text-sm">
										{milestones.map(({ date, label, url }) => (
											<li key={date} className="relative pl-3.5 before:absolute before:top-1 before:-left-[3px] before:size-[5px] before:rounded-full before:bg-cyan-300">
												<time dateTime={date} className="block text-xs tabular-nums text-slate-400">{dateFormat.format(new Date(date))}</time>
												<p className="mt-0.5 text-slate-200">
													{url ? <a href={url} className="underline decoration-slate-600 underline-offset-4 hover:text-cyan-300">{label}</a> : label}
												</p>
											</li>
										))}
									</ol>
									<a href={nasaUrl} className="mt-auto inline-flex items-center gap-1.5 self-start text-sm font-medium text-cyan-300 hover:underline">
										{name} at NASA <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
									</a>
								</article>
							);
						})}
					</div>
				</section>
			</div>
		</>
	);
}
