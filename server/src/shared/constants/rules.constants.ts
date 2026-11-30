// The starting rule book of every server. Administrators edit their own copy on the dashboard's Rules page;
// change this file only to change what new servers start with.
// {server}, {count} and {support} are filled in when posted. :name: becomes the server emoji of that name.

export const DEFAULT_INTRO = [
    ":Rocket: Welcome to **{server}**. We are **{count}** members, and these rules keep the place safe and friendly for all of us. :Heart:",
    "",
    "Read them once before you chat. Staying here means you accept them.",
].join("\n");

export const DEFAULT_RULES = [
    {
        title: ":dealwithcaution: How we take action",
        color: "#f5b942",
        text: [
            ":hn_QuestionMark: **Warning** for a first or small mistake",
            ":timeout: **Timeout** when you cannot chat or talk for a while",
            ":quarantine: **Quarantine** when you only see the jail channel until staff review it",
            ":Ban_Hammer: **Ban** for permanent removal",
            "",
            "• Staff choose the action and its length by how serious it is.",
            "• Repeating a mistake, or breaking several rules at once, means a stronger action.",
            "• Every action is recorded.",
        ].join("\n"),
    },
    {
        title: ":File: Safety and the law",
        color: "#f0655d",
        text: [
            "**1. Follow Discord.** :Ban_Hammer: The Discord Terms of Service and Community Guidelines apply here, including the minimum age.",
            "**2. Respect everyone.** :Ban_Hammer: No hate or discrimination about caste, religion, gender, race, disability or background.",
            "**3. No harassment.** :Ban_Hammer: No bullying, stalking, insults or unwanted private messages.",
            "**4. Keep it clean.** :Ban_Hammer: No adult, violent or disturbing content, anywhere, including names and avatars.",
            "**5. Protect privacy.** :Ban_Hammer: Never share anyone's personal details, photos or chats without permission.",
            "**6. No threats or self harm content.** :Ban_Hammer: If you or someone else is in danger, contact local emergency services and tell staff.",
            "**7. Nothing illegal.** :Ban_Hammer: No piracy, hacking, cheating tools, stolen accounts or scams.",
        ].join("\n"),
    },
    {
        title: ":discord_clyde: Chat and voice",
        color: "#5b66f4",
        text: [
            "**8. Use the right channel.** :timeout: Read the channel description before posting.",
            "**9. No spam.** :timeout: No flooding, copy paste walls, repeated posts or posting the same thing in many channels.",
            "**10. Ping with care.** :timeout: No mass or ghost pings. Do not ping staff without a reason.",
            "**11. Mind your language.** :timeout: Do not dodge the filters with symbols or spacing.",
            "**12. Be good in voice.** :timeout: No ear blasting, soundboard spam or recording people without their consent.",
            "**13. Credit your sources.** :timeout: Do not pass off other people's work as your own.",
        ].join("\n"),
    },
    {
        title: ":handshake: Trust and fair play",
        color: "#3ecf8e",
        text: [
            "**14. Be yourself.** :quarantine: No impersonating members, staff or brands, and no fake accounts.",
            "**15. No advertising.** :timeout: No promotion, referral links or server invites without staff permission, including in private messages.",
            "**16. No risky links.** :quarantine: No phishing, token grabbers or unknown downloads.",
            "**17. Guard your secrets.** :timeout: Never post passwords, keys or tokens.",
            "**18. No raids or evasion.** :quarantine: Do not get around a punishment, bring others to disrupt, or use another account to return.",
            "**19. Be honest with staff.** :Ban_Hammer: No forged screenshots or false reports.",
        ].join("\n"),
    },
    {
        title: ":dealwithcaution: Help, reports and appeals",
        color: "#9b59b6",
        text: [
            "• To report something or appeal an action, open a ticket in {support}.",
            "• Appeal calmly and only once. Do not argue about punishments in public channels.",
            "• If you are banned, contact a staff member directly.",
        ].join("\n"),
    },
];

export const DEFAULT_FOOTER = ":Correct: No rule book covers everything. Ask yourself whether it makes this place less safe or less welcoming. If it does, do not do it. These rules can change, so check back now and then.\n\n:thumbsup: By being here, you agree to follow these rules.";
