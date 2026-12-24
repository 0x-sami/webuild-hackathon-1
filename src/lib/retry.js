// How long to wait before the second and third try, when the service answers but fails.
const DELAYS = [1000, 3000];
// After this long, saying that it failed is better than another wait.
const GIVE_UP_MS = 45_000;
// Without a connection there is no limit: it is tried this often at most, and as soon as the browser is back online.
const LONGEST_WAIT_MS = 5000;

const wait = (ms, signal, network) => new Promise((resolve, reject) =>
{
	const settle = (done) => () =>
	{
		clearTimeout(timer);
		signal?.removeEventListener("abort", stop);
		network?.removeEventListener("online", go);
		done();
	};
	const go = settle(resolve);
	const stop = settle(() => reject(signal.reason));
	const timer = setTimeout(go, ms);
	signal?.addEventListener("abort", stop);
	network?.addEventListener("online", go);
});

// Runs `attempt` again when it fails with an error marked `temporary`; anything else would only fail the same way.
// Errors also marked `connection` are tried until one gets through or `signal` stops it. `onRetry` hears which it is.
export async function withRetry(attempt, { signal, onRetry, delays = DELAYS, longest = LONGEST_WAIT_MS, now = Date.now, network = globalThis.window } = {})
{
	let startedAt = now();
	let tries = 0;
	let lost = 0;
	for (;;)
	{
		try { return await attempt(); }
		catch (error)
		{
			if (!error.temporary || signal?.aborted) throw error;
			if (error.connection)
			{
				onRetry?.("connection");
				await wait(Math.min(1000 * 2 ** lost++, longest), signal, network);
				// Back online, the service gets all its tries again.
				tries = 0;
				startedAt = now();
				continue;
			}
			if (tries >= delays.length || now() - startedAt > GIVE_UP_MS) throw error;
			onRetry?.("service");
			await wait(delays[tries++], signal);
		}
	}
}
