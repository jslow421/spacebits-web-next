export type ShareOutcome = "shared" | "cancelled" | "copied" | "failed";

// The parts of the browser's navigator that sharing needs. Either may be missing.
export type ShareTarget = {
	share?: (data: { title: string; url: string }) => Promise<void>;
	clipboard?: { writeText: (text: string) => Promise<void> };
};

export async function shareLink(data: { title: string; url: string }, target: ShareTarget): Promise<ShareOutcome> {
	if (target.share) {
		try {
			await target.share(data);
			return "shared";
		} catch (error) {
			// Closing the share sheet, or pressing again while it's open, isn't a failure.
			const { name } = error as Error;
			if (name === "AbortError" || name === "InvalidStateError") return "cancelled";
		}
	}

	if (!target.clipboard) return "failed";
	try {
		await target.clipboard.writeText(data.url);
		return "copied";
	} catch {
		return "failed";
	}
}
