import type { Metadata } from "next";
import SpaceWeather from "./SpaceWeather";

export const metadata: Metadata = {
	title: "Space Weather & Aurora - SpaceBits",
	description: "Explore NOAA’s northern and southern aurora forecasts and tonight’s geomagnetic outlook in your local time.",
};

export default function SpaceWeatherPage() {
	return <SpaceWeather />;
}
