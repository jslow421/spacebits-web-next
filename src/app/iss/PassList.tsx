import { compass, formatDuration, formatLocalTime, nasaSightings } from "./feed";
import { minimumElevation, twilightElevation, type VisiblePass } from "./passes";
import styles from "./tracker.module.css";

function skyPosition(azimuth: number, elevation: number) {
	const radius = 64 * (90 - elevation) / 90;
	const angle = azimuth * Math.PI / 180;
	return [90 + radius * Math.sin(angle), 90 - radius * Math.cos(angle)] as const;
}

function SkyDiagram({ pass }: { pass: VisiblePass }) {
	const points = pass.skyPath.map(({ azimuth, elevation }) => skyPosition(azimuth, elevation).join(",")).join(" ");
	const [startX, startY] = skyPosition(pass.start.azimuth, pass.start.elevation);
	const [peakX, peakY] = skyPosition(pass.peak.azimuth, pass.peak.elevation);
	const [endX, endY] = skyPosition(pass.end.azimuth, pass.end.elevation);
	return (
		<svg viewBox="0 0 180 180" aria-hidden="true" className="mx-auto block w-full max-w-45">
			<circle cx="90" cy="90" r="64" className={styles.skyOuter} />
			{[30, 60].map((elevation) => (
				<circle key={elevation} cx="90" cy="90" r={64 * (90 - elevation) / 90} className={styles.skyGrid} />
			))}
			<path d="M90 26V154 M26 90H154" className={styles.skyGrid} />
			<g textAnchor="middle" dominantBaseline="central" className={styles.skyLabels}>
				<text x="90" y="13">N</text>
				<text x="168" y="90">E</text>
				<text x="90" y="167">S</text>
				<text x="12" y="90">W</text>
			</g>
			<polyline points={points} className={styles.skyTrack} />
			<circle cx={startX} cy={startY} r="4" className={styles.skyStart} />
			<circle cx={peakX} cy={peakY} r="4" className={styles.skyPeak} />
			<rect x={endX - 3} y={endY - 3} width="6" height="6" className={styles.skyEnd} />
		</svg>
	);
}

function Pass({ pass, now }: { pass: VisiblePass; now: number }) {
	return (
		<li className={styles.pass}>
			<div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
				<h3 className="font-semibold">
					<time dateTime={new Date(pass.start.time).toISOString()}>{formatLocalTime(pass.start.time)}</time>
				</h3>
				<span className="text-sm text-cyan-200">{formatDuration(pass.end.time - pass.start.time)}</span>
				{pass.start.time <= now && <span className="text-sm text-cyan-200">In progress</span>}
			</div>
			<div className="mt-3 grid grid-cols-[minmax(0,1fr)_minmax(85px,1fr)] items-center gap-2">
				<dl className="space-y-3 text-sm tabular-nums">
					{([
						["Appears", pass.start, styles.startKey],
						["Peak", pass.peak, styles.peakKey],
						["Disappears", pass.end, styles.endKey],
					] as const).map(([label, point, marker]) => (
						<div key={label}>
							<dt className={`text-xs text-slate-400 ${marker}`}>{label}</dt>
							<dd className="mt-0.5 font-medium">
								{compass(point.azimuth)} at {Math.round(point.elevation)}°
							</dd>
						</div>
					))}
				</dl>
				<SkyDiagram pass={pass} />
			</div>
			{pass.limitedByCoverage && <p className="mt-2 text-xs text-amber-200">Part of the pass falls outside trajectory coverage.</p>}
		</li>
	);
}

export default function PassList({ now, result, located, unavailable, failed }: {
	now: number | undefined;
	result: { passes: VisiblePass[]; until: number } | undefined;
	located: boolean;
	unavailable: boolean;
	failed: boolean;
}) {
	return (
		<section aria-labelledby="iss-passes-heading" className="mt-10">
			<h2 id="iss-passes-heading" className="text-2xl font-semibold tracking-tight">Likely visible passes</h2>
			<div className="mt-3 text-sm text-slate-300">
				{unavailable ? (
					<p>Pass predictions require a trajectory that covers the current time.</p>
				) : !located ? (
					<p>Choose your viewing location to estimate when and where to look.</p>
				) : failed ? (
					<p role="status">Sighting estimates are unavailable. Reload the tracker to try again.</p>
				) : !result || now === undefined ? (
					<p role="status">Calculating sighting estimates…</p>
				) : result.passes.length === 0 ? (
					<p role="status">No likely visible passes in the available trajectory through {formatLocalTime(result.until)}.</p>
				) : (
					<ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
						{result.passes.slice(0, 6).map((pass) => <Pass key={pass.start.time} pass={pass} now={now} />)}
					</ol>
				)}
			</div>
			<p className="mt-4 max-w-3xl text-sm leading-relaxed text-slate-300">
				Estimates start when the station is sunlit, at least {minimumElevation}° above the horizon and the Sun is
				at least {Math.abs(twilightElevation)}° below your horizon. Weather and local obstructions can affect
				visibility. Local times use your device’s time zone.
				{" "}<a href={nasaSightings} className={styles.link}>NASA Spot the Station</a>
			</p>
		</section>
	);
}
