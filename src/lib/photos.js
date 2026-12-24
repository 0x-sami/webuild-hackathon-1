const MAX_FILE_BYTES = 25 * 1024 * 1024;
const QUALITY = 0.86;

const toBlob = (canvas, type) => new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));

// Shrinks an uploaded picture so it is quick to draw and small to store. `square` crops the middle.
export async function preparePhoto(file, { max = 1600, square = false } = {})
{
	if (file.size > MAX_FILE_BYTES) throw new Error("That photo is over 25 MB. Try a smaller one.");

	let bitmap;
	try
	{
		bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
	}
	catch
	{
		throw new Error("That file can't be opened as a photo. Try a JPG, PNG or WebP.");
	}

	const side = Math.min(bitmap.width, bitmap.height);
	const from = square
		? { x: (bitmap.width - side) / 2, y: (bitmap.height - side) / 2, width: side, height: side }
		: { x: 0, y: 0, width: bitmap.width, height: bitmap.height };
	const scale = Math.min(1, max / Math.max(from.width, from.height));
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(1, Math.round(from.width * scale));
	canvas.height = Math.max(1, Math.round(from.height * scale));
	canvas.getContext("2d").drawImage(bitmap, from.x, from.y, from.width, from.height, 0, 0, canvas.width, canvas.height);
	bitmap.close();

	const webp = await toBlob(canvas, "image/webp");
	// Browsers that cannot write WebP return a much larger PNG instead.
	const photo = webp?.type === "image/webp" ? webp : await toBlob(canvas, "image/jpeg");
	if (!photo) throw new Error("That photo couldn't be prepared. Try another one.");
	return photo;
}

const urls = new WeakMap();

// Photos are blobs, except the ones on the server, which are paths.
export function photoUrl(blob)
{
	if (typeof blob === "string") return `${import.meta.env.BASE_URL}${blob}`;
	if (!urls.has(blob)) urls.set(blob, URL.createObjectURL(blob));
	return urls.get(blob);
}

export const photoBlob = async (photo) => (typeof photo === "string" ? (await fetch(photoUrl(photo))).blob() : photo);
