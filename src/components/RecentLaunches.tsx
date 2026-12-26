"use client";

import { formatLocalTime } from "@/app/space-weather/outlook";
import FeedRetry from "@/components/FeedRetry";
import {
	isOutOfDate, launchDetails, launchLibraryUrl, launchOutcome, outcomeLabels, previewCount, validLaunches,
	type LaunchResult, type OutcomeKey,
} from "@/components/launchResults";
import { useLaunchResults } from "@/components/useSpaceFeed";
import {
	ArrowUpRightIcon, CheckCircleIcon, ChevronDownIcon, ClockIcon, ExclamationTriangleIcon, MapPinIcon,
	QuestionMarkCircleIcon, XCircleIcon,
} from "@heroicons/react/24/outline";
import { useRef, useState } from "react";

const outcomeStyles: Record<OutcomeKey, { Icon: typeof CheckCircleIcon; className: string }> = {
	success: { Icon: CheckCircleIcon, className: "border-emerald-300/30 bg-emerald-300/10 text-emerald-200" },
	partial_failure: { Icon: ExclamationTriangleIcon, className: "border-amber-300/30 bg-amber-300/10 text-amber-200" },
	failure: { Icon: XCircleIcon, className: "border-rose-300/30 bg-rose-300/10 text-rose-200" },
	in_flight: { Icon: ArrowUpRightIcon, className: "border-cyan-300/30 bg-cyan-300/10 text-cyan-200" },
	unconfirmed: { Icon: QuestionMarkCircleIcon, className: "border-slate-300/30 bg-slate-300/10 text-slate-300" },
};

function ResultRow({ launch }: { launch: LaunchResult }) {
	const outcome = launchOutcome(launch.outcome);
	const { Icon, className } = outcomeStyles[outcome];
	const { summary, site, description, failureReason } = launchDetails(launch);
	const detailsLabel = failureReason ? (description ? "Mission and failure details" : "Failure reason") : "Mission details";

	return (
		<li className="grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:grid-rows-[auto_1fr]">
			<h3 tabIndex={-1} className="text-sm font-semibold wrap-anywhere sm:text-base">{launch.name}</h3>
			<div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:row-span-2 sm:flex-col sm:items-end sm:self-start">
				<p className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${className}`}>
					<Icon aria-hidden className="size-4" />
					<span className="sr-only">Outcome: </span>
					{outcomeLabels[outcome]}
				</p>
				<time dateTime={launch.launched_at} className="text-xs text-slate-300 sm:text-sm">
					{formatLocalTime(Date.parse(launch.launched_at))}
				</time>
			</div>
			<div className="min-w-0 space-y-1 text-xs wrap-anywhere text-slate-400 sm:text-sm">
				{summary && <p>{summary}</p>}
				{site && (
					<p className="flex items-start gap-1.5">
						<MapPinIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
						{site}
					</p>
				)}
				{(description || failureReason) && (
					<details className="group">
						<summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 py-1 font-semibold text-cyan-300
							hover:underline [&::-webkit-details-marker]:hidden"
						>
							{detailsLabel} <span className="sr-only">for {launch.name}</span>
							<ChevronDownIcon aria-hidden className="size-4 group-open:rotate-180" />
						</summary>
						<div className="mt-1 max-w-prose space-y-2 text-sm/6 whitespace-pre-line text-slate-300">
							{failureReason && <p><span className="font-semibold text-white">Failure reason:</span> {failureReason}</p>}
							{description && <p>{description}</p>}
						</div>
					</details>
				)}
			</div>
		</li>
	);
}

export default function RecentLaunches({ now }: { now: number | undefined }) {
	const { data, isLoading, error, retry, retryAt } = useLaunchResults();
	const [showAll, setShowAll] = useState(false);
	const heading = useRef<HTMLHeadingElement>(null);
	const list = useRef<HTMLOListElement>(null);
	const toggle = useRef<HTMLButtonElement>(null);
	const launches = data ? validLaunches(data) : [];
	const outOfDate = data && now !== undefined && isOutOfDate(data.updated_at, now);
	const coolingDown = retryAt !== undefined && now !== undefined && retryAt > now;

	// The button goes away while the request runs, so keep keyboard focus in this section.
	function retryFromHeading() {
		heading.current?.focus();
		retry();
	}

	function toggleAll() {
		setShowAll(!showAll);
		requestAnimationFrame(() => {
			// Collapsing a long list would otherwise leave the button above the viewport.
			if (showAll) toggle.current?.scrollIntoView({ block: "nearest" });
			// The new rows appear above the button, so start reading at the first of them.
			else list.current?.querySelectorAll("h3")[previewCount]?.focus();
		});
	}

	return (
		<section aria-labelledby="recent-launches-heading"
			className="col-span-full min-w-0 rounded-2xl border border-white/10 bg-[#0f141e] p-5 sm:p-7"
		>
			<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
				<h2 ref={heading} id="recent-launches-heading" tabIndex={-1} className="flex items-center gap-2.5 text-lg font-semibold tracking-tight sm:text-[22px]">
					<ClockIcon aria-hidden className="size-6 self-center text-cyan-300" />
					Recent launches
				</h2>
				{data && (
					<p className="text-xs text-slate-400 sm:text-sm">
						Last updated <time dateTime={data.updated_at}>{formatLocalTime(Date.parse(data.updated_at))}</time>
					</p>
				)}
			</div>
			{/* Stays mounted so that screen readers hear each change. */}
			<div role="status" className="text-sm text-slate-300">
				{isLoading ? (
					<p className="py-4 text-slate-400">Loading recent launches…</p>
				) : error ? (
					<p className="pt-4 pb-2">
						Recent launches are unavailable.
						{coolingDown && <span className="sr-only"> You can try again shortly.</span>}
					</p>
				) : !launches.length ? (
					<p className="py-4 text-slate-400">No recent launches listed.</p>
				) : (
					<span className="sr-only">Recent launches loaded.</span>
				)}
				{outOfDate && (
					<p className="mt-3 flex items-start gap-2 text-amber-200">
						<ExclamationTriangleIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
						Results may be out of date. They were last updated more than 3 hours ago.
					</p>
				)}
			</div>
			{error && (
				<div className="pb-2 text-sm">
					<FeedRetry retry={retryFromHeading} retryAt={retryAt} now={now} />
				</div>
			)}
			{launches.length > 0 && (
				<ol ref={list} id="recent-launches-list" role="list" className="mt-2 divide-y divide-white/10">
					{(showAll ? launches : launches.slice(0, previewCount)).map((launch) => (
						<ResultRow key={launch.id} launch={launch} />
					))}
				</ol>
			)}
			{launches.length > previewCount && (
				<button ref={toggle} type="button" aria-expanded={showAll} aria-controls="recent-launches-list" onClick={toggleAll}
					className="mt-2 flex scroll-mt-24 items-center gap-1.5 py-2 text-sm font-semibold text-cyan-300 hover:underline"
				>
					{showAll ? "Show fewer launches" : `Show all ${launches.length} launches`}
					<ChevronDownIcon aria-hidden className={`size-4 ${showAll ? "rotate-180" : ""}`} />
				</button>
			)}
			<p className="mt-3 border-t border-white/10 pt-4 text-xs text-slate-400">
				Data from{" "}
				<a href={launchLibraryUrl} className="font-medium text-cyan-300 hover:underline">
					Launch Library 2 by The Space Devs
				</a>
			</p>
		</section>
	);
}
