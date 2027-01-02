"use client";

import { formatAu, formatLightTime, formatUtc, type DeepSpaceFeed, type Reading, type SpacecraftId } from "@/components/deepSpace";
import { ArrowPathIcon, CheckCircleIcon, ClipboardDocumentIcon, SignalIcon } from "@heroicons/react/24/outline";
import { type FormEvent, type RefObject, useRef, useState } from "react";
import { missions } from "./missions";
import { createPing, maxPingMessageLength, pingJourney, pingReceiptText, type PingReceipt, readSavedPing, updateSavedPing } from "./ping";

const targets = Object.keys(missions) as SpacecraftId[];
const references = [
	{ name: "Jupiter", distanceAu: 5.2, url: "https://science.nasa.gov/jupiter/jupiter-facts/" },
	{ name: "Neptune", distanceAu: 30, url: "https://science.nasa.gov/neptune/neptune-facts/" },
];
const savedPingChanged = "The saved ping changed. This tab has been updated. Check it before trying again.";
const phases = {
	outbound: "Simulated signal outbound",
	returning: "Simulated reply on its way to Earth",
	complete: "Simulated acknowledgment received on Earth",
};
const secondaryButton = "inline-flex min-h-10 items-center gap-2 rounded-full border border-cyan-300/30 px-4 py-2 text-sm font-semibold text-cyan-200 hover:bg-cyan-300/10";

type PingProps = {
	now: number | undefined;
	data: DeepSpaceFeed | undefined;
	estimates: Reading[];
	loading: boolean;
	retry: () => void;
};

function UtcTime({ milliseconds }: { milliseconds: number }) {
	const iso = new Date(milliseconds).toISOString();
	return <time dateTime={iso} className="tabular-nums">{formatUtc(iso)}</time>;
}

function Countdown({ milliseconds }: { milliseconds: number }) {
	const seconds = Math.ceil(milliseconds / 1_000);
	const hours = Math.floor(seconds / 3_600);
	const minutes = Math.floor(seconds / 60) % 60;
	return (
		<span className="tabular-nums">
			{hours}h {String(minutes).padStart(2, "0")}m {String(seconds % 60).padStart(2, "0")}s
		</span>
	);
}

