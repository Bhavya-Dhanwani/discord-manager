// Importing modules
import BadRequest from "../../shared/errors/BadRequest.error.js";

// an expected failure whose message is shown to the Discord user or dashboard user as is
class BotError extends BadRequest {}

export default BotError;
