import SwipeDeck from "./SwipeDeck";

const CLUBS = [
	{ id: 1, color: "#7A9E7E", title: "Robotics Club", description: "Build robots and compete.", details: "Meets every Tuesday.\n\nNo experience needed.".repeat(6) },
	{ id: 2, color: "#C98B6B", title: "Debate Club", description: "Argue well, listen better.", details: "Weekly debates in English." },
	{ id: 3, color: "#7D8FB3", title: "Photo Club", description: "Walks, shoots and critiques.", details: "Bring any camera or phone." },
];

function ClubsPage()
{
	return (
		<main className="flex h-full flex-col px-6 pb-30 pt-16 font-['Figtree',sans-serif]">
			<SwipeDeck
				clubs={CLUBS}
				onChoice={(club, interested) => console.log(club.title, interested)}
			/>
		</main>
	);
}

export default ClubsPage;
