import { reducedMotion } from "../lib/motion";
import { useEffect, useLayoutEffect, useState } from "react";
import Markdown from "react-markdown";

const CHARS_PER_SECOND = 90;
const MAX_REVEAL_SECONDS = 5;

// Rehype plugin: keeps the first `limit` characters of the rendered text. Cutting after
// Markdown is parsed means unfinished syntax such as "**bo" is never shown.
function truncate(limit)
{
	return (tree) =>
	{
		let left = limit;
		const visit = (node) =>
		{
			node.children = node.children.filter((child) =>
			{
				if (left <= 0) return false;
				if (child.children) visit(child);
				else if (typeof child.value === "string")
				{
					child.value = child.value.slice(0, left);
					left -= child.value.length;
				}
				return true;
			});
		};
		visit(tree);
	};
}

// Counts up from 0 to `length` at typing speed; long replies speed up to stay within the limit.
function useReveal(length)
{
	const [shown, setShown] = useState(() =>
		reducedMotion() ? length : 0);

	useEffect(() =>
	{
		if (reducedMotion()) return;
		const speed = Math.max(CHARS_PER_SECOND, length / MAX_REVEAL_SECONDS);
		const start = performance.now();
		const timer = setInterval(() =>
		{
			const next = Math.min(length, Math.ceil((performance.now() - start) / 1000 * speed));
			setShown(next);
			if (next === length) clearInterval(timer);
		}, 33);
		return () => clearInterval(timer);
	}, [length]);

	return shown;
}

const HEADING = ({ children }) => <h3 className="font-semibold">{children}</h3>;

const COMPONENTS =
{
	h1: HEADING,
	h2: HEADING,
	h3: HEADING,
	h4: HEADING,
	h5: HEADING,
	h6: HEADING,
	p: ({ children }) => <p className="whitespace-pre-wrap">{children}</p>,
	ul: ({ children }) => <ul className="list-disc space-y-1 pl-5">{children}</ul>,
	ol: ({ children, start }) => <ol start={start} className="list-decimal space-y-1 pl-5">{children}</ol>,
	a: ({ children, href }) => (
		<a href={href} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-4">{children}</a>
	),
	blockquote: ({ children }) => <blockquote className="border-l border-(--accent)/40 pl-3">{children}</blockquote>,
	pre: ({ children }) => <pre className="overflow-x-auto rounded-xl bg-(--surface) p-3 text-sm">{children}</pre>,
};

function LeaLogo()
{
	return (
		<svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden="true">
			<circle cx="16" cy="16" r="16" fill="var(--bg)" />
			<path d="M16 7a9 9 0 1 1-4.6 16.7L7.5 24.7l1-3.7A9 9 0 0 1 16 7Z" fill="var(--accent)" />
			<path d="M16 10.5c.6 3.4 2.1 4.9 5.5 5.5-3.4.6-4.9 2.1-5.5 5.5-.6-3.4-2.1-4.9-5.5-5.5 3.4-.6 4.9-2.1 5.5-5.5Z" fill="var(--bg)" />
		</svg>
	);
}

const BUBBLE = "flex max-w-[85%] shrink-0 flex-col gap-2 self-start rounded-3xl bg-(--surface-high) px-4 py-3 wrap-anywhere";

export function TypingBubble({ retrying })
{
	return (
		<div role="status" aria-label="Lea is typing" className={BUBBLE}>
			<div className="typing-indicator">
				<span /><span /><span />
			</div>
			{retrying && <p className="text-sm text-(--soft-ink)">{retrying === "connection" ? "No connection. Lea will answer when it's back." : "That didn't work. Trying again…"}</p>}
		</div>
	);
}

// `children` (such as cards) appear once the text is fully shown; `onGrow` runs whenever the message gets taller.
function AssistantMessage({ text, onGrow, children })
{
	const shown = useReveal(text.length);
	const done = shown >= text.length;

	useLayoutEffect(() => onGrow(), [shown, onGrow]);

	return (
		<>
			<div className={BUBBLE}>
				<div className="flex items-center gap-2 text-sm font-semibold">
					<LeaLogo />
					Lea
				</div>
				<Markdown
					components={COMPONENTS}
					disallowedElements={["img"]}
					rehypePlugins={done ? [] : [[truncate, shown]]}
				>
					{text}
				</Markdown>
			</div>
			{done && children}
		</>
	);
}

export default AssistantMessage;
