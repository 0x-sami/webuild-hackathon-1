// Frames for the picture on a poster, borrowed from signs. `full` fills the card; the others sit in the
// middle of it.
export const SHAPES = [
	{ id: "full", label: "Fill the card", style: {} },
	{ id: "square", label: "Square", style: { clipPath: "inset(6%)" } },
	{ id: "circle", label: "Circle", style: { borderRadius: "50%" } },
	{ id: "octagon", label: "Octagon", style: { clipPath: "polygon(29.3% 0, 70.7% 0, 100% 29.3%, 100% 70.7%, 70.7% 100%, 29.3% 100%, 0 70.7%, 0 29.3%)" } },
	{ id: "diamond", label: "Diamond", style: { clipPath: "polygon(50% 0, 100% 50%, 50% 100%, 0 50%)" } },
	{ id: "arch", label: "Arch", style: { borderRadius: "50% 50% 0 0" } },
];

// Posters made before the sign shapes existed.
const RENAMED = { cookie: "octagon", flower: "octagon", clover: "diamond" };

export const shapeId = (id) => RENAMED[id] ?? id;
export const shapeStyle = (id) => (SHAPES.find((shape) => shape.id === shapeId(id)) ?? SHAPES[0]).style;
