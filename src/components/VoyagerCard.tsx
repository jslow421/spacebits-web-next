import { formatLightTime, formatUtc, readings } from "@/components/deepSpace";
import { useDeepSpace } from "@/components/useSpaceFeed";
import { ArrowRightIcon, SignalIcon } from "@heroicons/react/24/outline";
import Link from "next/link";

export default function VoyagerCard({ now }: { now: number | undefined }) {
	const { data, error, isLoading, retry } = useDeepSpace();
	const voyager = now === undefined ? undefined : readings(data, now).find(({ id }) => id === "voyager-1");
	const status = voyager?.status;
	const estimate = status === "current" || status === "earlier" || status === "stale" ? voyager?.estimate : undefined;
	const loading = !error && (isLoading || now === undefined);
	const unavailableMessage = error
		? "Deep Space feed unavailable."
		: status === "expired" ? "Voyager 1 estimate expired." : "No Voyager 1 estimate available.";

	return (
		<section
			aria-labelledby="voyager-card-heading"
			className="relative isolate col-span-full grid items-center gap-5 rounded-2xl border border-white/10
				bg-[#0f141e] p-5 transition-colors hover:border-cyan-300/40 sm:p-7
				md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_auto] md:gap-6"
		>
			<div className="flex items-center gap-4">
				<div className="grid size-12 shrink-0 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-300 sm:size-14">
					<SignalIcon aria-hidden className="size-6 sm:size-7" />
				</div>
				<div>
					<p className="text-xs font-semibold tracking-[0.12em] text-cyan-300 uppercase">Deep Space Explorer</p>
					<h2 id="voyager-card-heading" className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">Voyager 1</h2>
				</div>
			</div>
			{loading ? (
				<p className="text-sm text-slate-400" role="status">Loading Voyager 1 estimate…</p>
			) : estimate ? (
				<div>
					<p className="text-sm text-slate-400">Estimated one-way signal time to Earth</p>
					<p className="mt-1 text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
						{formatLightTime(estimate.oneWayLightTimeSeconds)}
					</p>
					<div className="mt-1 flex flex-col items-start gap-x-2 gap-y-0.5 text-xs leading-relaxed text-slate-400
						lg:flex-row lg:flex-wrap lg:items-baseline"
					>
						<p>
							{status === "earlier" && <span className="mr-2 text-amber-200">Earlier estimate </span>}
							{status === "stale" && <span className="mr-2 text-amber-200">Stale estimate </span>}
							<time dateTime={estimate.asOfUtc}>{formatUtc(estimate.asOfUtc)}</time>
						</p>
						<a href="https://ssd.jpl.nasa.gov/horizons/" className="relative z-10 whitespace-nowrap text-cyan-300 hover:underline">
							NASA/JPL Horizons
						</a>
					</div>
				</div>
			) : (
				<p className="text-sm text-slate-400" role="status">
					{unavailableMessage}{" "}
					<button type="button" onClick={retry} className="relative z-10 font-semibold text-cyan-300 hover:underline">
						Try again
					</button>
				</p>
			)}
			<Link href="/deep-space" className="flex w-fit items-center gap-2 text-sm font-semibold text-cyan-300
				after:absolute after:inset-0 after:rounded-2xl hover:underline focus-visible:outline-none
				focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-cyan-300"
			>
				Explore Deep Space <ArrowRightIcon aria-hidden className="size-4" />
			</Link>
		</section>
	);
}
