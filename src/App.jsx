import { sendAssistantMessage } from "./assistantApi";
import DynamicIsland from "./components/DynamicIsland";
import HomePage from "./components/HomePage";
import NavSheet from "./components/NavSheet";

function App()
{
	return (
		<div className="flex h-dvh items-center justify-center">
			<main className="h-full w-full max-w-[430px] overflow-hidden bg-[#F4F5F1] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] framed:h-[min(100dvh-3rem,932px)] framed:rounded-[44px] framed:shadow-2xl framed:ring-1 framed:ring-black/10">
				<div className="relative h-full">
					<NavSheet>
						<HomePage />
					</NavSheet>
					<DynamicIsland onSend={sendAssistantMessage} />
				</div>
			</main>
		</div>
	)
}

export default App;
