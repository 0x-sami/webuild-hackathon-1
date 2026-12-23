// The chat for everyone, shown above the clubs' own communities.
export const GENERAL = { room: "global", name: "General", about: "Everyone on ClubHub, about anything.", seed: "#8A8A80" };

// The clubs' communities, in the order they are listed. `banner` is a file in public/; until it exists
// the card shows the name on the club's colour. `room` is where the messages are kept ("community:" and
// then letters, digits or dashes), so never change it later.
export const CLUBS = [
	{ room: "community:cataleet", name: "Cataleet", banner: "communities/cataleet.webp", seed: "#D4709B" },
	{ room: "community:wedesign", name: "WeDesign", banner: "communities/wedesign.webp", seed: "#E8825A" },
	{ room: "community:akasec", name: "Akasec", banner: "communities/akasec.webp", seed: "#4FA47A" },
	{ room: "community:cp-z3r0", name: "CP-Z3R0", banner: "communities/cp-z3r0.webp", seed: "#4F9BC4" },
	{ room: "community:1337rc", name: "1337RC", banner: "communities/1337rc.webp", seed: "#C99A2E" },
	{ room: "community:webuild", name: "WeBuild", banner: "communities/webuild.webp", seed: "#6C6BD0" },
];
