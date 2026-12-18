import { App } from "@slack/bolt";
import { config } from "dotenv";

config();

const app = new App({
    token: process.env.SLACK_BOT_TOKEN!,
    signingSecret: process.env.SLACK_SIGNING_SECRET!,
});

(async () => {
    app.event('member_joined_channel', async ({ event, say }) => {
        if (event.channel === process.env.CHANNEL_ID) {
            await say(
                `hiiii <@${event.user}>\n` +
                `welcome to my humble abode :D`
            );
        }
    });

    await app.start(process.env.PORT || 3000);

    app.logger.info('Your Slack bot is running!')
})();