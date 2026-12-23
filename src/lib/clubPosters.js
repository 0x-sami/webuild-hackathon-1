// Posters from the real clubs, the same for everyone. `photo` is a file in public/. A `start` can be a
// date and time, only a date, or empty while it isn't known yet, and so can `location`.
export const CLUB_POSTERS = [
	{
		id: "cataleet-game-night",
		official: true,
		createdAt: 2,
		seed: "#1F7F86",
		club: { name: "Cataleet", description: "", about: "" },
		event: { title: "Game Night", summary: "Board games, cards, dice and popcorn.", details: "", start: "", location: "" },
		art: { kind: "photo", photo: "Cataleet_Poster.png", shape: "full", x: 50, y: 20, zoom: 1 },
		hosts: [],
	},
	{
		id: "webuild-hackathon",
		official: true,
		createdAt: 1,
		seed: "#9CCB1E",
		club: { name: "WeBuild", description: "", about: "" },
		event: { title: "weBuild hackathon", summary: "The problem-to-product hackathon. Build what matters.", details: "Discover, validate, build and pitch, in teams of 1 to 4.", start: "2026-12-21", location: "1337 Khouribga Campus" },
		art: { kind: "photo", photo: "WeBuild_Poster.png", shape: "full", x: 50, y: 32, zoom: 1 },
		hosts: [],
	},
];