function PingReceiptView({ receipt, now, clearing, clear }: {
	receipt: PingReceipt;
	now: number;
	clearing: boolean;
	clear: () => void;
}) {
	const { arrivalAt, replyAt, phase, position, remainingMs, roundTripProgress } = pingJourney(receipt, now);
	const name = missions[receipt.id].name;
	const progress = Math.floor(roundTripProgress * 100);
	const [copyStatus, setCopyStatus] = useState<"copied" | "manual">();

	async function copyReceipt() {
		try {
			await navigator.clipboard.writeText(pingReceiptText(receipt));
			setCopyStatus("copied");
		} catch {
			setCopyStatus("manual");
		}
	}

	return (
		<div className="mt-6 space-y-5">
			<div className="rounded-xl border border-cyan-200/15 bg-[#090f19] p-4 sm:p-5">
				<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
					<p role="status" className="flex items-center gap-2 font-semibold text-cyan-200">
						{phase === "complete" && <CheckCircleIcon className="size-5 shrink-0" aria-hidden="true" />}
						{phases[phase]}
					</p>
					<p className="text-sm text-slate-300">
						{phase === "complete" ? "Round trip complete" : (
							<><Countdown milliseconds={remainingMs} /> until {phase === "outbound" ? "arrival" : "reply"}</>
						)}
					</p>
				</div>

				<div aria-hidden="true" className="mt-5">
					<div className="flex justify-between gap-3 text-xs font-semibold text-slate-200">
						<span>Earth</span>
						<span>{name}</span>
					</div>
					<div className="relative mx-1.5 my-3 h-1 rounded-full bg-slate-700">
						{references.filter(({ distanceAu }) => distanceAu < receipt.distanceAu).map(({ name, distanceAu }) => (
							<span key={name} className="absolute top-1/2 h-3 w-px -translate-y-1/2 bg-slate-400"
								style={{ left: `${distanceAu / receipt.distanceAu * 100}%` }} />
						))}
						<span className="absolute top-1/2 block h-1 rounded-full bg-cyan-400/60"
							style={phase === "returning" ? { left: `${position * 100}%`, right: 0 } : { width: `${position * 100}%` }} />
						<span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-100 bg-cyan-300 shadow-[0_0_12px_#67e8f9a0]"
							style={{ left: `${position * 100}%` }} />
					</div>
				</div>
				<p className="text-sm text-slate-300">
					<span className="font-semibold text-slate-100">{progress}% of round trip</span> · {formatAu(receipt.distanceAu)} each way
				</p>
				<p className="mt-2 text-xs/5 text-slate-400">
					The ticks mark the average distances from the Sun to <a className="underline hover:text-cyan-200" href={references[0].url}>Jupiter (5.2 AU)</a>
					{" "}and <a className="underline hover:text-cyan-200" href={references[1].url}>Neptune (30 AU)</a> for scale. The diagram is a distance comparison without a flight path.
				</p>
			</div>

			<dl className="grid gap-3 text-sm sm:grid-cols-3">
				{[
					{ label: "Ping started", time: receipt.sentAt },
					{ label: "Simulated arrival", time: arrivalAt },
					{ label: "Simulated reply", time: replyAt },
				].map(({ label, time }) => (
					<div key={label} className="min-w-0 rounded-xl border border-white/10 px-4 py-3">
						<dt className="font-medium text-slate-300">{label}</dt>
						<dd className="mt-1 text-slate-100"><UtcTime milliseconds={time} /></dd>
					</div>
				))}
			</dl>
			<p className="text-sm/6 text-slate-300">
				<span className="font-semibold text-slate-100">Your message to {name}</span>
				{" "}<span className="wrap-anywhere whitespace-pre-wrap">“{receipt.message}”</span>
			</p>
			<p className="text-sm/6 text-slate-400">
				Both legs use the same one-way light time from <a className="underline hover:text-cyan-200" href="https://ssd.jpl.nasa.gov/horizons/">NASA/JPL Horizons</a>
				{" "}(<time dateTime={receipt.asOfUtc}>{formatUtc(receipt.asOfUtc)}</time>) and assume an instant simulated reply.
			</p>
			<div className="flex flex-wrap items-center gap-3">
				<button type="button" className={secondaryButton} disabled={clearing} onClick={copyReceipt}>
					<ClipboardDocumentIcon aria-hidden="true" className="size-4" /> Copy shareable receipt
				</button>
				<button type="button" className="min-h-10 rounded-full px-3 py-2 text-sm font-semibold text-slate-300 hover:bg-white/10" disabled={clearing} onClick={clear}>
					Clear ping
				</button>
				<p role="status" className="text-sm text-slate-300">
					{copyStatus === "copied" && "Receipt copied without your message."}
					{copyStatus === "manual" && "Clipboard unavailable. Select and copy the receipt below."}
				</p>
			</div>
			{copyStatus === "manual" && (
				<label className="block text-sm font-medium text-slate-200">
					Shareable receipt
					<textarea className="mt-2 block w-full rounded-lg border border-white/20 bg-[#090f19] p-3 text-sm text-slate-200"
						rows={7} readOnly value={pingReceiptText(receipt)} />
				</label>
			)}
		</div>
	);
}

function PingSession({ now, data, estimates, loading, retry, heading }: Omit<PingProps, "now"> & {
	now: number;
	heading: RefObject<HTMLHeadingElement | null>;
}) {
	const [saved, setSaved] = useState(() => readSavedPing(window));
	const [target, setTarget] = useState<SpacecraftId>();
	const [draft, setDraft] = useState("");
	const [notice, setNotice] = useState("");
	const [pending, setPending] = useState<"sending" | "clearing">();
	const updating = useRef(false);
	const current = estimates.filter(({ status }) => status === "current");
	const selected = target ?? current[0]?.id;
	const canSend = current.some(({ id }) => id === selected);

	function send(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (updating.current || !selected || saved.receipt) return;
		const receipt = createPing(data, selected, draft);
		if (!receipt) {
			setNotice("A current estimate is required. Refresh the estimates and try again.");
			return;
		}

		void changePing(receipt);
	}

	function clear() {
		void changePing(null);
	}

	async function changePing(receipt: PingReceipt | null) {
		if (updating.current) return;
		updating.current = true;
		setPending(receipt ? "sending" : "clearing");
		setNotice("");
		try {
			const result = await updateSavedPing(window, saved, receipt);
			if (result.status === "unavailable") {
				if (!receipt && saved.storage !== "unavailable") {
					setNotice("Couldn’t clear the saved ping. Try again or clear this site’s data in your browser settings.");
					return;
				}
				setSaved({ receipt: receipt ?? undefined, storage: "unavailable" });
			} else {
				setSaved(result.saved);
				if (result.status === "changed") {
					setNotice(savedPingChanged);
					return;
				}
			}
			if (receipt) setDraft("");
		} finally {
			updating.current = false;
			setPending(undefined);
			heading.current?.focus();
		}
	}

	return (
		<>
			{saved.receipt ? (
				<PingReceiptView key={saved.receipt.sentAt} receipt={saved.receipt} now={now} clearing={pending === "clearing"} clear={clear} />
			) : (
				<form className="mt-5 space-y-4" onSubmit={send}>
					<fieldset disabled={pending !== undefined}>
						<legend className="mb-2 text-sm font-semibold text-slate-100">Choose a spacecraft</legend>
						<div className="grid gap-2 sm:grid-cols-3">
							{targets.map((id) => {
								const estimate = current.find((entry) => entry.id === id)?.estimate;
								return (
									<label key={id} className="flex min-w-0 items-start gap-2 rounded-xl border border-white/15 bg-[#090f19] p-3 text-sm has-enabled:cursor-pointer has-checked:border-cyan-300/65 has-disabled:text-slate-300">
										<input type="radio" name="ping-target" className="mt-0.5 size-4 shrink-0 accent-cyan-300 enabled:cursor-pointer"
											checked={selected === id} disabled={!estimate} onChange={() => { setTarget(id); setNotice(""); }} />
										<span>
											<span className="block font-semibold">{missions[id].name}</span>
											<span className="mt-1 block text-xs text-slate-400">
												{estimate ? `${formatLightTime(estimate.oneWayLightTimeSeconds * 2)} round trip` : loading ? "Checking estimate…" : "Current estimate unavailable"}
											</span>
										</span>
									</label>
								);
							})}
						</div>
					</fieldset>
					{(!canSend && !loading) && (
						<div className="flex flex-wrap items-center gap-3">
							<p role="status" className="text-sm text-slate-300">Choose a spacecraft with a current estimate or refresh the estimates.</p>
							<button type="button" className={secondaryButton} disabled={pending !== undefined} onClick={retry}>
								<ArrowPathIcon aria-hidden="true" className="size-4" /> Refresh estimates
							</button>
						</div>
					)}
					<div className="max-w-xl">
						<label htmlFor="ping-message" className="block text-sm font-semibold">Message</label>
						<textarea id="ping-message" value={draft} onChange={(event) => { setDraft(event.target.value); setNotice(""); }}
							className="mt-2 block w-full resize-y rounded-xl border border-white/20 bg-[#090f19] px-3 py-2 text-base text-slate-100 placeholder:text-slate-400"
							rows={2} maxLength={maxPingMessageLength} required disabled={pending !== undefined} placeholder="Hello from Earth!" aria-describedby="ping-message-limit" />
						<p id="ping-message-limit" className="mt-1 text-xs text-slate-400">Up to {maxPingMessageLength} characters</p>
					</div>
					<button type="submit" disabled={pending !== undefined || !canSend || draft.trim().length === 0}
						className="min-h-10 rounded-full bg-cyan-300 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-200 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-200">
						Send simulated ping
					</button>
				</form>
			)}
			<div className="mt-4 text-xs/5 text-slate-400">
				<p>You can keep one ping in this browser. The message stays here and is left out of shared receipts.</p>
				{saved.storage === "unavailable" && (
					<p role="status" className="mt-2 text-amber-200">Saving is unavailable. A ping can run while this page stays open.</p>
				)}
				{saved.storage === "invalid" && (
					<div className="mt-2 flex flex-wrap items-center gap-3">
						<p role="status" className="text-amber-200">This browser’s saved ping couldn’t be loaded.</p>
						<button type="button" className={secondaryButton} disabled={pending !== undefined} onClick={clear}>Clear saved ping</button>
					</div>
				)}
				<p role="status" className="text-amber-200 [&:not(:empty)]:mt-2">
					{pending === "sending" ? "Starting ping…" : pending === "clearing" ? "Clearing ping…" : notice}
				</p>
			</div>
		</>
	);
}

export default function PingVoyager(props: PingProps) {
	const heading = useRef<HTMLHeadingElement>(null);

	return (
		<section id="ping-voyager" aria-labelledby="ping-voyager-heading"
			className="scroll-mt-24 rounded-2xl border border-cyan-200/20 bg-[radial-gradient(ellipse_at_top_right,#142637,#0f141e_68%)] p-5 sm:p-7">
			<h2 id="ping-voyager-heading" tabIndex={-1} ref={heading} className="flex items-center gap-2 text-xl font-semibold tracking-tight sm:text-2xl">
				<SignalIcon aria-hidden="true" className="size-6 text-cyan-300" /> Ping Voyager
			</h2>
			<p className="mt-2 max-w-2xl text-sm/6 text-slate-300">
				Send a simulated message to a distant spacecraft and watch its round trip in real time. Your message stays in this browser.
			</p>
			{props.now === undefined ? <p className="mt-4 text-sm text-slate-400">Preparing the simulator…</p> : (
				<PingSession {...props} now={props.now} heading={heading} />
			)}
		</section>
	);
}
