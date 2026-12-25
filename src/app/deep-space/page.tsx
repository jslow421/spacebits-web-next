import type { Metadata } from "next";
import Explorer from "./explorer";

export const metadata: Metadata = {
	title: "Deep Space Explorer - SpaceBits",
	description: "Compare signal travel times and distances from Earth for Voyager 1, Voyager 2 and New Horizons.",
};

export default function DeepSpacePage() {
	return <Explorer />;
}
