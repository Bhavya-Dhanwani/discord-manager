// Importing modules
import {
    ActionRowBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, ChannelType, Guild, GuildMember, GuildTextBasedChannel, Message,
    MessageFlags, ModalBuilder, ModalSubmitInteraction, TextInputBuilder, TextInputStyle,
} from "discord.js";
import SlidingWindow from "../core/window.js";
import { bannerModal, cleanTags, ownerControls, profileCard, tagsModal } from "./profile.cards.js";
import Member from "../../shared/models/member.model.js";
import Case from "../../shared/models/case.model.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import logger from "../../shared/config/logger.config.js";
import BotError from "../core/errors.js";
import card from "../core/reply.js";
import safeRoles from "./safe.roles.js";
import type ChatService from "./chat.service.js";

const button = () => new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("profile:start").setLabel("Create my profile").setEmoji("🪪").setStyle(ButtonStyle.Primary));

/**
 * Member profiles: a short form, saved for the server and shown as a card.
 */
class IntroService {
    private presses = new SlidingWindow();

    constructor(private botId: string, private chats: ChatService) {}

    private async settings(guildId: string) {
        const { profiles } = await configStore.get(this.botId, guildId);
        return profiles;
    }

    private where(guildId: string, userId: string) {
        return { botId: this.botId, guildId, userId };
    }

    // a success message; verifying makes the profile, and the member is asked to fill it in
    async offer(member: GuildMember, text: string) {
        const { enabled } = await this.settings(member.guild.id);
        if (!enabled) return text;
        // a card that cannot be posted must not undo a verification
        await this.ensure(member).catch((error) => logger.warn({ err: error }, "Could not make a profile"));
        if (await Member.exists({ ...this.where(member.guild.id, member.id), "profile.0": { $exists: true } })) return text;
        return { ...card(`${text}\n\nYour profile is ready. Tell the server about yourself.`), components: [button()] };
    }

    // makes this member's profile if they have none, and posts its card
    async ensure(member: GuildMember) {
        if (member.user.bot || !(await this.settings(member.guild.id)).enabled) return;
        const where = this.where(member.guild.id, member.id);
        await Member.updateOne(where, { $setOnInsert: { name: member.displayName } }, { upsert: true });
        // only the call that marks it first goes on, so two at once post one card
        const fresh = await Member.updateOne({ ...where, profileAt: null }, { profileAt: new Date() });
        if (fresh.modifiedCount) await this.publish(member);
    }

    // posts a card for everyone already verified who has none, such as from before profiles were on
    async makeAll(guild: Guild) {
        const { profiles, community } = await configStore.get(this.botId, guild.id);
        if (!profiles.enabled || !guild.channels.cache.has(profiles.channelId)) throw new BotError("Turn profiles on and choose where cards are posted first.");
        if (!community.verifyRoleId) throw new BotError("Choose the verification role in the dashboard first.");

        let made = 0;
        let failed = 0;
        // one at a time, since Discord limits how fast posts can be made
        for (const member of (await guild.members.fetch()).values()) {
            if (member.user.bot || !member.roles.cache.has(community.verifyRoleId)) continue;
            const where = this.where(guild.id, member.id);
            if (await Member.exists({ ...where, $or: [{ hideProfile: true }, { profileMessageId: { $nin: [null, ""] } }] })) continue;
            await Member.updateOne(where, { $setOnInsert: { name: member.displayName } }, { upsert: true });
            await Member.updateOne({ ...where, profileAt: null }, { profileAt: new Date() });
            await this.publish(member).then(() => made++, (error) => {
                failed++;
                logger.warn({ err: error }, "Could not post a profile card");
            });
        }
        return `Made ${made} profile${made === 1 ? "" : "s"}.${failed ? ` ${failed} could not be posted; run this again.` : ""}`;
    }

    // where this member's card was posted, and the message itself
    private async posted(guild: Guild, doc: { profileChannelId: string; profileMessageId: string }) {
        if (!doc.profileMessageId) return null;
        const channel = await guild.channels.fetch(doc.profileChannelId).catch(() => null);
        if (!channel?.isTextBased()) return null;
        // a quiet forum post is closed by Discord, and has to be opened before editing
        if (channel.isThread() && channel.archived) await channel.setArchived(false).catch(() => {});
        const message = await channel.messages.fetch(doc.profileMessageId).catch(() => null);
        return message ? { channel, message } : null;
    }

