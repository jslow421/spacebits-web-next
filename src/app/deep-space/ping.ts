import { formatLightTime, formatUtc, readings, type SpacecraftId } from "@/components/deepSpace";
import { missions } from "./missions";

export const maxPingMessageLength = 140;
const storageKey = "spacebits.ping-voyager";

export type PingReceipt = {
	version: 1;
	id: SpacecraftId;
	message: string;
	sentAt: number;
	asOfUtc: string;
	distanceAu: number;
	oneWayLightTimeSeconds: number;
};

type PingStorage = {
	localStorage: Pick<Storage, "getItem" | "setItem" | "removeItem">;
	navigator?: { locks?: Pick<LockManager, "request"> };
};
type SavedPing = { receipt?: PingReceipt; raw?: string; storage: "available" | "unavailable" | "invalid" };
type PingStorageUpdate = { status: "updated" | "changed"; saved: SavedPing } | { status: "unavailable" };

function validMessage(message: unknown): message is string {
	return typeof message === "string" && message.length <= maxPingMessageLength && message.trim().length > 0;
}

function validPositiveNumber(value: unknown): value is number {
	return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isPingReceipt(value: unknown): value is PingReceipt {
	if (!value || typeof value !== "object") return false;
	const ping = value as Partial<PingReceipt>;
	return (
		ping.version === 1 &&
		typeof ping.id === "string" && Object.hasOwn(missions, ping.id) &&
		validMessage(ping.message) &&
		typeof ping.sentAt === "number" && Number.isSafeInteger(ping.sentAt) &&
		typeof ping.asOfUtc === "string" && Date.parse(ping.asOfUtc) <= ping.sentAt &&
		validPositiveNumber(ping.distanceAu) &&
		validPositiveNumber(ping.oneWayLightTimeSeconds) &&
		Number.isFinite(new Date(ping.sentAt + 2_000 * ping.oneWayLightTimeSeconds).getTime())
	);
}

export function createPing(data: unknown, id: SpacecraftId, draft: string, now = Date.now()): PingReceipt | undefined {
	if (!validMessage(draft)) return;
	// Recheck the source with the actual send time instead of the last render's clock.
	const reading = readings(data, now).find((entry) => entry.id === id);
	if (reading?.status !== "current" || !reading.estimate) return;
	const { asOfUtc, distanceAu, oneWayLightTimeSeconds } = reading.estimate;
	const receipt = { version: 1, id, message: draft.trim(), sentAt: now, asOfUtc, distanceAu, oneWayLightTimeSeconds };
	return isPingReceipt(receipt) ? receipt : undefined;
}

function parseSavedPing(raw: string | null): SavedPing {
	if (raw === null) return { storage: "available" };
	try {
		const receipt: unknown = JSON.parse(raw);
		if (isPingReceipt(receipt)) return { receipt, raw, storage: "available" };
	} catch {
		// Invalid JSON is treated the same as an unsupported or incomplete receipt.
	}
	return { raw, storage: "invalid" };
}

export function readSavedPing(browser: PingStorage): SavedPing {
	try {
		return parseSavedPing(browser.localStorage.getItem(storageKey));
	} catch {
		return { storage: "unavailable" };
	}
}

export async function updateSavedPing(browser: PingStorage, expected: SavedPing, receipt: PingReceipt | null): Promise<PingStorageUpdate> {
	try {
		const locks = browser.navigator?.locks;
		if (!locks) return { status: "unavailable" };
		return await locks.request<PingStorageUpdate>(storageKey, { mode: "exclusive" }, (lock) => {
			if (!lock) return { status: "unavailable" };
			const storage = browser.localStorage;
			const latest = storage.getItem(storageKey);
			// The stale check and mutation must use the same lock across tabs.
			if (latest !== (expected.raw ?? null)) return { status: "changed", saved: parseSavedPing(latest) };
			if (receipt) {
				const raw = JSON.stringify(receipt);
				storage.setItem(storageKey, raw);
				return { status: "updated", saved: { receipt, raw, storage: "available" } };
			}

			storage.removeItem(storageKey);
			return { status: "updated", saved: { storage: "available" } };
		});
	} catch {
		return { status: "unavailable" };
	}
}

export function pingJourney(receipt: PingReceipt, now: number) {
	const legMs = receipt.oneWayLightTimeSeconds * 1_000;
	const arrivalAt = receipt.sentAt + legMs;
	const replyAt = receipt.sentAt + 2 * legMs;
	const phase: "outbound" | "returning" | "complete" = now >= replyAt ? "complete" : now >= arrivalAt ? "returning" : "outbound";
	const position = phase === "complete" ? 0 : phase === "returning"
		? (replyAt - now) / (replyAt - arrivalAt)
		: Math.max(0, now - receipt.sentAt) / (arrivalAt - receipt.sentAt);

	return {
		arrivalAt,
		replyAt,
		phase,
		roundTripProgress: phase === "outbound" ? position / 2 : 1 - position / 2,
		position,
		remainingMs: Math.max(0, (phase === "outbound" ? arrivalAt : replyAt) - Math.max(now, receipt.sentAt)),
	};
}

export function pingReceiptText(receipt: PingReceipt): string {
	const { arrivalAt, replyAt } = pingJourney(receipt, receipt.sentAt);
	const utc = (time: number) => formatUtc(new Date(time).toISOString());
	return [
		`SpaceBits · Simulated ping to ${missions[receipt.id].name}`,
		`Started ${utc(receipt.sentAt)}`,
		`Simulated arrival ${utc(arrivalAt)}`,
		`Simulated reply ${utc(replyAt)}`,
		`Estimated round trip: ${formatLightTime(receipt.oneWayLightTimeSeconds * 2)}`,
		`NASA/JPL Horizons estimate from ${formatUtc(receipt.asOfUtc)}`,
		"https://www.spacebits.net/deep-space#ping-voyager",
	].join("\n");
}
