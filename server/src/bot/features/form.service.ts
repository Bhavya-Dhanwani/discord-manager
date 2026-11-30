// Importing modules
import {
    ActionRowBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, Guild, GuildMember, MessageFlags, ModalSubmitInteraction, PermissionFlagsBits,
} from "discord.js";
import { answerStore } from "./form.export.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import BotError from "../core/errors.js";
import card from "../core/reply.js";
import requirePermission from "../core/require.js";
import picture from "../../shared/utils/picture.util.js";
import safeRoles from "./safe.roles.js";
import { Answer, answersOf, modal, pagesOf, panel, reasonModal, resultCard, reviewButtons } from "./form.cards.js";
import type { Form } from "../../shared/schemas/forms.schema.js";

// how long someone has between the pages of a long form
const KEEP_MS = 15 * 60_000;

interface Draft {
    answers: Answer[];
    files: { attachment: string; name: string }[];
    // what was written on a page that has to be corrected
    typed?: Record<string, string>;
    until: number;
}

/** Forms built in the dashboard: posted in a form channel, filled in through pop-ups, reviewed by staff. */
class FormService {
    // answers of earlier pages, waiting for the rest
    private drafts = new Map<string, Draft>();

    constructor(private botId: string) {}

    private async find(guildId: string, formId: string) {
        const form = (await configStore.get(this.botId, guildId)).forms.list.find((item) => item.id === formId);
        if (!form) throw new BotError("This form no longer exists.");
        return form;
    }

    // posts the form in its channel, or updates the message posted before
    async post(guild: Guild, formId: string) {
        const form = await this.find(guild.id, formId);
        const channel = guild.channels.cache.get(form.channelId);
        if (!channel?.isTextBased()) throw new BotError("Choose the form channel and save first.");
        if (!guild.channels.cache.has(form.resultsChannelId)) throw new BotError("Choose where the answers go and save first.");

        const [image, thumbnail] = await Promise.all([
            picture(this.botId, guild.id, form.image, "form-image"),
            picture(this.botId, guild.id, form.thumbnail, "form-thumbnail"),
        ]);
        const body = panel(form, image, thumbnail);
        const old = form.messageId && await channel.messages.edit(form.messageId, { ...body, attachments: [] }).then(() => form.messageId, () => "");
        const messageId = old || (await channel.send(body)).id;

        if (form.lockChannel && "permissionOverwrites" in channel) {
            await channel.permissionOverwrites.edit(guild.client.user.id, { ViewChannel: true, SendMessages: true, EmbedLinks: true, AttachFiles: true })
                .then(() => channel.permissionOverwrites.edit(guild.roles.everyone.id, { SendMessages: false, CreatePublicThreads: false, CreatePrivateThreads: false }))
                .catch(() => { throw new BotError("The form is posted, but I could not make the channel read-only. Check my permissions there."); });
        }
        const { forms } = await configStore.get(this.botId, guild.id);
        await configStore.update(this.botId, guild.id, { forms: { list: forms.list.map((item) => (item.id === formId ? { ...item, messageId } : item)) } });
        await logEvent(this.botId, guild, "dashboard", `Posted the form "${form.name}" in <#${channel.id}>.`);
        return old ? "Form updated" : "Form posted";
    }

    // whether this member may fill the form in right now
    private async check(form: Form, member: GuildMember) {
        if (!form.open) throw new BotError("This form is closed.");
        if (form.allowedRoleIds.length && !form.allowedRoleIds.some((id) => member.roles.cache.has(id))) {
            throw new BotError("This form is only for some roles.");
        }
        if (form.once && await (await answerStore(this.botId)).exists({ botId: this.botId, guildId: member.guild.id, formId: form.id, userId: member.id })) {
            throw new BotError("You have already answered this form.");
        }
    }

