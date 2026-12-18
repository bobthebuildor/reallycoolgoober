import { App } from "@slack/bolt";
import { config } from "dotenv";
import { createCanvas, loadImage } from "canvas";
import * as fs from 'fs';
import * as path from 'path';
// @ts-ignore - gif-encoder-2 does not ship TypeScript declarations
import GIFEncoder from 'gif-encoder-2';

config();

async function createBarrelRollGif(inputPath: string, outputPath: string, options = { frames: 30, delayMs: 33, paddingScale: 1.0}) {
    const image = await loadImage(inputPath);

    const diagonal = Math.ceil(Math.sqrt(image.width ** 2 + image.height ** 2));
    const size = Math.ceil(diagonal * options.paddingScale);

    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');

    const encoder = new GIFEncoder(size, size);
    encoder.setDelay(options.delayMs);
    encoder.setRepeat(0);
    encoder.setQuality(10);
    encoder.setTransparent(0x00000000);
    
    const writeStream = fs.createWriteStream(outputPath);
    encoder.createReadStream().pipe(writeStream);
    encoder.start()

    for (let i = 0; i < options.frames; i++) {
        const angle = (i / options.frames) * Math.PI * 2;
        
        ctx.clearRect(0, 0, size, size)
        ctx.save();
        ctx.translate(size / 2, size / 2);
        ctx.rotate(angle);
        ctx.drawImage(image, -image.width / 2, -image.height / 2);
        ctx.restore();
        
        encoder.addFrame(ctx);
    }

    encoder.finish();

    await new Promise<void>((resolve, reject) => {
        writeStream.on('finish', resolve);
        writeStream.on('error', reject);
    });

    console.log(`gif saved to ${outputPath}`)
}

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

    app.event('app_mention', async ({ event, say }) => {
        if (event.channel === process.env.CHANNEL_ID) {
            if (event.text.toLowerCase().includes("ping")) {
                await say(
                    `<@${event.user}> pong`
                );
            } else if (event.text.toLowerCase().includes("67")) {
                await say(
                    `<@${event.user}> https://media.tenor.com/_i3CPf0XlJYAAAAM/nub-nub-cat.gif`
                );
            }
        }
    });

    app.command('/barrelroll', async ({ command, ack, respond }) => {
        await ack();

        const userInfo = await app.client.users.profile.get({ user: command.user_id });
        const profile = userInfo.profile;

        const imageUrl = profile?.image_512 || profile?.image_192 || profile?.image_original;
        if (!imageUrl) {
            await respond(`couldn't find an avatar for <@${command.user_id}> :(`);
            return;
        }

        const outputDir = path.join(import.meta.dirname, 'output');
        fs.mkdirSync(outputDir, { recursive: true });

        const outputPath = path.join(outputDir, `${command.user_id}-${Date.now()}.gif`);
        await createBarrelRollGif(imageUrl, outputPath);

        await app.client.files.uploadV2({
            channel_id: command.channel_id,
            file: fs.createReadStream(outputPath),
            filename: 'barrelroll.gif',
            initial_comment: `<@${command.user_id}> AHHHHHHHHH`
        });

        fs.unlink(outputPath, () => {});
    });

    await app.start(process.env.PORT || 3000);

    app.logger.info('Your Slack bot is running!')
})();