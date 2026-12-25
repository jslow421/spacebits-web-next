"use client";

import FeedRetry from "@/components/FeedRetry";
import { useClock } from "@/components/useClock";
import { useSpaceWeather } from "@/components/useSpaceFeed";
import { Features } from "~/features";
import AuroraMaps from "./AuroraMaps";
import { availableProduct, hourMs, isEarlierForecast, type Aurora, type Geomagnetic, type KpPeriod } from "./feed";
import { describeKp, formatKp, getCurrentConditions, getLocalNight, getNightOutlook, kpKindLabels } from "./outlook";
import WeatherTime, { WeatherWindow } from "./WeatherTime";
import styles from "./weather.module.css";

const enabled = Features.isEnabled(Features.available.spaceWeather);

const auroraSource = "https://www.swpc.noaa.gov/products/aurora-30-minute-forecast";
const kpSource = "https://www.swpc.noaa.gov/products/noaa-planetary-k-index";
const outlookSource = "https://www.swpc.noaa.gov/products/3-day-geomagnetic-forecast";
const sourceClass = "font-medium text-emerald-200 underline decoration-emerald-300/40 underline-offset-4 hover:decoration-emerald-200";

function KpValue({ period }: { period: KpPeriod }) {
	return (
		<>
			<span className="font-semibold text-slate-100 tabular-nums">Kp {formatKp(period.kp)}</span>
			{period.noaaScale && <span className="ml-2 rounded border border-amber-200/30 px-1.5 py-0.5 text-xs font-semibold text-amber-200">{period.noaaScale}</span>}
		</>
	);
}

function KpReading({ period, periodHours, delayed }: { period: KpPeriod; periodHours: number; delayed?: boolean }) {
	const start = Date.parse(period.startsAtUtc);
	return (
		<div className="min-w-0 rounded-xl border border-white/10 bg-[#0a1321] p-4">
			<p className="text-sm font-medium text-slate-300">
				{period.kind === "observed" ? "Latest observation · Observed" : "Active period · Estimated"}
				{delayed && <span className="ml-2 text-amber-200">Delayed</span>}
			</p>
			<p className="my-2 text-2xl font-semibold tracking-tight"><KpValue period={period} /></p>
			<p className="font-medium text-slate-200">{describeKp(period)}</p>
			<p className="mt-2 text-sm/6 text-slate-400"><WeatherWindow start={start} end={start + periodHours * hourMs} /></p>
		</div>
	);
}

function CurrentConditions({ geomagnetic, now, loading }: { geomagnetic?: Geomagnetic; now?: number; loading: boolean }) {
	const conditions = geomagnetic && now !== undefined ? getCurrentConditions(geomagnetic, now) : undefined;
	const readings = [conditions?.observed, conditions?.activeEstimate];
	const hasReadings = readings.some(Boolean);

	return (
		<section aria-labelledby="current-heading" className={styles.panel}>
			<h2 id="current-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">Current geomagnetic conditions</h2>
			{geomagnetic && hasReadings ? (
				<div className="mt-4 grid gap-3 md:grid-cols-2">
					{readings.map((period) => period && (
						<KpReading key={period.startsAtUtc} period={period} periodHours={geomagnetic.periodHours} delayed={period.kind === "observed" && conditions?.delayed} />
					))}
					{!conditions?.observed && <p className="self-center text-sm text-slate-300">No recent NOAA observation is available.</p>}
				</div>
			) : (
				<p className="mt-3 text-sm text-slate-300" role="status">
					{loading ? "Loading geomagnetic conditions…" : "Current geomagnetic conditions are unavailable."}
				</p>
			)}
			<p className="mt-4 text-sm/6 text-slate-400">
				Kp measures how disturbed Earth’s magnetic field is on a scale of 0 to 9. Values of 5 or higher indicate storm levels.
				{" "}<a href={kpSource} className={sourceClass}>NOAA SWPC planetary K-index</a>
			</p>
		</section>
	);
}

