// Importing modules
import card from "../core/reply.js";
import configStore from "../core/config.store.js";
import { answerStore, markExported, resultReport, ResultFormat } from "../features/form.export.js";
import BotError from "../core/errors.js";
import toAccessMember from "../core/member.js";
import { hasPermission } from "../core/access.js";
import { Command, options } from "./command.js";

const choices = (...values: [name: string, value: string][]) => ({ choices: values.map(([name, value]) => ({ name, value })) });

const formCommands: Command[] = [
    {
        name: "form",
        description: "See and export form answers",
        subcommands: [
            {
                name: "list",
                description: "List this server's forms",
                permission: "forms.view",
                run: async ({ services, interaction }) => {
                    const { forms } = await configStore.get(services.botId, interaction.guildId);
                    return forms.list.map((form) => `• **${form.name}** in ${form.channelId ? `<#${form.channelId}>` : "no channel yet"}${form.open ? "" : " (closed)"}`).join("\n") || "There are no forms yet.";
                },
            },
            {
                name: "results",
                description: "Show or export the answers to a form",
                permission: "forms.view",
                options: [
                    options.text("form", "Form name, not needed if there is only one", false, { max_length: 45 }),
                    options.user("member", "Only this member's answers", false),
                    options.role("role", "Only answers from members with this role", false),
                    options.text("status", "Only answers with this status", false, choices(["Waiting", "waiting"], ["Approved", "approved"], ["Rejected", "rejected"], ["Sent without review", "sent"])),
                    options.number("days", "Only the last this many days", false, { min_value: 1, max_value: 3650 }),
                    options.number("recent", "Only this many of the newest", false, { min_value: 1, max_value: 2000 }),
                    options.text("format", "How to show them", false, choices(["Show here", "view"], ["Spreadsheet (CSV)", "csv"], ["Web page (HTML)", "html"])),
                    options.toggle("delete_after", "Delete the exported answers once you have the file", false),
                ],
                run: async ({ interaction, services, config }) => {
                    const given = interaction.options;
                    const format = (given.getString("format") ?? "view") as ResultFormat;
                    const remove = given.getBoolean("delete_after") ?? false;
                    if (remove) {
                        if (!hasPermission(toAccessMember(interaction.member), config, "forms.delete")) throw new BotError("You do not have permission to delete form answers.");
                        if (format === "view") throw new BotError("Choose CSV or HTML, so the answers are saved before they are deleted.");
                    }
                    const report = await resultReport(services.botId, interaction.guild, given.getString("form") ?? "", {
                        userId: given.getUser("member")?.id,
                        roleId: given.getRole("role")?.id,
                        status: given.getString("status") ?? undefined,
                        days: given.getInteger("days") ?? undefined,
                        recent: given.getInteger("recent") ?? undefined,
                    }, format);
                    const answer = { ...card(report.text, "extras"), files: report.files, allowedMentions: { parse: [] } };
                    if (!report.files.length) return answer;
                    // the file is delivered first; only then are the answers marked, and deleted if asked
                    await interaction.editReply(answer);
                    await markExported(services.botId, report.ids);
                    if (!remove) return { ...card(report.text, "extras") };
                    const { deletedCount } = await (await answerStore(services.botId)).deleteMany({ _id: { $in: report.ids }, botId: services.botId });
                    return { ...card(`${report.text}\nDeleted ${deletedCount} exported answer sheet(s). Keep the file.`, "extras") };
                },
            },
        ],
    },
];

export default formCommands;
