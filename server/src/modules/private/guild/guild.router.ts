// Importing modules
import express from "express";
import GuildController from "./guild.controller.js";
import ManageController from "./manage.controller.js";
import AssetsController from "./assets.controller.js";
import AltsController from "./alts.controller.js";
import SetupController from "./setup.controller.js";
import ProfilesController from "./profiles.controller.js";
import StudioController from "./studio.controller.js";
import * as studioSchemas from "./studio.validator.js";
import * as assetSchemas from "./assets.validator.js";
import * as schemas from "./guild.validator.js";
import validateBody from "../../../shared/middlewares/body.middleware.js";
import { guildAccess, ownerOnly, permit } from "../../../shared/middlewares/access.middleware.js";
import ImagesController from "./images.controller.js";
import FormsController from "./forms.controller.js";

// making the router; mergeParams exposes :botId and :guildId
const router = express.Router({ mergeParams: true });
const guild = new GuildController();
const manage = new ManageController();
const assets = new AssetsController();
const alts = new AltsController();
const setup = new SetupController();
const profiles = new ProfilesController();
const studio = new StudioController();
const images = new ImagesController();
const forms = new FormsController();

/*
    @route /api/bots/:botId/guilds/:guildId/...
    @desc Everything about one server
    @access Bot owner (checked by the parent router), bot must be online
*/
router.use(guildAccess);

router.get("/overview", guild.overview);
router.get("/config", guild.getConfig);
router.put("/config", validateBody(schemas.configSchema), guild.saveConfig);
router.get("/activity", permit("activity"), guild.activity);
router.get("/activity/storage", permit("activity"), guild.activityStorage);
router.get("/activity/export", permit("activity"), guild.activityExport);
// destroying the record is for the owner alone
router.delete("/activity", ownerOnly, guild.activityClear);
router.get("/cases", permit("safety"), guild.cases);

router.get("/images", permit("community"), images.list);
router.get("/images/:imageId", permit("community"), images.read);
router.post("/images", permit("community"), validateBody(assetSchemas.pictureSchema), images.add);
router.delete("/images/:imageId", permit("community"), images.remove);
router.post("/forms/:formId/post", permit("community"), forms.post);
router.get("/forms/:formId/responses", permit("community"), forms.responses);
router.get("/forms/:formId/export", permit("community"), forms.download);
router.delete("/forms/responses/:responseId", permit("community"), forms.remove);
router.delete("/forms/:formId/responses", permit("community"), forms.clear);
router.get("/profiles", permit("community"), profiles.list);
router.delete("/profiles/:userId", permit("community"), profiles.remove);
router.post("/profiles/panel", permit("community"), validateBody(schemas.channelIdSchema), profiles.panel);
router.get("/wick", permit("safety"), setup.wick);
router.post("/wick", permit("safety"), validateBody(schemas.wickSchema), setup.wickFix);
router.get("/setup/defaults", setup.defaults);
router.post("/setup", validateBody(schemas.setupSchema), setup.run);
router.get("/alts", permit("safety"), alts.list);
router.put("/alts", permit("safety"), validateBody(schemas.altSchema), alts.decide);
router.delete("/alts/:linkId", permit("safety"), alts.forget);
router.delete("/warnings/:number", permit("safety"), guild.removeWarning);
router.get("/leaderboard", permit("community"), guild.leaderboard);
router.delete("/leaderboard", permit("community"), guild.resetXp);
router.get("/accounts", permit("community"), guild.accounts);
router.get("/tickets", permit("tickets"), guild.tickets);
router.get("/tickets/leaderboard", permit("tickets"), guild.ticketStaff);
router.post("/tickets/panel", permit("tickets"), validateBody(schemas.channelIdSchema), guild.ticketPanel);
router.get("/tickets/:ticketId/transcript", permit("transcripts"), guild.transcript);
router.patch("/tickets/:ticketId", permit("tickets"), validateBody(schemas.ticketStatusSchema), guild.ticketStatus);
router.get("/staff", permit("community"), guild.staff);
router.get("/teams", permit("community"), guild.teams);
router.delete("/teams/:teamId", permit("community"), guild.deleteTeam);
router.post("/rules/post", permit("community"), validateBody(schemas.channelIdSchema), guild.rulesPost);
router.post("/welcome/test", permit("community"), validateBody(schemas.channelIdSchema), guild.welcomeTest);
router.post("/onboarding/panel", permit("community"), validateBody(schemas.channelIdSchema), guild.onboardingPanel);
router.post("/verify/panel", permit("community"), validateBody(schemas.channelIdSchema), guild.verifyPanel);
router.post("/voice/hub", permit("community"), validateBody(schemas.hubSchema), guild.createHub);