function Tonight({ geomagnetic, now, loading }: { geomagnetic?: Geomagnetic; now?: number; loading: boolean }) {
	const night = now === undefined ? undefined : getLocalNight(now);
	const outlook = night && geomagnetic ? getNightOutlook(geomagnetic, night) : undefined;

	return (
		<section aria-labelledby="outlook-heading" className={styles.panel}>
			<h2 id="outlook-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">Tonight’s outlook</h2>
			<p className="mt-3 text-sm/6 text-slate-300">NOAA Kp outlook for 6 PM to 6 AM in your local time. The three-hour NOAA windows can extend past the edges of this period.</p>
			{night && (
				<p className="mt-2 text-sm font-medium tabular-nums text-slate-200"><WeatherWindow start={night.start} end={night.end} /></p>
			)}
			{outlook?.peak ? (
				<>
					<p className="mt-4 text-sm/6 text-slate-200" role="status">
						{outlook.coverage === "full" ? "Forecast covers the full night." : "Forecast covers part of the night."}
						{" "}Peak <KpValue period={outlook.peak} /> · {kpKindLabels[outlook.peak.kind]}
					</p>
					<ul aria-label="Local geomagnetic forecast windows" className="mt-3 divide-y divide-white/10 rounded-xl border border-white/10 bg-[#0a1321]">
						{outlook.windows.map(({ start, end, period }) => (
							<li key={start} className="grid gap-1.5 px-4 py-3 text-sm/6 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)] md:gap-4">
								<p className="tabular-nums text-slate-300"><WeatherWindow start={start} end={end} /></p>
								{period ? (
									<>
										<p><KpValue period={period} /> <span className="ml-1 text-xs font-medium text-teal-200">{kpKindLabels[period.kind]}</span></p>
										<p className="text-slate-300">{describeKp(period)}</p>
									</>
								) : <p className="font-medium text-amber-200 md:col-span-2">Forecast unavailable</p>}
							</li>
						))}
					</ul>
				</>
			) : (
				<p className="mt-4 text-sm text-slate-300" role="status">
					{loading ? "Loading tonight’s outlook…" : "No forecast coverage is available for this local night."}
				</p>
			)}
			<p className="mt-4 text-sm/6 text-slate-400">
				Kp describes global activity. For a local sighting you also need darkness, a clear sky, and low light pollution.
				{" "}<a href={outlookSource} className={sourceClass}>NOAA SWPC geomagnetic forecast</a>
			</p>
		</section>
	);
}

function AuroraSection({ aurora, now, loading, expired }: { aurora?: Aurora; now?: number; loading: boolean; expired: boolean }) {
	const earlier = aurora && now !== undefined && isEarlierForecast(aurora, now);

	return (
		<section aria-labelledby="aurora-heading" className={styles.panel}>
			<h2 id="aurora-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">Aurora near now</h2>
			<p className="mt-3 max-w-3xl text-sm/6 text-slate-300">
				NOAA’s short-term model shows where the auroral oval is expected and how strong it may be. The values describe the model and cannot give your local chance of seeing aurora.
			</p>
			{aurora ? (
				<>
					<dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 border-t border-white/10 pt-4 text-sm/6">
						<div>
							<dt className="font-medium text-slate-400">Observation time</dt>
							<dd className="tabular-nums"><WeatherTime timestamp={aurora.observationTimeUtc} /></dd>
						</div>
						<div>
							<dt className={earlier ? "font-medium text-amber-200" : "font-medium text-slate-400"}>
								{earlier ? "Earlier forecast target" : "Forecast target"}
							</dt>
							<dd className="tabular-nums"><WeatherTime timestamp={aurora.forecastTimeUtc} /></dd>
						</div>
					</dl>
					<AuroraMaps grid={aurora.grid} />
				</>
			) : (
				<p className="mt-4 text-sm text-slate-300" role="status">
					{loading ? "Loading the aurora forecast…" : expired ? "The aurora forecast has expired." : "The aurora forecast is unavailable."}
				</p>
			)}
			<p className="mt-4 text-sm/6"><a href={auroraSource} className={sourceClass}>NOAA SWPC OVATION forecast</a></p>
		</section>
	);
}

export default function SpaceWeather() {
	const now = useClock();
	const { data, error, isLoading, retry, retryAt } = useSpaceWeather(enabled);
	const loading = !error && (now === undefined || (isLoading && !data));
	const aurora = availableProduct(data?.aurora, now);
	const geomagnetic = availableProduct(data?.geomagnetic, now);
	const showStatus = enabled && (error || (!loading && !isLoading && (!aurora || !geomagnetic)));

	return (
		<>
			<header className={`border-b border-white/10 ${styles.hero}`}>
				<div className="shell py-9 sm:py-14">
					<h1 className="text-[clamp(2.125rem,5.2vw,4rem)] leading-[1.07] font-semibold tracking-[-0.05em] text-balance">Space Weather &amp; Aurora</h1>
					<p className="mt-4 max-w-2xl text-base/7 text-slate-200 sm:text-lg/8">
						See where the aurora is expected soon and how geomagnetic activity may change tonight.
					</p>
				</div>
			</header>
			{enabled ? (
				<div className="shell space-y-5 py-6 sm:space-y-7 sm:py-9">
					{showStatus && (
						<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-amber-200/25 bg-[#211d22] px-4 py-3">
							<p role="status" className="text-sm text-amber-100">
								{aurora || geomagnetic ? "Some space weather data is unavailable." : "Space weather data is unavailable right now."}
							</p>
							<FeedRetry retry={retry} retryAt={retryAt} now={now} />
						</div>
					)}
					<CurrentConditions geomagnetic={geomagnetic} now={now} loading={loading} />
					<AuroraSection aurora={aurora} now={now} loading={loading} expired={Boolean(data?.aurora && now !== undefined && !aurora)} />
					<Tonight geomagnetic={geomagnetic} now={now} loading={loading} />
				</div>
			) : (
				<div className="shell py-6 sm:py-9">
					<p className="text-sm text-slate-300">Space weather data is currently disabled.</p>
				</div>
			)}
		</>
	);
}