    // the buttons that open a pop-up; it has to be the first answer, so nothing is deferred before it
    async open(interaction: ButtonInteraction<"cached">) {
        const [, action, formId, page] = interaction.customId.split(":");
        const form = await this.find(interaction.guildId, formId);
        await this.check(form, interaction.member);
        const next = action === "next" ? Number(page) : 0;
        if (next && !this.drafts.has(`${formId}:${interaction.user.id}`)) throw new BotError("That took too long. Start the form again.");
        await interaction.showModal(modal(form, next, this.drafts.get(`${formId}:${interaction.user.id}`)?.typed));
    }

    // one page sent: keeps it, then asks for the next page or finishes the form
    async onPage(interaction: ModalSubmitInteraction<"cached">) {
        const [, , formId, number] = interaction.customId.split(":");
        const page = Number(number);
        const form = await this.find(interaction.guildId, formId);
        await this.check(form, interaction.member);

        const now = Date.now();
        for (const [key, draft] of this.drafts) if (draft.until < now) this.drafts.delete(key);
        const key = `${formId}:${interaction.user.id}`;
        const before = page ? this.drafts.get(key) : { answers: [], files: [] };
        if (!before) throw new BotError("That took too long. Start the form again.");

        const again = (label: string, at: number) => new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`form:next:${formId}:${at}`).setLabel(label).setStyle(ButtonStyle.Primary));
        const found = answersOf(form, page, interaction.fields);
        if (found.problems.length) {
            // earlier pages are kept, and the same page opens again with their writing in it
            this.drafts.set(key, { ...before, typed: found.typed, until: now + KEEP_MS });
            return { ...card(found.problems.join("\n"), "error"), components: [again("Correct it", page)] };
        }
        const draft = { answers: [...before.answers.slice(0, page * 5), ...found.answers], files: [...before.files, ...found.files], until: now + KEEP_MS };
        if (page + 1 < pagesOf(form)) {
            this.drafts.set(key, draft);
            return { ...card(`Page ${page + 1} of ${pagesOf(form)} saved.`), components: [again("Continue", page + 1)] };
        }
        this.drafts.delete(key);
        return card(await this.finish(form, interaction.member, draft));
    }

    private async finish(form: Form, member: GuildMember, { answers, files }: Draft) {
        const { guild } = member;
        const channel = guild.channels.cache.get(form.resultsChannelId);
        if (!channel?.isTextBased()) throw new BotError("This form has nowhere to send answers. Tell the staff.");
        const status = form.review ? "waiting" : "sent";
        const answered = await answerStore(this.botId);
        const response = await answered.create({ botId: this.botId, guildId: guild.id, formId: form.id, userId: member.id, userName: member.user.tag, answers, status });
        try {
            const message = await channel.send({
                embeds: [resultCard(form, member.id, answers, status)],
                components: form.review ? [reviewButtons(form, response.id)] : [],
                files, allowedMentions: { parse: [] },
            });
            await answered.updateOne({ _id: response._id }, { messageUrl: message.url ?? "" });
        } catch (error) {
            // answers nobody can see would block a second try, so they are not kept
            await response.deleteOne();
            throw error;
        }
        const note = !form.review && form.giveRoleId ? await this.give(member, form) : "";
        await logEvent(this.botId, guild, "members", `${member.user.tag} answered the form "${form.name}".`);
        return `${form.thanks || "Your answers were sent."}${note}`;
    }

    private async give(member: GuildMember, form: Form) {
        const [roleId] = safeRoles(member.guild, [form.giveRoleId]);
        const done = roleId && await member.roles.add(roleId, `Form: ${form.name}`).then(() => true, () => false);
        return done ? `\nYou got <@&${roleId}>.` : "\nI could not give you the role. Tell the staff.";
    }

    // the answers being decided, once it is sure this person may decide them
    private async reviewable(interaction: ButtonInteraction<"cached"> | ModalSubmitInteraction<"cached">, id: string) {
        const waiting = await (await answerStore(this.botId)).findOne({ _id: id, botId: this.botId, guildId: interaction.guildId });
        if (!waiting) throw new BotError("These answers were deleted.");
        const form = await this.find(interaction.guildId, waiting.formId!);
        const { member } = interaction;
        if (!form.reviewing.reviewerRoleIds.some((role) => member.roles.cache.has(role))) await requirePermission(this.botId, member, "forms.review");
        if (waiting.userId === interaction.user.id && !member.permissions.has(PermissionFlagsBits.Administrator)) {
            throw new BotError("Someone else has to review your own answers.");
        }
        if (waiting.status !== "waiting") throw new BotError("This was already decided.");
        return form;
    }

    // approve and reject, on the card in the results channel; asks why first where the form wants that
    async onButton(interaction: ButtonInteraction<"cached">) {
        const [, action, id] = interaction.customId.split(":");
        const form = await this.reviewable(interaction, id);
        const { askReason } = form.reviewing;
        if (askReason === "always" || (askReason === "reject" && action === "reject")) {
            await interaction.showModal(reasonModal(action, id));
            return null;
        }
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        return this.decide(interaction, form, action, id, "");
    }

    // the reason was written
    async onReason(interaction: ModalSubmitInteraction<"cached">) {
        const [, , action, id] = interaction.customId.split(":");
        const form = await this.reviewable(interaction, id);
        return this.decide(interaction, form, action, id, interaction.fields.getTextInputValue("reason").trim());
    }

    private async decide(interaction: ButtonInteraction<"cached"> | ModalSubmitInteraction<"cached">, form: Form, action: string, id: string, reason: string) {
        const status = action === "approve" ? "approved" : "rejected";
        const where = { _id: id, botId: this.botId, guildId: interaction.guildId };
        // only the first decision counts, however many press at once
        const response = await (await answerStore(this.botId)).findOneAndUpdate({ ...where, status: "waiting" }, { status, reason, reviewer: interaction.user.id }, { returnDocument: "after" });
        if (!response) throw new BotError("This was already decided.");

        const { guild } = interaction;
        const rules = form.reviewing;
        const userId = response.userId!;
        const member = await guild.members.fetch(userId).catch(() => null);
        const problems: string[] = [];
        if (member) {
            const give = status === "approved" ? form.giveRoleId : rules.rejectRoleId;
            if (give && (await this.give(member, { ...form, giveRoleId: give })).includes("could not")) problems.push("I could not give them the role.");
            const [take] = status === "approved" ? safeRoles(guild, [rules.removeRoleId]) : [];
            if (status === "approved" && rules.removeRoleId && !(take && await member.roles.remove(take, `Form: ${form.name}`).then(() => true, () => false))) {
                problems.push("I could not remove the old role.");
            }
        }
        const fill = (text: string) => text.replaceAll("{form}", form.name).replaceAll("{server}", guild.name).replaceAll("{user}", `<@${userId}>`).replaceAll("{reason}", () => reason);
        const answers = response.answers.map((item) => ({ label: item.label ?? "", value: item.value ?? "" }));
        await interaction.message?.edit({ embeds: [resultCard(form, userId, answers, status, interaction.user.id, reason)], components: [] }).catch(() => {});
        if (rules.notify && member) {
            const message = fill(status === "approved" ? rules.approveMessage : rules.rejectMessage);
            const why = reason ? `\nReason: ${reason}` : "";
            if (message || why) await member.send({ content: `${message}${why}`.slice(0, 2000), allowedMentions: { parse: [] } }).catch(() => problems.push("Their private messages are closed."));
        }
        if (status === "approved" && rules.announceChannelId && rules.announceMessage) {
            const channel = guild.channels.cache.get(rules.announceChannelId);
            const sent = channel?.isTextBased() && await channel.send({ content: fill(rules.announceMessage).slice(0, 2000), allowedMentions: { users: [userId] } }).then(() => true, () => false);
            if (!sent) problems.push("I could not post the announcement.");
        }
        await logEvent(this.botId, guild, "members", `${interaction.user.tag} ${status} the answers of ${response.userName} to "${form.name}".`);
        return [`Marked as ${status}.`, ...problems].join(" ");
    }
}

export default FormService;