router.get("/roles", permit("roles"), manage.listRoles);
router.get("/sidebar", permit("roles"), manage.sidebar);
router.put("/sidebar", permit("roles"), validateBody(schemas.sidebarSchema), manage.saveSidebar);
router.patch("/sidebar/roles/:roleId", permit("roles"), validateBody(schemas.sidebarRoleSchema), manage.styleSidebarRole);
router.post("/roles", permit("roles"), validateBody(schemas.roleSchema), manage.createRole);
router.patch("/roles/:roleId", permit("roles"), validateBody(schemas.roleSchema), manage.updateRole);
router.delete("/roles/:roleId", permit("roles"), manage.deleteRole);
router.post("/roles/:roleId/move", permit("roles"), validateBody(schemas.moveSchema), manage.moveRole);

router.get("/channels", permit("channels"), manage.listChannels);
router.post("/channels", permit("channels"), validateBody(schemas.channelSchema), manage.createChannel);
router.patch("/channels/:channelId", permit("channels"), validateBody(schemas.channelEditSchema), manage.updateChannel);
router.put("/channels/:channelId/emoji", permit("channels"), validateBody(schemas.channelEmojiSchema), manage.channelEmoji);
router.delete("/channels/:channelId", permit("channels"), manage.deleteChannel);
router.put("/channels/:channelId/permissions/:targetId", permit("channels"), validateBody(schemas.overwriteSchema), manage.setOverwrite);
router.delete("/channels/:channelId/permissions/:targetId", permit("channels"), manage.deleteOverwrite);

router.get("/member-names", permit("members", "roles", "permissions", "community", "safety"), manage.memberNames);
router.get("/members", permit("members", "roles", "permissions"), manage.searchMembers);
router.post("/members/:userId/actions", permit("members"), validateBody(schemas.memberActionSchema), manage.memberAction);
router.put("/members/:userId/roles/:roleId", permit("members", "roles"), manage.memberRole(true));
router.delete("/members/:userId/roles/:roleId", permit("members", "roles"), manage.memberRole(false));

router.get("/assets", permit("server"), assets.overview);
router.patch("/assets/server", permit("server"), validateBody(assetSchemas.serverSchema), assets.updateServer);
router.post("/assets/emojis/import", permit("server"), validateBody(assetSchemas.emojiImportSchema), assets.importEmojis);
router.post("/assets/emojis", permit("server"), validateBody(assetSchemas.emojiSchema), assets.createEmoji);
router.patch("/assets/emojis/:assetId", permit("server"), validateBody(assetSchemas.emojiNameSchema), assets.renameEmoji);
router.delete("/assets/emojis/:assetId", permit("server"), assets.deleteEmoji);
router.post("/assets/stickers", permit("server"), validateBody(assetSchemas.stickerSchema), assets.createSticker);
router.delete("/assets/stickers/:assetId", permit("server"), assets.deleteSticker);
router.post("/assets/sounds", permit("server"), validateBody(assetSchemas.soundSchema), assets.createSound);
router.delete("/assets/sounds/:assetId", permit("server"), assets.deleteSound);

router.put("/order/roles", permit("roles"), validateBody(schemas.roleOrderSchema), manage.orderRoles);
router.put("/order/channels", permit("channels"), validateBody(schemas.channelOrderSchema), manage.orderChannels);

router.get("/studio/channels/:channelId/messages", permit("messages"), studio.history);
router.post("/studio/channels/:channelId/messages", permit("messages"), validateBody(studioSchemas.postSchema), studio.post);
router.patch("/studio/channels/:channelId/messages/:messageId", permit("messages"), validateBody(studioSchemas.editSchema), studio.edit);
router.delete("/studio/channels/:channelId/messages/:messageId", permit("messages"), studio.remove);
router.get("/studio/templates", permit("messages"), studio.templates);
router.put("/studio/templates", permit("messages"), validateBody(studioSchemas.templateSchema), studio.saveTemplate);
router.delete("/studio/templates/:templateId", permit("messages"), studio.deleteTemplate);
router.get("/studio/webhooks", permit("messages"), studio.webhooks);
router.post("/studio/webhooks", permit("messages"), validateBody(studioSchemas.webhookSchema), studio.createWebhook);
router.post("/studio/webhooks/:webhookId/url", permit("messages"), studio.webhookUrl);
router.delete("/studio/webhooks/:webhookId", permit("messages"), studio.deleteWebhook);
router.get("/studio/feeds", permit("messages"), studio.feeds);
router.post("/studio/feeds", permit("messages"), validateBody(studioSchemas.feedSchema), studio.addFeed);
router.patch("/studio/feeds/:feedId", permit("messages"), validateBody(studioSchemas.feedSwitchSchema), studio.switchFeed);
router.delete("/studio/feeds/:feedId", permit("messages"), studio.deleteFeed);

// exporting the router
export default router;
