interface FeedRetryProps {
	retry: () => void;
	retryAt?: number;
	now: number | undefined;
}

export default function FeedRetry({ retry, retryAt, now }: FeedRetryProps) {
	const seconds = retryAt && now ? Math.ceil((retryAt - now) / 1000) : 0;
	return (
		<button
			type="button"
			onClick={retry}
			disabled={seconds > 0}
			className="relative z-10 font-semibold text-cyan-300 enabled:hover:underline disabled:cursor-wait disabled:text-slate-400"
		>
			{seconds > 0 ? `Try again in ${seconds}s` : "Try again"}
		</button>
	);
}
