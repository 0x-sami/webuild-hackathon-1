import { useLayoutEffect, useRef, useState } from "react";
import { fontOf, fontStyle } from "../lib/fonts";

const PIXELS_PER_SECOND = 70;

// A one-line title. Its size comes from the `title` class, so every poster matches whatever its font.
// A title too long for its row runs past like a departure board, and stops while pointed at.
function NoticeTitle({ text, fontId, as: Tag = "h2", className = "" })
{
	const row = useRef(null);
	const words = useRef(null);
	const [loop, setLoop] = useState(null);

	useLayoutEffect(() =>
	{
		const update = () =>
		{
			const width = words.current.offsetWidth;
			setLoop(width > row.current.clientWidth + 1 ? width : null);
		};
		const observer = new ResizeObserver(update);
		observer.observe(row.current);
		observer.observe(words.current);
		return () => observer.disconnect();
	}, []);

	return (
		<Tag ref={row} className={`title-row ${loop ? "title-long" : ""} ${className}`}>
			<span className="title-track" style={{ ...fontStyle(fontId), "--lift": `${fontOf(fontId).lift}em`, "--time": loop ? `${(loop / PIXELS_PER_SECOND + 3).toFixed(1)}s` : undefined }}>
				<span ref={words} className="title-words">{text}</span>
				{loop && <span className="title-words title-again" aria-hidden="true">{text}</span>}
			</span>
		</Tag>
	);
}

export default NoticeTitle;
