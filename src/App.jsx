import { sendAssistantMessage } from "./assistantApi";
import ClubsPage from "./components/ClubsPage";
import DynamicIsland from "./components/DynamicIsland";

function App()
{
	return (
		<div className="flex h-dvh items-center justify-center">
			<main className="h-full w-full max-w-[430px] overflow-hidden bg-[#F4F5F1] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] framed:h-[min(100dvh-3rem,932px)] framed:rounded-[44px] framed:shadow-2xl framed:ring-1 framed:ring-black/10">
				<div className="relative h-full">
					<div className="isolate h-full">
						<ClubsPage />
					</div>
					<DynamicIsland onSend={sendAssistantMessage} />
				</div>
			</main>
		</div>
	)
}

export default App;
