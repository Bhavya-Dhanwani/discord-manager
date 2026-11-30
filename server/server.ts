import createApp from "./src/app.js";
import connectDB from "./src/shared/config/db.config.js";
import env from "./src/shared/config/env.config.js";
import logger from "./src/shared/config/logger.config.js";
import botManager from "./src/bot/bot.manager.js";

async function startServer() {
	const app = createApp();

	await connectDB();

	app.listen(env.PORT, () => {
		logger.info(`Server is running on port ${env.PORT}`);
	});

	await botManager.startAll();

	// disconnecting bots cleanly when the host stops the process
	for (const signal of ["SIGINT", "SIGTERM"]) {
		process.once(signal, () => {
			botManager.stopAll().finally(() => process.exit(0));
		});
	}
}

// one bot's stray failure must not take every other bot down
process.on("unhandledRejection", (error) => logger.error(error, "Unhandled rejection"));

startServer();