    // creates or updates the one card a member has in the profiles channel or forum
    private async publish(member: GuildMember, banner?: { attachment: string; name: string } | null) {
        const { guild } = member;
        const config = await configStore.get(this.botId, guild.id);
        const doc = await Member.findOne(this.where(guild.id, member.id));
        if (!doc || doc.hideProfile) return;
        const home = guild.channels.cache.get(config.profiles.channelId);
        const found = await this.posted(guild, doc);
        const old = found && home && (found.channel.id === home.id || (found.channel.isThread() && found.channel.parentId === home.id)) ? found : null;
        if (!home) return;

        // an earlier banner stays attached unless it is replaced or removed
        const bannerName = banner === undefined ? (old ? doc.bannerName : "") : banner?.name ?? "";
        const body = {
            ...profileCard(member, doc, config, bannerName && `attachment://${bannerName}`),
            ...(banner !== undefined && { files: banner ? [banner] : [], attachments: [] }),
        };
        if (old && await old.message.edit(body).then(() => true, () => false)) {
            await Member.updateOne({ _id: doc._id }, { bannerName });
            return;
        }
        let place: { profileChannelId: string; profileMessageId: string };
        if (home.type === ChannelType.GuildForum) {
            const thread = await home.threads.create({ name: member.displayName.slice(0, 100), message: body });
            // a forum post's first message has the post's own id
            place = { profileChannelId: thread.id, profileMessageId: thread.id };
        } else if (home.isTextBased()) place = { profileChannelId: home.id, profileMessageId: (await home.send(body)).id };
        else return;
        await Member.updateOne({ _id: doc._id }, { ...place, bannerName });
    }

    // the card as shown somewhere else, such as in answer to !profile
    async show(member: GuildMember) {
        const config = await configStore.get(this.botId, member.guild.id);
        const doc = await Member.findOne(this.where(member.guild.id, member.id));
        // the banner lives on the posted card, whose picture link has to be read fresh
        const banner = doc?.bannerName ? (await this.posted(member.guild, doc))?.message.attachments.first()?.url : "";
        return profileCard(member, doc ?? {}, config, banner ?? "");
    }

    // !profile: your own card, made if needed, or the card of someone you mention
    async view(viewer: GuildMember, wanted?: GuildMember | null) {
        if (!(await this.settings(viewer.guild.id)).enabled) throw new BotError("Profiles are turned off here.");
        const target = wanted ?? viewer;
        if (target.id === viewer.id) {
            await this.ensure(viewer);
            // looking at your own profile also brings its posted card up to date
            await this.publish(viewer).catch((error) => logger.warn({ err: error }, "Could not update a profile card"));
        }
        else {
            const doc = await Member.findOne(this.where(viewer.guild.id, target.id)).lean();
            if (doc?.hideProfile) throw new BotError("That member keeps their profile private.");
            if (!doc?.profileAt && !doc?.profile?.length) throw new BotError("That member has no profile yet.");
        }
        return this.show(target);
    }

    // your own card with the editing buttons, for a reply nobody else sees
    async panel(member: GuildMember) {
        const card = await this.view(member);
        return { ...card, components: [ownerControls(member.id)] };
    }

