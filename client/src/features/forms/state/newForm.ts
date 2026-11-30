import type { Form, FormQuestion } from "@/features/settings/api/config.types";

const id = () => Math.random().toString(36).slice(2, 10).padEnd(8, "0");

export const QUESTION_KINDS: [FormQuestion["type"], string][] = [
  ["short", "Short answer"], ["long", "Paragraph"], ["number", "Number"], ["choice", "One choice"],
  ["multi", "Several choices"], ["dropdown", "Drop-down"], ["yesno", "Yes or no"], ["picture", "Picture upload"],
];

export const WITH_OPTIONS: FormQuestion["type"][] = ["choice", "multi", "dropdown"];

export const newQuestion = (): FormQuestion => ({ id: id(), type: "short", label: "Your question", hint: "", required: true, options: [],
  minLength: 0, maxLength: 0, pattern: "", patternMode: "whole", ignoreCase: true, patternError: "",
});

export const newForm = (count: number): Form => ({
  id: id(), name: `Form ${count + 1}`, title: "", description: "", color: "#5b66f4", image: "", thumbnail: "",
  buttonLabel: "Fill in the form", buttonEmoji: "📝", buttonStyle: "primary", links: [], channelId: "", lockChannel: true,
  resultsChannelId: "", open: true, once: false, allowedRoleIds: [], giveRoleId: "", review: false,
  reviewing: {
    approveLabel: "Approve", rejectLabel: "Reject", reviewerRoleIds: [], askReason: "never", notify: true,
    approveMessage: "Your answers to **{form}** in **{server}** were approved.", rejectMessage: "Your answers to **{form}** in **{server}** were rejected.",
    removeRoleId: "", rejectRoleId: "", announceChannelId: "", announceMessage: "Welcome {user}, accepted through **{form}**!",
  },
  thanks: "Thanks, your answers were sent.", questions: [newQuestion()], messageId: "",
});
