import { askLea } from "./assistantApi";
import DynamicIsland from "./components/DynamicIsland";

function App()
{
	return (
		<DynamicIsland onSend={async (messages) => askLea(messages)} />
	)
}

export default App;