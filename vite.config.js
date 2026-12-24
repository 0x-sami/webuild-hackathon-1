import { defineConfig, loadEnv } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { createApp } from "./server/app.js"

// Runs the 42 login, the community and Lea inside `npm run dev`, on the app's own address.
function clubhubServer()
{
	return {
		name: "clubhub-server",
		apply: "serve",
		configureServer({ config, middlewares })
		{
			// Vite runs this again when the config or .env changes; the earlier one is replaced.
			globalThis.clubhubApp?.close();
			const app = globalThis.clubhubApp = createApp({ env: { ...process.env, ...loadEnv(config.mode, config.envDir, "") } });
			if (!app.configured) config.logger.warn("Only admins can log in yet: add FORTYTWO_UID and FORTYTWO_SECRET to .env.");
			middlewares.use(app.handle);
		},
	};
}

export default defineConfig({
	plugins: [react(), tailwindcss(), clubhubServer()],
	server: {
		fs: {
			// Vite can send any file in the project to the browser. These are its own exceptions, plus data/.
			deny: [".env", ".env.*", "*.{crt,pem,key,p12,pfx,cer,der}", ".npmrc", ".yarnrc.yml", "**/.git/**", "**/data/**"],
		},
	},
})
