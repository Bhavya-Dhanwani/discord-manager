// Importing modules
import User from "../../../shared/models/user.model.js";

// whether the account with this id uses this email, ignoring capitals
async function isEmailOf(userId: string, email: string) {
    const user = await User.findById(userId).select("email").lean();
    return user?.email.toLowerCase() === email.toLowerCase();
}

export default { isEmailOf };
