import type { Metadata } from "next";
import Tracker from "./Tracker";

export const metadata: Metadata = {
	title: "ISS Tracker - SpaceBits",
	description: "Follow the International Space Station's estimated ground track and find upcoming visible passes.",
};

export default function IssPage() {
	return <Tracker />;
}
