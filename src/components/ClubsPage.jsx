import debateImage from "../assets/clubs/debate.svg";
import photoImage from "../assets/clubs/photo.svg";
import roboticsImage from "../assets/clubs/robotics.svg";
import SwipeDeck from "./SwipeDeck";

// Sample data. `image` is optional; cards without one use `color`.
const CLUBS = [
	{
		id: 1,
		color: "#5FA58A",
		image: roboticsImage,
		title: "Robotics Club",
		description: "Build robots and compete.",
		details: "Meets every Tuesday.\n\nNo experience needed.",
		announcement: {
			title: "Robot Demo Night",
			summary: "See this term's robots in action and take one for a drive.",
			details: "See this term's robots in action and take one for a drive.\n\nThe teams will explain how they built them, and you can sign up for next term's build.",
			date: "Thu 15 Jan",
			time: "18:00",
			location: "Lab 2",
		},
	},
	{
		id: 2,
		color: "#E58C66",
		image: debateImage,
		title: "Debate Club",
		description: "Argue well, listen better.",
		details: "Weekly debates in English.",
		announcement: {
			title: "Open Floor Debate",
			summary: "Pick a side, or just listen. The audience chooses the topic.",
			details: "Pick a side, or just listen. The audience chooses the topic at the start of the evening.\n\nNew speakers get a short practice round first.",
			date: "Wed 21 Jan",
			time: "17:30",
			location: "Main Hall",
		},
	},
	{
		id: 3,
		color: "#7E8CC4",
		image: photoImage,
		title: "Photo Club",
		description: "Walks, shoots and critiques.",
		details: "Bring any camera or phone.",
		announcement: {
			title: "Golden Hour Walk",
			summary: "An easy walk at sunset, with tips on shooting in low light.",
			details: "An easy walk at sunset, with tips on shooting in low light.\n\nWe share our favourite photos over a warm drink afterwards.",
			date: "Sat 24 Jan",
			time: "16:00",
			location: "North Gate",
		},
	},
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
