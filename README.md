# La Couronne Automations — v10

Discord.js v14 bot for the La Couronne community. Includes membership applications and review, role/rank progression, Support and HR tickets, infractions and timed suspensions, announcements, shift and wave tracking, moderation, activity logging, and deployment attendance.

## Requirements
- Node.js 24.17 or newer
- A Discord application/bot and the server IDs configured in `index.js`
- Enable Server Members Intent and Message Content Intent in the Discord Developer Portal

## Setup
1. Create a bot in the Discord Developer Portal and invite it with `bot` and `applications.commands` scopes.
2. Give it View Channels, Send Messages, Embed Links, Read Message History, Manage Channels, Manage Roles, Moderate Members, Kick Members, and Ban Members as needed. Put its highest role above every role it must assign or remove.
3. Copy `.env.example` to `.env` and fill in `DISCORD_TOKEN`, `CLIENT_ID`, and `GUILD_ID`. Never share or upload `.env`.
4. Run `npm install`, then `npm start`. Slash commands register automatically on startup.
5. Use `/application`, `/regulations`, and `/ticket-panel` in the channels where you want those panels.

## Applications
- Membership applications only; Support is pinged on submission.
- Support and Management can accept or deny.
- Acceptance removes the temporary join role and assigns Ghost, Member, Permanent Member, Low Rank Team, and Recrue.
- Results are posted in the Apps Results channel. Accepted members are directed to Regulations and Structure; denied applicants are told they may reapply.
- The Applications banner is attached to the application panel and application review embed.

## Ranks and team progression
- Junior/Senior Soldat, Tueur à Gages, and Garde du Corps ranks are configured in `index.js`.
- Soldat Team remains assigned across Junior Soldat through Senior Soldat; TAG Team remains assigned across the Tueur à Gages group; Garde du Corps Team remains assigned across that group.
- The team role changes when a member enters Junior of the next group.

## Infractions and suspensions
- Notice, Warning, and Strike: Support or Management.
- Suspension and Termination: Management only.
- A Suspension assigns the Suspended role for seven days from issue time. Expiration is checked on startup and every minute; the bot removes the role and posts an expiration notice in both infraction channels.
- Infractions and announcements use the supplied La Couronne general banner. Promotion announcements do not use the Applications banner.

## Deployments
- Management uses `/start-deployment` to open sign-ups. The optional co-host, deployment type, description, notification role, and banner are supported.
- Members click **Attend** to register. The host, co-host, or Management can click **Start Deployment**; the bot then pings everyone registered and marks the deployment in progress.
- The host, co-host, or Management can end it with **End**. Management can also use `/end-deployment`.

## Tickets and staff access
- Support tickets are visible to the opener, Support, and Management. HR tickets are visible to the opener and Management.
- Support can claim Support tickets; Management can claim either type. Anyone with ticket access can close.
- Closing sends a text transcript to the configured ticket-log channel and deletes the ticket channel.

## Shifts and weekly waves
- `/shift manage`, `/shift active`, and `/shift leaderboard` are available only to members with the Member role. Break time is excluded.
- `/wave log` is Management-only. Waves follow the Friday 6:00 PM America/Los_Angeles boundary and require manual confirmation before the report is posted and the next wave begins.

## Persistent hosting
For Railway, attach a persistent volume and set `DATA_DIR=/data` so applications, tickets, infractions, suspensions, deployments, shifts, waves, and activity records survive restarts. Do not commit `.env` or bot tokens to GitHub.

## Assets
- `assets/la-couronne-general.webp`: general announcements and infraction embeds.
- `assets/la-couronne-applications.png`: application panel and review embed.

## Important
Role and channel IDs are configured in `index.js`. Update them there if the Discord server changes. The bot must have Manage Roles and its highest role must be above every role it manages. This archive has been syntax-checked, but it has not been live-tested against your Discord server.
