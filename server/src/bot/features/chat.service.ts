// Importing modules
import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, GuildMember, GuildTextBasedChannel, LabelBuilder,
    MessageComponentInteraction, MessageFlags, ModalBuilder, ModalSubmitInteraction, PermissionFlagsBits, PrivateThreadChannel,
    TextChannel, TextInputBuilder, TextInputStyle, UserSelectMenuBuilder,
} from "discord.js";
import Chat from "../../shared/models/chat.model.js";
import Case from "../../shared/models/case.model.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import requirePermission from "../core/require.js";
import BotError from "../core/errors.js";
import card from "../core/reply.js";
import SlidingWindow from "../core/window.js";

const button = (action: string, label: string, style = ButtonStyle.Secondary) =>
    new ButtonBuilder().setCustomId(`chat:${action}`).setLabel(label).setStyle(style);

// the message that sits at the top of every chat
const controls = (starterId: string, adding: "everyone" | "starter") => ({
    embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle("Private chat").setDescription([
        "Only the people added here, and server staff who manage threads, can read this.",
        `**Add people:** ${adding === "everyone" ? "anyone in the chat" : `<@${starterId}>`}`,
        "**Remove, rename and close:** the two people it was started between",
        "Anyone can leave.",
    ].join("\n"))],
    components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
        button("add", "Add people", ButtonStyle.Success), button("remove", "Remove"), button("rename", "Rename"),
        button("leave", "Leave"), button("close", "Close chat", ButtonStyle.Danger),
    )],
    allowedMentions: { parse: [] },
});

/** Private chat threads between members: started from a profile or a command, and run by the people in them. */
class ChatService {
    private starts = new SlidingWindow();
    // two presses at once must not open two chats for the same pair
    private starting = new Set<string>();

    constructor(private botId: string) {}

    private async settings(guildId: string) {
        const { profiles } = await configStore.get(this.botId, guildId);
        if (!profiles.chat) throw new BotError("Private chats are turned off here.");
        return profiles;
    }

    private async blocked(member: GuildMember) {
        return member.user.bot || Boolean(await Case.exists({ botId: this.botId, guildId: member.guild.id, userId: member.id, type: "quarantine", active: true }));
    }

    private inThread(thread: PrivateThreadChannel, userId: string) {
        return thread.members.fetch(userId).then(() => true, () => false);
    }

    /** Opens a chat between two members, or points back to the one they already have. */
    async start(member: GuildMember, other: GuildMember, here: GuildTextBasedChannel | null) {
        const settings = await this.settings(member.guild.id);
        const { guild } = member;
        await requirePermission(this.botId, member, "levels.view");
        if (other.id === member.id) throw new BotError("Pick someone other than yourself.");
        if (await this.blocked(member) || await this.blocked(other)) throw new BotError("A chat cannot be started with or by that member.");

        const pair = `${guild.id}:${[member.id, other.id].sort().join(":")}`;
        if (this.starting.has(pair)) throw new BotError("That chat is being opened.");
        this.starting.add(pair);
        try {
            const earlier = await Chat.find({ botId: this.botId, guildId: guild.id, open: true, founderIds: { $all: [member.id, other.id] } });
            for (const chat of earlier) {
                const thread = await guild.channels.fetch(chat.threadId).catch(() => null) as PrivateThreadChannel | null;
                if (!thread) await chat.deleteOne();
                else if (!thread.locked && await this.inThread(thread, member.id) && await this.inThread(thread, other.id)) {
                    return `You already have a chat: <#${thread.id}>`;
                }
            }
            if (this.starts.hit(`${guild.id}:${member.id}`, 600_000) > 3) throw new BotError("Wait a little before starting more chats.");

            const channel = settings.chatChannelId ? guild.channels.cache.get(settings.chatChannelId) : here;
            if (channel?.type !== ChannelType.GuildText) throw new BotError("Chats need a text channel. Ask the staff to choose one for private chats.");
            // a thread is only useful to people who can see the channel it sits in
            if (![member, other].every((person) => channel.permissionsFor(person)?.has(PermissionFlagsBits.ViewChannel))) {
                throw new BotError("One of you cannot see the channel for private chats.");
            }
            const thread = await (channel as TextChannel).threads.create({
                name: `chat-${member.user.username}-${other.user.username}`.slice(0, 100), type: ChannelType.PrivateThread,
                // people are added through the buttons, where the rules are checked
                invitable: false, autoArchiveDuration: 10080, reason: "Private chat",
            });
            await Chat.create({ botId: this.botId, guildId: guild.id, threadId: thread.id, founderIds: [member.id, other.id] });
            await thread.members.add(member.id);
            await thread.members.add(other.id);
            await thread.send(controls(member.id, settings.chatAdd));
            await thread.send({ content: `<@${other.id}>, <@${member.id}> would like to chat with you.`, allowedMentions: { users: [other.id, member.id] } });
            await logEvent(this.botId, guild, "members", `${member.user.tag} started a private chat with ${other.user.tag}.`);
            return `Your chat is open: <#${thread.id}>`;
        } finally {
            this.starting.delete(pair);
        }
    }

