// The chat for everyone, shown above the clubs' own communities.
export const GENERAL = { room: "global", name: "General", about: "Everyone on ClubHub, about anything.", seed: "#8A8A80" };

// The clubs' communities, in the order they are listed. `banner` is a file in public/; until it exists
// the card shows the club's name on its colour. `logo` is for a
// see-through banner with light lettering: it is shown whole, on black. `room` is where the messages are kept ("community:" and
// then letters, digits or dashes), so never change it later.
export const CLUBS = [
	{ room: "community:cataleet", name: "Gaming Lounge", club: "Cataleet", banner: "Cataleet_Banner.png", seed: "#D4709B" },
	{ room: "community:wedesign", name: "Frontend", club: "WeDesign", banner: "WeDesign_Banner.png", seed: "#E8825A" },
	{ room: "community:akasec", name: "Heckers", club: "Akasec", banner: "Akasec_Banner.png", seed: "#4FA47A" },
	{ room: "community:cp-z3r0", name: "Leets", club: "CP-Z3R0", banner: "CP-Z3R0_Banner.png", seed: "#4F9BC4" },
	{ room: "community:1337rc", name: "Terminators", club: "1337RC", banner: "1337RC_Banner.png", logo: true, seed: "#C99A2E" },
	{ room: "community:webuild", name: "Deployment Hub", club: "WeBuild", banner: "WeBuild_Banner.png", seed: "#6C6BD0" },
];
