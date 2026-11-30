# Discord Bot Manager

A self-hosted web app. People create an account, connect their own Discord bot and manage their
servers from a dashboard. `server/` is the API and bot runtime, `client/` is the dashboard.

## Run it on your computer

Needs Node 22, ffmpeg (for audio) and MongoDB (for example `docker run -d -p 127.0.0.1:27017:27017 mongo:8`).

```powershell
cd server; npm install; npm run setup; npm run dev
```

In a second terminal:

```powershell
cd client; npm install; npm run dev
```

Open http://localhost:5173.

## Host it

```powershell
cd server; npm install; npm run setup; cd ..; docker compose up -d --build
```

- The app listens on `127.0.0.1:5000`. Put an HTTPS reverse proxy (Caddy, nginx, a tunnel) in front.
- In `server/.env` set `CORS_ORIGIN` to your public address and `TRUST_PROXY=1`.
- Back up `server/.env`. Without `ENCRYPTION_KEY` the stored bot tokens cannot be read.
- Run **one** copy of the app. A second copy would answer every command twice.
- Anyone who can open the site can create an account (each account may connect 5 bots).

## Deploy on Render

1. Make a free MongoDB Atlas cluster and, under **Network Access**, allow Render to connect.
2. In Render choose **New > Blueprint** and pick this repository. `render.yaml` sets up the service.
3. Type the values Render asks for: `MONGO_URI` (Atlas), `OWNER_EMAILS`, and the three secrets. To keep the data you
   already have, reuse the secrets from `server/.env`; otherwise make new ones with `npm run setup`.
Or sign in with `render login` and run `deploy-render.ps1`, which does steps 2 and 3 for you.

4. The free plan sleeps after 15 minutes without visits. Have a pinger such as UptimeRobot open the
   service's address every 10 minutes.
5. Stop every other copy of the app that uses the same bot.

## Connect a bot

1. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications).
2. Under **Bot**, enable **Server Members Intent** and **Message Content Intent**, then copy the token.
3. Paste the token in the dashboard and use **Invite to server**.
4. In the server's role settings, drag the bot's role to the **top**. Protection and moderation only
   work on members below it.

## Commands

| Area | Commands |
|---|---|
| Moderation | `/warn` `/warnings` `/unwarn` `/clearwarnings` `/ban` `/unban` `/kick` `/timeout` `/untimeout` `/purge` `/slowmode` `/lock` `/unlock` `/hide` `/unhide` `/media` `/softban` `/quarantine` `/unquarantine` `/raidmode` `/history` `/role give` `/role remove` |
| Voice | `/servermute` `/serverunmute` `/serverdeafen` `/serverundeafen` `/disconnect` `/move` `/moveall` |
| Temporary rooms | `/voice name` `status` `limit` `lock` `unlock` `hide` `unhide` `chat` `trust` `untrust` `invite` `region` `block` `unblock` `kick` `transfer` `claim` `delete` `info` `panel`, plus a button panel in each room |
| Tickets | `/ticket open` `panel` `add` `resolve` `close` `reopen` `delete` |
| Levels | `/rank` `/leaderboard` `/daily` `/points` `/givexp` `/givepoints` `/profile view` `color`, `/privacy view` `xp` `leaderboard` `profile` `levelups` `export` `delete` |
| Ticket staff | `/ticket claim` `assign` `release` `available` `transcript` |
| Staff | `/staff add` `promote` `demote` `transfer` `points` `strike` `strikes` `pardon` `rank` `view` `report` `leaderboard` `departments` `workdone` `promotion` |
| Teams | `/team create` `view` `find` `findmember` `looking` `join` `invite` `kick` `transfer` `edit` `leave` `delete` `tag` |
| Audio | `/music play` `pause` `resume` `skip` `previous` `clear` `stop` `queue` `volume` `filter`, `/sound play` `board`, `/record start` `stop` `status` |
| Community | `/accounts` `/serverinfo` `/tag` `/verifypanel` `/help`, and text commands `!rank` `!daily` `!lb` |

## Tickets

Every ticket is listed in a staff-only **ticket alerts** channel with a **Claim** button. Only the
person who claims it can see the ticket, besides the member who opened it, Discord administrators
and anyone given **ticket bypass** or **full bypass** on the Bot permissions page. The member rates
the help inside the ticket, and the review appears on the ticket's alert card.

## Music and recording

- Both are off until you turn them on, and both need **ffmpeg** on the host (the Docker image has it;
  set `FFMPEG_PATH` if it is not on your PATH).
- Music plays **direct audio links and radio streams only**. Playing YouTube or Spotify through a bot
  breaks their terms. Links into your own network are refused.
- Recording captures only members who press **Record me**, for up to 10 minutes, mixed into one file
  that is posted in the voice channel's chat. Nothing is kept on the server.

The server owner and administrators can use everything. Give others access on the
**Who can do what** page. Discord also shows every slash command to everyone by default; the bot
refuses the ones a member has no permission for.

## Protection, and its limits

- **Anti-nuke** counts risky actions (deleting channels or roles, bans, kicks, webhooks) per person
  and strips, kicks or bans whoever passes the limit. It reacts after the fact, so the first few
  actions still happen. It cannot stop the server owner or anyone ranked above the bot.
- **Anti-bot** removes bots that are not on the allowed list as soon as they join.
- Dangerous permissions added to a role by an untrusted person are reverted.
- **Anti-raid**, manual **raid mode** and a minimum account age remove suspicious newcomers.
- **Quarantine** swaps a member's roles for one that sees nothing, and restores them on release.
  Give that role access to one channel if quarantined members should be able to appeal.

## Checks

```powershell
cd server; npm test; npm run build
```
