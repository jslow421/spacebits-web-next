"use client";

import FeedRetry from "@/components/FeedRetry";
import { useSpaceWeather } from "@/components/useSpaceFeed";
import { ArrowRightIcon, SunIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { Features } from "~/features";
import { availableProduct, isEarlierForecast } from "./feed";
import { describeKp, formatKp, getCurrentConditions, getLocalNight, getNightOutlook, kpKindLabels } from "./outlook";
import WeatherTime from "./WeatherTime";

const enabled = Features.isEnabled(Features.available.spaceWeather);

export default function WeatherCard({ now }: { now: number | undefined }) {
	const { data, isLoading, error, retry, retryAt } = useSpaceWeather(enabled);
	if (!enabled) return null;

	const aurora = availableProduct(data?.aurora, now);
	const geomagnetic = availableProduct(data?.geomagnetic, now);
	const loading = !error && (now === undefined || (isLoading && !data));
	const conditions = now !== undefined && geomagnetic ? getCurrentConditions(geomagnetic, now) : undefined;
	const outlook = now !== undefined && geomagnetic ? getNightOutlook(geomagnetic, getLocalNight(now)) : undefined;
	const observed = conditions?.observed;
	const peak = outlook?.peak;
	const earlier = now !== undefined && aurora && isEarlierForecast(aurora, now);
	const needsRetry = error || (!loading && !isLoading && (!aurora || !geomagnetic));

	return (
		<section
			aria-labelledby="weather-card-heading"
			className="relative isolate flex h-full flex-col gap-4 rounded-2xl border border-white/10 bg-[#0f141e] p-5 transition-colors hover:border-emerald-300/40 sm:p-7"
		>
			<div className="flex items-center gap-4">
				<div className="grid size-12 shrink-0 place-items-center rounded-xl border border-emerald-300/20 bg-emerald-300/10 text-emerald-200 sm:size-14">
					<SunIcon aria-hidden="true" className="size-6 sm:size-7" />
				</div>
				<h2 id="weather-card-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">Space Weather &amp; Aurora</h2>
			</div>
			{loading ? (
				<p role="status" className="text-sm text-slate-400">Loading space weather…</p>
			) : (
				<dl aria-live="polite" className="space-y-3 border-t border-white/10 pt-3 text-sm">
					<div>
						<dt className="font-medium text-slate-200">Latest observation</dt>
						<dd className="mt-0.5 text-slate-300">
							{observed ? (
								<>
									{describeKp(observed)} · Kp {formatKp(observed.kp)}{observed.noaaScale && ` · ${observed.noaaScale}`}
									{conditions?.delayed && <span className="ml-2 text-amber-200">Delayed</span>}
									<span className="block text-xs/5 text-slate-400"><WeatherTime timestamp={observed.startsAtUtc} /> period start</span>
								</>
							) : "Geomagnetic observation unavailable."}
						</dd>
					</div>
					<div>
						<dt className="font-medium text-slate-200">Tonight’s outlook</dt>
						<dd className="mt-0.5 text-slate-300">
							{peak ? (
								<>
									Peak Kp {formatKp(peak.kp)} · {kpKindLabels[peak.kind]}{peak.noaaScale && ` · ${peak.noaaScale}`}
									{outlook?.coverage === "partial" && " · Partial coverage"}
								</>
							) : "Forecast unavailable."}
						</dd>
					</div>
					<div>
						<dt className="font-medium text-slate-200">Aurora near now</dt>
						<dd className="mt-0.5 text-slate-300">
							{aurora ? (
								<>{earlier ? "Earlier forecast" : "Forecast"} · <WeatherTime timestamp={aurora.forecastTimeUtc} /></>
							) : "Aurora forecast unavailable."}
						</dd>
					</div>
				</dl>
			)}
			<div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-1">
				<Link href="/space-weather" prefetch={false} className="flex w-fit items-center gap-2 text-sm font-semibold text-emerald-200
					after:absolute after:inset-0 after:rounded-2xl hover:underline focus-visible:outline-none
					focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-emerald-300"
				>
					View aurora maps &amp; outlook <ArrowRightIcon aria-hidden="true" className="size-4" />
				</Link>
				{needsRetry && <FeedRetry retry={retry} retryAt={retryAt} now={now} />}
			</div>
		</section>
	);
}
