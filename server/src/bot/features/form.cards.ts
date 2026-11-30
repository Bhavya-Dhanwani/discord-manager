// Importing modules
import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, CheckboxGroupBuilder, EmbedBuilder, FileUploadBuilder, LabelBuilder,
    ModalBuilder, ModalSubmitFields, RadioGroupBuilder, StringSelectMenuBuilder, TextInputBuilder, TextInputStyle,
} from "discord.js";
import { problemWith } from "./form.checks.js";
import type { Picture } from "../../shared/utils/picture.util.js";
import type { Form, FormQuestion } from "../../shared/schemas/forms.schema.js";

// the most questions Discord fits in one pop-up
const PAGE = 5;
const STYLES = { primary: ButtonStyle.Primary, secondary: ButtonStyle.Secondary, success: ButtonStyle.Success, danger: ButtonStyle.Danger };
const colour = (hex: string) => Number.parseInt(hex.slice(1), 16);

export interface Answer {
    label: string;
    value: string;
}

const pagesOf = (form: Form) => Math.ceil(form.questions.length / PAGE);

// the message in the form channel: pictures, text, the button that opens the form and any links
function panel(form: Form, image: Picture | null, thumbnail: Picture | null) {
    const embed = new EmbedBuilder().setColor(colour(form.color)).setTitle(form.title || form.name);
    if (form.description) embed.setDescription(form.description);
    if (image) embed.setImage(image.url);
    if (thumbnail) embed.setThumbnail(thumbnail.url);
    if (!form.open) embed.setFooter({ text: "This form is closed." });

    const fill = new ButtonBuilder().setCustomId(`form:open:${form.id}`).setLabel(form.buttonLabel).setStyle(STYLES[form.buttonStyle]).setDisabled(!form.open);
    if (form.buttonEmoji) fill.setEmoji(form.buttonEmoji);
    const links = form.links.map((link) => new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(link.label).setURL(link.url));
    return {
        embeds: [embed],
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(fill, ...links)],
        files: [...(image?.files ?? []), ...(thumbnail?.files ?? [])],
        allowedMentions: { parse: [] },
    };
}

function field(question: FormQuestion, typed = "") {
    const label = new LabelBuilder().setLabel(question.label);
    if (question.hint) label.setDescription(question.hint);
    const options = question.options.map((text, index) => ({ label: text, value: String(index) }));
    const { id, type, required } = question;
    if (type === "choice" || type === "yesno") {
        const yesNo = [{ label: "Yes", value: "Yes" }, { label: "No", value: "No" }];
        return label.setRadioGroupComponent(new RadioGroupBuilder().setCustomId(id).setRequired(required).addOptions(...(type === "yesno" ? yesNo : options)));
    }
    if (type === "multi") {
        return label.setCheckboxGroupComponent(new CheckboxGroupBuilder().setCustomId(id).setRequired(required).setMinValues(required ? 1 : 0).setMaxValues(options.length).addOptions(...options));
    }
    if (type === "dropdown") return label.setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId(id).setRequired(required).addOptions(options));
    if (type === "picture") return label.setFileUploadComponent(new FileUploadBuilder().setCustomId(id).setRequired(required).setMaxValues(1));
    const most = type === "long" ? 1000 : 200;
    // Discord itself holds members to the lengths while they type
    const longest = Math.min(question.maxLength || most, most);
    const input = new TextInputBuilder().setCustomId(id).setRequired(required)
        .setStyle(type === "long" ? TextInputStyle.Paragraph : TextInputStyle.Short).setMaxLength(longest);
    if (question.minLength && type !== "number") input.setMinLength(question.minLength);
    // after a mistake, what they wrote is still there to correct
    if (typed) input.setValue(typed.slice(0, longest));
    return label.setTextInputComponent(input);
}

