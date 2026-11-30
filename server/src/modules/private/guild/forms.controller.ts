// Importing modules
import { Request, Response } from "express";
import { Guild } from "discord.js";
import { isValidObjectId } from "mongoose";
import Ok from "../../../shared/responses/Ok.response.js";
import NotFound from "../../../shared/errors/NotFound.error.js";
import BadRequest from "../../../shared/errors/BadRequest.error.js";
import BotError from "../../../bot/core/errors.js";
import type { BotServices } from "../../../bot/core/services.js";
import logEvent from "../../../bot/core/log.service.js";
import { answerStore, markExported, fileName, findForm, formResults, toCsv, toHtml } from "../../../bot/features/form.export.js";

// class to handle posting forms and reading their answers
class FormsController {
    private context(res: Response) {
        return { guild: res.locals.guild as Guild, services: res.locals.services as BotServices };
    }

    post = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const message = await services.forms.post(guild, String(req.params.formId)).catch((error) => {
            if (error instanceof BotError) throw new BadRequest(error.message);
            throw new BadRequest(`Discord refused the form: ${error.message}`);
        });
        return Ok(res, message);
    };

    // the answers of one form, in whichever database this bot keeps them
    private async answers(res: Response) {
        const { guild, services } = this.context(res);
        const model = await answerStore(services.botId).catch((error) => {
            throw new BadRequest(error.message);
        });
        return { model, guild, services, scope: { botId: services.botId, guildId: guild.id } };
    }

    responses = async (req: Request, res: Response) => {
        const { model, scope } = await this.answers(res);
        const where = { ...scope, formId: String(req.params.formId) };
        const [responses, total, unexported] = await Promise.all([
            model.find(where).sort({ createdAt: -1 }).limit(2000).select("userId userName answers status createdAt exportedAt").lean(),
            model.countDocuments(where),
            model.countDocuments({ ...where, exportedAt: null }),
        ]);
        return Ok(res, "Answers fetched", { responses, total, unexported });
    };

    // the same files the bot's command makes
    download = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const format = req.query.format === "html" ? "html" : "csv";
        const form = await findForm(services.botId, guild.id, String(req.params.formId)).catch(() => {
            throw new NotFound("This form no longer exists");
        });
        const rows = await formResults(services.botId, guild, form.id).catch((error) => {
            if (error instanceof BotError) throw new BadRequest(error.message);
            throw error;
        });
        const content = format === "csv" ? toCsv(rows) : toHtml(form.name, guild.name, rows);
        await markExported(services.botId, rows.map((row) => row.id));
        return Ok(res, "Answers exported", { name: fileName(form, format), content, count: rows.length });
    };

    // deletes a form's exported answers, or all of them once losing the unexported ones is confirmed
    clear = async (req: Request, res: Response) => {
        const { model, scope, guild, services } = await this.answers(res);
        const where = { ...scope, formId: String(req.params.formId) };
        const all = req.query.which === "all";
        if (all) await this.confirmed(req, await model.countDocuments({ ...where, exportedAt: null }));
        const { deletedCount } = await model.deleteMany(all ? where : { ...where, exportedAt: { $ne: null } });
        await logEvent(services.botId, guild, "dashboard", `${deletedCount} form answer sheet(s) were deleted from the dashboard.`);
        return Ok(res, `Deleted ${deletedCount} answer sheet(s)`);
    };

    // answers that are in no file are only deleted when the request says so
    private async confirmed(req: Request, unexported: number) {
        if (unexported && req.query.unexported !== "delete") {
            throw new BadRequest(`${unexported} answer sheet(s) have never been exported. Export them, or confirm deleting them.`);
        }
    }

    remove = async (req: Request, res: Response) => {
        const { model, scope } = await this.answers(res);
        const id = String(req.params.responseId);
        const found = isValidObjectId(id) ? await model.findOne({ _id: id, ...scope }).select("exportedAt").lean() : null;
        if (!found) throw new NotFound("These answers no longer exist");
        await this.confirmed(req, found.exportedAt ? 0 : 1);
        await model.deleteOne({ _id: id, ...scope });
        return Ok(res, "Answers deleted");
    };
}

export default FormsController;