    // the buttons on a card and on the owner's panel; only the owner may change a profile
    async onButton(interaction: ButtonInteraction) {
        if (!interaction.inCachedGuild()) return;
        const [, action, ownerId] = interaction.customId.split(":");
        if (action === "start") return this.showForm(interaction);
        if (!(await this.settings(interaction.guildId)).enabled) throw new BotError("Profiles are turned off here.");
        const mine = ownerId === interaction.user.id;
        if (["edit", "tags", "banner"].includes(action) && !mine) throw new BotError("Only the owner of this profile can change it. Use /myprofile to change yours.");
        if (action === "edit") return this.showForm(interaction);
        if (action === "tags") {
            const doc = await Member.findOne(this.where(interaction.guildId, ownerId)).lean();
            return interaction.showModal(tagsModal(doc?.tags ?? []));
        }
        if (action === "banner") {
            if (!(await this.settings(interaction.guildId)).channelId) throw new BotError("Banners need a profiles channel. Ask the staff to choose one.");
            return interaction.showModal(bannerModal());
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        if (action !== "chat" && this.presses.hit(`${interaction.user.id}:${action}`, 15_000) > 1) {
            throw new BotError("Wait a little before using that again.");
        }
        const owner = await interaction.guild.members.fetch(ownerId).catch(() => null);
        if (!owner) throw new BotError("That member is no longer in this server.");
        if (action === "chat") return interaction.editReply(card(await this.chats.start(interaction.member, owner, interaction.channel)));
        if (!mine && (await Member.exists({ ...this.where(interaction.guildId, ownerId), hideProfile: true }))) throw new BotError("That member keeps their profile private.");
        await this.publish(owner);
        await this.redraw(interaction.message, owner);
        return interaction.editReply(card("Refreshed."));
    }

    // updates a card shown outside the profiles channel; the posted one is updated by publishing
    private async redraw(message: Message | null, owner: GuildMember) {
        const doc = await Member.findOne(this.where(owner.guild.id, owner.id)).lean();
        if (!message || message.id === doc?.profileMessageId) return;
        await message.edit(await this.show(owner)).catch(() => {});
    }

    // anything that changes a profile is refused while its owner is in quarantine
    private async free(member: GuildMember) {
        if (await Case.exists({ ...this.where(member.guild.id, member.id), type: "quarantine", active: true })) {
            throw new BotError("You cannot do this while in quarantine.");
        }
    }

    // the tags and banner pop-ups
    async onEdit(interaction: ModalSubmitInteraction) {
        if (!interaction.inCachedGuild()) throw new BotError("Use this inside the server.");
        const { member } = interaction;
        await this.free(member);
        await this.ensure(member);
        if (interaction.customId === "profile:tags") {
            await Member.updateOne(this.where(interaction.guildId, member.id), { tags: cleanTags(interaction.fields.getTextInputValue("tags")) });
            await this.publish(member);
        } else {
            const file = interaction.fields.getUploadedFiles("banner")?.first();
            if (file && (!/^image\/(png|jpeg|gif|webp)$/.test(file.contentType ?? "") || file.size > 8 * 1024 * 1024)) {
                throw new BotError("Send a PNG, JPG, GIF or WebP picture under 8 MB.");
            }
            const doc = await Member.findOne(this.where(interaction.guildId, member.id)).lean();
            if (doc?.hideProfile) throw new BotError("A banner needs your profile to be visible. Change that with /privacy profile.");
            await this.publish(member, file ? { attachment: file.url, name: `banner.${file.contentType!.split("/")[1]}` } : null);
        }
        await this.redraw(interaction.message, member);
        return "Your profile is saved.";
    }

    // the pop-up with the server's questions, filled with earlier answers
    async showForm(interaction: ButtonInteraction): Promise<unknown> {
        if (!interaction.inCachedGuild()) return;
        const settings = await this.settings(interaction.guildId);
        if (!settings.enabled) throw new BotError("Profiles are turned off here.");
        const saved = await Member.findOne(this.where(interaction.guildId, interaction.user.id)).lean();
        const rows = settings.questions.map((question, index) => {
            const input = new TextInputBuilder().setCustomId(`q${index}`).setLabel(question.label)
                .setStyle(question.long ? TextInputStyle.Paragraph : TextInputStyle.Short)
                .setRequired(question.required).setMaxLength(question.long ? 1000 : 100);
            if (question.hint) input.setPlaceholder(question.hint);
            const earlier = saved?.profile?.find((item) => item.label === question.label)?.value;
            if (earlier) input.setValue(earlier.slice(0, question.long ? 1000 : 100));
            return new ActionRowBuilder<TextInputBuilder>().addComponents(input);
        });
        await interaction.showModal(new ModalBuilder().setCustomId("profile:form").setTitle("Your profile").addComponents(rows));
    }

    async onForm(interaction: ModalSubmitInteraction) {
        if (!interaction.inCachedGuild()) throw new BotError("Use this inside the server.");
        const settings = await this.settings(interaction.guildId);
        if (!settings.enabled) throw new BotError("Profiles are turned off here.");
        const answers = settings.questions.map((question, index) => {
            // a question added while the form was open has no field
            let value = "";
            try { value = interaction.fields.getTextInputValue(`q${index}`).trim(); } catch { /* left empty */ }
            return { label: question.label, value };
        }).filter((answer) => answer.value);
        if (!answers.length) throw new BotError("Answer at least one question.");
        return this.save(interaction.member, answers);
    }

    private async save(member: GuildMember, answers: { label: string; value: string }[]) {
        const { guild } = member;
        await this.free(member);
        const settings = await this.settings(guild.id);
        await Member.updateOne(this.where(guild.id, member.id), { profile: answers, name: member.displayName }, { upsert: true });
        await Member.updateOne({ ...this.where(guild.id, member.id), profileAt: null }, { profileAt: new Date() });
        await this.publish(member);

        const [roleId] = safeRoles(guild, [settings.roleId]);
        if (roleId && !member.roles.cache.has(roleId)) {
            await member.roles.add(roleId, "Made a profile").catch((error) => logger.warn({ err: error }, "Could not give the profile role"));
        }
        await logEvent(this.botId, guild, "members", `${member.user.tag} saved their profile.`);
        return "Your profile is saved.";
    }

    // a standing button anyone can use to make or change their profile
    async sendPanel(channel: GuildTextBasedChannel) {
        if (!(await this.settings(channel.guildId)).enabled) throw new BotError("Turn profiles on and save first.");
        await channel.send({ ...card("Tell the server who you are. Press the button to make or update your profile."), components: [button()] });
    }

    async list(guildId: string) {
        const found = await Member.find({ botId: this.botId, guildId, $or: [{ "profile.0": { $exists: true } }, { profileAt: { $ne: null } }] })
            .select("userId name profile updatedAt").sort({ name: 1 }).limit(500).lean();
        // records older than profiles have no list of answers at all
        return found.map((item) => ({ ...item, profile: item.profile ?? [] }));
    }

    // removes a profile and its card
    async remove(guild: Guild, userId: string) {
        const doc = await Member.findOne(this.where(guild.id, userId));
        if (!doc) return;
        const found = await this.posted(guild, doc);
        // a forum post goes with its card
        if (found?.channel.isThread() && found.channel.id === doc.profileMessageId) await found.channel.delete("Profile removed").catch(() => {});
        else if (found) await found.channel.messages.delete(doc.profileMessageId).catch(() => {});
        await Member.updateOne({ _id: doc._id }, { profile: [], tags: [], bannerName: "", profileAt: null, profileMessageId: "", profileChannelId: "" });
    }
}

export default IntroService;
