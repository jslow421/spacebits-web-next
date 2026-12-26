import type { Metadata } from "next";
import Tonight from "./Tonight";

export const metadata: Metadata = {
	title: "Tonight - SpaceBits",
	description: "The next ISS pass, tonight’s aurora outlook, upcoming launches and the closest asteroid in one place.",
};

export default function TonightPage() {
	return <Tonight />;
}