// one page of the form as a pop-up
function modal(form: Form, page: number, typed: Record<string, string> = {}) {
    const pages = pagesOf(form);
    return new ModalBuilder().setCustomId(`form:page:${form.id}:${page}`)
        .setTitle(`${form.name.slice(0, 35)}${pages > 1 ? ` (${page + 1}/${pages})` : ""}`)
        .addLabelComponents(...form.questions.slice(page * PAGE, (page + 1) * PAGE).map((question) => field(question, typed[question.id])));
}

/**
 * What was answered on one page. Uploaded pictures are returned beside the text, by file link, and
 * anything that failed a check is listed, with what was typed so it can be corrected.
 */
function answersOf(form: Form, page: number, fields: ModalSubmitFields) {
    const files: { attachment: string; name: string }[] = [];
    const problems: string[] = [];
    const typed: Record<string, string> = {};
    const answers = form.questions.slice(page * PAGE, (page + 1) * PAGE).map((question): Answer => {
        const { id, type, label, options } = question;
        const named = (values: readonly string[]) => values.map((value) => options[Number(value)] ?? value).join(", ");
        let value = "";
        if (type === "choice") value = named([fields.getRadioGroup(id) ?? ""].filter(Boolean));
        else if (type === "yesno") value = fields.getRadioGroup(id) ?? "";
        else if (type === "multi") value = named(fields.getCheckboxGroup(id));
        else if (type === "dropdown") value = named(fields.getStringSelectValues(id));
        else if (type === "picture") {
            const file = fields.getUploadedFiles(id)?.first();
            if (file) {
                if (!/^image\/(png|jpeg|gif|webp)$/.test(file.contentType ?? "") || file.size > 8 * 1024 * 1024) {
                    problems.push(`**${label}** needs a picture (PNG, JPG, GIF or WebP) under 8 MB.`);
                    return { label, value: "" };
                }
                value = `picture-${id}.${file.contentType!.split("/")[1]}`;
                files.push({ attachment: file.url, name: value });
            }
        } else {
            value = fields.getTextInputValue(id).trim();
            typed[id] = value;
            const wrong = type === "number"
                ? (value && !Number.isFinite(Number(value)) ? "needs a number." : null)
                : problemWith(question, value);
            if (wrong) problems.push(`**${label}** ${wrong}`);
        }
        return { label, value };
    });
    return { answers, files, problems, typed };
}

// the card posted in the results channel
function resultCard(form: Form, userId: string, answers: Answer[], status: string, reviewer = "", reason = "") {
    const colours: Record<string, number> = { approved: 0x43b581, rejected: 0xed4245, waiting: 0xf0a132 };
    const lines = answers.map((answer) => `**${answer.label}**\n${answer.value.slice(0, 1000) || "-# no answer"}`);
    const verdict = reviewer ? `\n\n${status === "approved" ? "✅ Approved" : "❌ Rejected"} by <@${reviewer}>` : "";
    const decided = `${verdict}${reason ? `\n**Reason:** ${reason}` : ""}`;
    return new EmbedBuilder().setColor(colours[status] ?? colour(form.color)).setTitle(form.name)
        .setDescription(`From <@${userId}>\n\n${lines.join("\n")}`.slice(0, 4096 - decided.length) + decided).setTimestamp();
}

const reviewButtons = (form: Form, responseId: string) => new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`form:approve:${responseId}`).setLabel(form.reviewing.approveLabel).setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`form:reject:${responseId}`).setLabel(form.reviewing.rejectLabel).setStyle(ButtonStyle.Danger),
);

// the pop-up asking why, before a decision is made
const reasonModal = (action: string, responseId: string) => new ModalBuilder().setCustomId(`form:decide:${action}:${responseId}`)
    .setTitle(action === "approve" ? "Why approve?" : "Why reject?")
    .addLabelComponents(new LabelBuilder().setLabel("Reason, shown to the member")
        .setTextInputComponent(new TextInputBuilder().setCustomId("reason").setStyle(TextInputStyle.Paragraph).setMaxLength(500).setRequired(true)));

export { panel, modal, pagesOf, answersOf, resultCard, reviewButtons, reasonModal };
