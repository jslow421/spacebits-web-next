"use client";

import { missDistance } from "@/components/approaches";
import { useNeo } from "@/components/useSpaceFeed";
import { ArrowUpRightIcon } from "@heroicons/react/24/outline";
import { useEffect } from "react";

const diameterFormat = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 3 });
const distanceFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat("en-US", {
	dateStyle: "medium",
	timeStyle: "short",
	timeZone: "UTC",
});

function updatedAt(value: string | undefined) {
	if (!value) return;
	// The feed can use a space separator and nanoseconds followed by " UTC".
	const timestamp = Date.parse(value.replace(
		/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})(\.\d+)? UTC$/,
		"$1T$2$3Z",
	));
	if (Number.isFinite(timestamp)) return new Date(timestamp);
}

function objectDetailsUrl(value: string) {
	try {
		const url = new URL(value);
		if (url.protocol === "https:" && url.hostname.endsWith(".nasa.gov")) return url.href;
	} catch {
		return undefined;
	}
}

function HazardStatus({ value }: { value?: boolean }) {
	if (value === true) {
		return <span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-xs font-semibold text-amber-200">Yes</span>;
	}
	return <span className="text-slate-400">{value === false ? "No" : "Unknown"}</span>;
}

export default function NeoPage() {
	const { data, isLoading, error, retry } = useNeo();
	const objects = data?.data?.near_earth_objects ?? [];
	const updated = updatedAt(data?.updated_date_time);
	const objectCount = data?.data?.element_count ?? objects.length;

	useEffect(() => {
		document.title = "Near-Earth Objects - SpaceBits";
	}, []);

	return (
		<section className="shell py-12 sm:py-16" aria-labelledby="neo-heading">
			<h1 id="neo-heading" className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
				Near-Earth objects
			</h1>
			<p className="mt-3 max-w-prose text-base/7 text-slate-400">
				Explore asteroid flybys and their closest reported distances in the daily feed.
			</p>

			{isLoading && <p role="status" className="mt-8 text-slate-400">Loading near-Earth objects…</p>}
			{error && (
				<div className="mt-8 rounded-xl border border-white/10 bg-[#0f141e] p-5">
					<p role="status" className="text-slate-300">The near-Earth object feed is unavailable right now.</p>
					<button type="button" onClick={retry} className="mt-3 font-semibold text-cyan-300 hover:underline">
						Try again
					</button>
				</div>
			)}
			{data && objects.length === 0 && (
				<p role="status" className="mt-8 text-slate-400">No objects are listed in the daily feed.</p>
			)}

			{objects.length > 0 && (
				<div className="mt-8">
					<div className="mb-3 flex flex-wrap justify-between gap-x-4 gap-y-2 text-sm text-slate-400">
						<p>{objectCount} {objectCount === 1 ? "object" : "objects"} in the daily feed</p>
						{updated && <p>Updated <time dateTime={updated.toISOString()}>{dateFormat.format(updated)} UTC</time></p>}
					</div>
					<p className="mb-2 text-xs text-slate-400 md:hidden">Scroll the table to see more columns.</p>
					<div
						className="overflow-x-auto rounded-xl border border-white/10 bg-[#0f141e]"
						role="region"
						aria-label="Near-Earth object data"
						tabIndex={0}
					>
						<table className="w-full min-w-160 text-left text-sm">
							<caption className="sr-only">Daily near-Earth object feed</caption>
							<thead className="border-b border-white/10 bg-white/5 text-slate-300">
								<tr>
									<th scope="col" className="px-4 py-3 font-semibold">Object</th>
									<th scope="col" className="px-4 py-3 font-semibold">ID</th>
									<th scope="col" className="px-4 py-3 font-semibold">Potentially hazardous</th>
									<th scope="col" className="px-4 py-3 text-right font-semibold">Min. diameter</th>
									<th scope="col" className="px-4 py-3 text-right font-semibold">Miss distance</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-white/10">
								{objects.map((neo) => {
									const details = objectDetailsUrl(neo.nasa_jpl_url);
									const diameter = neo.estimated_diameter?.miles?.estimated_diameter_min;
									const distance = missDistance(neo);

									return (
										<tr key={neo.id ?? neo.name} className="hover:bg-white/5">
											<th scope="row" className="px-4 py-4 font-semibold text-white">
												{details ? (
													<a
														href={details}
														target="_blank"
														rel="noopener noreferrer"
														className="inline-flex items-baseline gap-1.5 text-cyan-300 hover:underline"
													>
														{neo.name || "Unnamed object"}
														<span className="sr-only"> (NASA, opens in a new tab)</span>
														<ArrowUpRightIcon aria-hidden="true" className="size-3 shrink-0" />
													</a>
												) : neo.name || "Unnamed object"}
											</th>
											<td className="px-4 py-4 tabular-nums text-slate-400">{neo.id ?? "—"}</td>
											<td className="px-4 py-4"><HazardStatus value={neo.is_potentially_hazardous_asteroid} /></td>
											<td className="whitespace-nowrap px-4 py-4 text-right tabular-nums text-slate-300">
												{typeof diameter === "number" && Number.isFinite(diameter) ? `${diameterFormat.format(diameter)} mi` : "—"}
											</td>
											<td className="whitespace-nowrap px-4 py-4 text-right tabular-nums text-slate-300">
												{Number.isFinite(distance) ? `${distanceFormat.format(distance)} mi` : "—"}
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				</div>
			)}
		</section>
	);
}
