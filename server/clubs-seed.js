// What a new server starts with. After the first change by an admin, `clubs.json` in the data folder is
// used instead. Banners and photos without a folder are files in public/.
const CLUBS = [
  ["webuild", "Deployment Hub", "WeBuild", "#6C6BD0"],
  ["cataleet", "Gaming Lounge", "Cataleet", "#D4709B"],
  ["akasec", "Heckers", "Akasec", "#4FA47A"],
  ["cp-z3r0", "Leets", "CP-Z3R0", "#4F9BC4"],
  ["1337rc", "Terminators", "1337RC", "#C99A2E"],
  ["wedesign", "Frontend", "WeDesign", "#E8825A"],
];

// Every club has its own admin login. To add a club, add a line above; `clubs.json` needs its community too.
export const CLUB_NAMES = CLUBS.map(([, , club]) => club);

const poster = (id, createdAt, seed, club, event, art) => ({
  id,
  createdAt,
  seed,
  font: null,
  club: { name: club, description: "", about: "" },
  event: { title: "", summary: "", details: "", start: "", location: "", ...event },
  art: { kind: "photo", drawing: "robot", photo: null, shape: "full", x: 50, y: 50, zoom: 1, ...art },
  hosts: [],
});

export const seed = () => ({
  clubs: CLUBS.map(([slug, name, club, color]) => ({
    room: `community:${slug}`,
    name,
    club,
    seed: color,
    banner: `${club}_Banner.png`,
    logo: club === "1337RC",
  })),
  posters: [
    poster("cataleet-game-night", 2, "#1F7F86", "Cataleet",
      { title: "Game Night", summary: "Board games, cards, dice and popcorn." },
      { photo: "Cataleet_Poster.png", y: 20 }),
    poster("webuild-hackathon", 1, "#9CCB1E", "WeBuild",
      {
        title: "weBuild hackathon",
        summary: "The problem-to-product hackathon. Build what matters.",
        details: "Discover, validate, build and pitch, in teams of 1 to 4.",
        start: "2026-12-21",
        location: "1337 Khouribga Campus",
      },
      { photo: "WeBuild_Poster.png", y: 32 }),
  ],
  requests: [],
});