    // the chat this thread is, once it is sure the person is in it
    private async room(member: GuildMember, channelId: string) {
        const chat = await Chat.findOne({ botId: this.botId, guildId: member.guild.id, threadId: channelId });
        const thread = chat ? await member.guild.channels.fetch(channelId).catch(() => null) as PrivateThreadChannel | null : null;
        if (!chat || !thread) throw new BotError("Use this inside a private chat.");
        const staff = Boolean(thread.permissionsFor(member)?.has(PermissionFlagsBits.ManageThreads));
        if (!staff && !await this.inThread(thread, member.id)) throw new BotError("You are not in this chat.");
        if (!chat.open || thread.locked) throw new BotError("This chat is closed.");
        return { chat, thread, staff, founder: chat.founderIds.includes(member.id) };
    }

    async add(member: GuildMember, channelId: string, people: GuildMember[]) {
        const settings = await this.settings(member.guild.id);
        const { chat, thread, staff } = await this.room(member, channelId);
        if (settings.chatAdd === "starter" && !staff && chat.founderIds[0] !== member.id) throw new BotError("Only the person who started this chat can add people.");
        const present = await thread.members.fetch();
        const added: string[] = [];
        const refused: string[] = [];
        for (const person of people) {
            if (present.has(person.id)) continue;
            // the bot takes one of Discord's places, so it is not counted
            const full = present.filter((item) => item.id !== member.client.user.id).size + added.length >= settings.chatMax;
            const parent = thread.parent;
            if (full) refused.push(`<@${person.id}> (the chat is full: ${settings.chatMax} people)`);
            else if (await this.blocked(person)) refused.push(`<@${person.id}> (cannot be added)`);
            else if (!parent?.permissionsFor(person)?.has(PermissionFlagsBits.ViewChannel)) refused.push(`<@${person.id}> (cannot see <#${parent?.id}>)`);
            else if (await thread.members.add(person.id).then(() => true, () => false)) added.push(person.id);
            else refused.push(`<@${person.id}> (Discord refused)`);
        }
        const names = (ids: string[]) => ids.map((id) => `<@${id}>`).join(" ");
        if (added.length) await thread.send({ content: `➕ <@${member.id}> added ${names(added)}`, allowedMentions: { users: added } });
        return [added.length ? `Added ${names(added)}` : "Nobody new was added.", refused.length ? `Not added: ${refused.join(", ")}` : ""].filter(Boolean).join("\n");
    }

    async remove(member: GuildMember, channelId: string, people: string[]) {
        await this.settings(member.guild.id);
        const { chat, thread, staff, founder } = await this.room(member, channelId);
        if (!founder && !staff) throw new BotError("Only the people this chat was started between can remove others.");
        const removed: string[] = [];
        for (const id of people) {
            // the two founders are equals, so only staff can take one of them out
            if (id === member.id || id === member.client.user.id || (chat.founderIds.includes(id) && !staff)) continue;
            if (!await this.inThread(thread, id)) continue;
            if (await thread.members.remove(id).then(() => true, () => false)) removed.push(`<@${id}>`);
        }
        if (!removed.length) return "Nobody was removed. The two who started the chat cannot remove each other.";
        await thread.send({ content: `➖ <@${member.id}> removed ${removed.join(" ")}`, allowedMentions: { parse: [] } });
        return `Removed ${removed.join(" ")}`;
    }

