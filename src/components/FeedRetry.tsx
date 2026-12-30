interface FeedRetryProps {
	retry: () => void;
	retryAt?: number;
	now: number | undefined;
	// Marked rather than disabled while a request runs, so that a focused button keeps its focus.
	checking?: boolean;
}

export default function FeedRetry({ retry, retryAt, now, checking }: FeedRetryProps) {
	const seconds = retryAt && now ? Math.ceil((retryAt - now) / 1000) : 0;
	return (
		<button
			type="button"
			onClick={checking ? undefined : retry}
			disabled={seconds > 0}
			aria-disabled={checking || undefined}
			className="relative z-10 font-semibold text-cyan-300 enabled:hover:underline disabled:cursor-wait disabled:text-slate-400
				aria-disabled:cursor-wait aria-disabled:text-slate-400 aria-disabled:no-underline"
		>
			{seconds > 0 ? `Try again in ${seconds}s` : checking ? "Checking…" : "Try again"}
		</button>
	);
}
