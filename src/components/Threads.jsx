import { useState } from "react";
import { Heart } from "lucide-react";
import { useAccount } from "../lib/account";
import { ago, deleteMessage, likeMessage } from "../lib/community";
import Composer from "./Composer";
import PersonAvatar from "./PersonAvatar";

const SMALL = "-my-1 h-9 px-1.5 font-semibold hover:text-(--ink) hover:underline underline-offset-4";

function Comment({ message, me, onReply, onError, small = false })
{
	const liked = message.likes.includes(me.id);
	const attempt = (task) => task().catch((error) => onError(error.message));

	return (
		<div className="flex gap-3">
			<PersonAvatar person={message} className={small ? "size-8 text-[0.6875rem]" : "size-10 text-xs"} />
			<div className="min-w-0 flex-1">
				<p className="text-sm"><b className="font-semibold">{message.name}</b>{message.fullName && ` ${message.fullName}`} <span className="text-(--soft-ink)">{ago(message.at)}</span></p>
				<p className="leading-snug whitespace-pre-line wrap-anywhere">{message.text}</p>
				<div className="mt-1 -ml-1.5 flex text-sm text-(--soft-ink)">
					<button type="button" onClick={() => onReply(message)} aria-label={`Reply to ${message.name}`} className={SMALL}>Reply</button>
					{message.author === me.id && <button type="button" onClick={() => attempt(() => deleteMessage(message.id))} className={SMALL}>Delete</button>}
				</div>
			</div>
			<button
				type="button"
				onClick={() => attempt(() => likeMessage(message.id, !liked))}
				aria-label={`Like the comment from ${message.name}`}
				aria-pressed={liked}
				className="press -mr-2 flex h-12 w-10 shrink-0 flex-col items-center justify-center text-sm tabular-nums"
			>
				<Heart size={18} aria-hidden="true" className={liked ? "fill-(--accent) text-(--accent)" : ""} />
				{message.likes.length > 0 && message.likes.length}
			</button>
		</div>
	);
}

// The comments under a poster or a club idea: newest first, with replies folded away until asked for.
function Threads({ room, live, hint = "Ask a question, or say you're coming." })
{
	const { user: me } = useAccount();
	const [replyTo, setReplyTo] = useState(null);
	const [open, setOpen] = useState([]);
	const [error, setError] = useState(null);
	const comments = live.messages.filter((message) => !message.parent).reverse();
	const repliesTo = (id) => live.messages.filter((message) => message.parent === id);
	const toggle = (id) => setOpen((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));
	const answering = live.messages.find(({ id }) => id === replyTo) ?? null;

	const reply = (message) => setReplyTo(message.id);

	return (
		<>
			<div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-4">
				{live.status === "offline" && <p role="status" className="mb-4 rounded-xl bg-(--surface-high) px-3 py-2 text-sm font-semibold">Can't reach the community. Trying again…</p>}
				{live.status === "live" && comments.length === 0 && (
					<p className="m-auto max-w-56 text-center text-(--soft-ink)"><b className="block text-lg font-semibold text-(--ink)">No comments yet</b>{hint}</p>
				)}
				<ul className="flex flex-col gap-4">
					{comments.map((comment) =>
					{
						const replies = repliesTo(comment.id);
						const shown = open.includes(comment.id);
						return (
							<li key={comment.id}>
								<Comment message={comment} me={me} onReply={reply} onError={setError} />
								{replies.length > 0 && (
									<div className="ml-5 border-l border-(--line) pl-4">
										<button type="button" onClick={() => toggle(comment.id)} aria-expanded={shown} className="h-9 text-sm font-semibold underline-offset-4 hover:underline">
											{shown ? "Hide replies" : `View ${replies.length} ${replies.length === 1 ? "reply" : "replies"}`}
										</button>
										{shown && (
											<ul className="flex flex-col gap-3 pt-2">
												{replies.map((message) => <li key={message.id}><Comment small message={message} me={me} onReply={reply} onError={setError} /></li>)}
											</ul>
										)}
									</div>
								)}
							</li>
						);
					})}
				</ul>
			</div>
			<div className="shrink-0 border-t border-(--line) p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
				{error && <p role="alert" className="mb-2 text-sm font-semibold text-(--error)">{error}</p>}
				<Composer
					room={room}
					placeholder={answering ? "Write a reply" : "Add a comment"}
					replyTo={answering}
					onCancelReply={() => setReplyTo(null)}
					onSent={(message) =>
					{
						setError(null);
						setReplyTo(null);
						if (message.parent) setOpen((ids) => [...ids, message.parent]);
					}}
				/>
			</div>
		</>
	);
}

export default Threads;
