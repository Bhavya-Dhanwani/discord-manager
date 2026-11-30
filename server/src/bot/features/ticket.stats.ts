// Importing modules
import Ticket from "../../shared/models/ticket.model.js";

export interface StaffStat {
    userId: string;
    name: string;
    claimed: number;
    finished: number;
    open: number;
    rating: number | null;
    reviews: number;
}

// every staff member's ticket work; a transferred ticket counts for whoever holds it last
function staffBoard(botId: string, guildId: string, limit = 50) {
    return Ticket.aggregate<StaffStat>([
        { $match: { botId, guildId, assigneeId: { $nin: ["", null] } } },
        {
            $group: {
                _id: "$assigneeId",
                name: { $last: "$assigneeName" },
                claimed: { $sum: 1 },
                finished: { $sum: { $cond: [{ $eq: ["$status", "open"] }, 0, 1] } },
                open: { $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] } },
                rating: { $avg: "$rating" },
                reviews: { $sum: { $cond: [{ $gt: ["$rating", 0] }, 1, 0] } },
            },
        },
        { $sort: { claimed: -1, rating: -1, _id: 1 } },
        { $limit: limit },
        { $project: { _id: 0, userId: "$_id", name: 1, claimed: 1, finished: 1, open: 1, rating: 1, reviews: 1 } },
    ]);
}

export default staffBoard;