    async rename(member: GuildMember, channelId: string, name: string) {
        const { thread, staff, founder } = await this.room(member, channelId);
        if (!founder && !staff) throw new BotError("Only the people this chat was started between can rename it.");
        const clean = name.replace(/\s+/g, " ").trim().slice(0, 90);
        if (!clean) throw new BotError("Write a name.");
        // Discord allows two renames in ten minutes and would otherwise leave the person waiting
        if (this.starts.hit(`rename:${thread.id}`, 600_000) > 2) throw new BotError("This chat was renamed twice just now. Try again in ten minutes.");
        await thread.setName(clean, `Renamed by ${member.user.tag}`);
        return `Renamed to **${clean}**.`;
    }

    async leave(member: GuildMember, channelId: string) {
        const { thread } = await this.room(member, channelId);
        await thread.send({ content: `👋 <@${member.id}> left the chat.`, allowedMentions: { parse: [] } });
        await thread.members.remove(member.id);
        return "You left the chat.";
    }

    // answers first, because a locked and archived thread can no longer be written to
    async close(member: GuildMember, channelId: string, answer: (text: string) => Promise<unknown>) {
        const { chat, thread, staff, founder } = await this.room(member, channelId);
        if (!founder && !staff) throw new BotError("Only the people this chat was started between can close it.");
        await Chat.updateOne({ _id: chat._id }, { open: false });
        await thread.send({ content: `🔒 <@${member.id}> closed this chat.`, allowedMentions: { parse: [] } });
        await answer("This chat is closed.");
        await thread.setLocked(true, "Chat closed");
        await thread.setArchived(true, "Chat closed");
        await logEvent(this.botId, member.guild, "members", `${member.user.tag} closed a private chat.`);
    }

    // the buttons, member menus and the rename pop-up of a chat
    async onInteraction(interaction: MessageComponentInteraction | ModalSubmitInteraction) {
        if (!interaction.inCachedGuild() || !interaction.channelId) return;
        const [, action] = interaction.customId.split(":");
        const { member, channelId } = interaction;
        const privately = { flags: MessageFlags.Ephemeral } as const;

        if (interaction.isButton() && (action === "add" || action === "remove")) {
            await this.room(member, channelId);
            const menu = new UserSelectMenuBuilder().setCustomId(`chat:pick-${action}`).setMinValues(1).setMaxValues(5)
                .setPlaceholder(action === "add" ? "Who should join?" : "Who should leave?");
            return interaction.reply({ ...privately, content: action === "add" ? "Add people" : "Remove people", components: [new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(menu)] });
        }
        if (interaction.isButton() && action === "rename") {
            return interaction.showModal(new ModalBuilder().setCustomId("chat:renamed").setTitle("Rename chat").addLabelComponents(
                new LabelBuilder().setLabel("New name").setTextInputComponent(new TextInputBuilder().setCustomId("name").setStyle(TextInputStyle.Short).setMaxLength(90).setRequired(true))));
        }

        await interaction.deferReply(privately);
        const say = (text: string) => interaction.editReply(card(text));
        if (interaction.isUserSelectMenu()) {
            if (action === "pick-remove") return say(await this.remove(member, channelId, interaction.values));
            const found = await Promise.all(interaction.values.map((id) => member.guild.members.fetch(id).catch(() => null)));
            return say(await this.add(member, channelId, found.filter((person) => person !== null)));
        }
        if (interaction.isModalSubmit()) return say(await this.rename(member, channelId, interaction.fields.getTextInputValue("name")));
        if (action === "leave") return say(await this.leave(member, channelId));
        if (action === "close") return this.close(member, channelId, say);
    }
}

export default ChatService;
