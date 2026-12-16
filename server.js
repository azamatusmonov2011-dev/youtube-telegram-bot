
import "dotenv/config";
import { Telegraf } from "telegraf";
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import os from "os";
import path from "path";

const execute = promisify(execFile);
const bot = new Telegraf(process.env.BOT_TOKEN);

const pythonPath =
    "C:\\Users\\User\\AppData\\Local\\Programs\\Python\\Python314\\python.exe";

bot.start((ctx) => {
    ctx.reply(
        "🎬 Добро пожаловать в YouTube Downloader!\n\nОтправьте ссылку на YouTube-видео."
    );
});

bot.on("text", async (ctx) => {
    const url = ctx.message.text.trim();

    if (!/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(url)) {
        return ctx.reply("❌ Пожалуйста, отправьте ссылку YouTube!");
    }

    const folder = await fs.mkdtemp(
        path.join(os.tmpdir(), "ytbot-")
    );

    try {
        await ctx.reply("⏳ Загружаем видео...");

        const { stdout } = await execute(pythonPath, [
            "-m", "yt_dlp",
            "--no-playlist",
            "--js-runtimes", "node",
            "--max-filesize", "49M",
            "-f", "best[height<=720]/best",
            "-o", path.join(folder, "%(id)s.%(ext)s"),
            "--print", "after_move:filepath",
            url
        ], { timeout: 180000 });

        const filePath = stdout.trim().split(/\r?\n/).pop();

        if (!filePath) {
            throw new Error("Видео не найдено");
        }

        const file = await fs.stat(filePath);

        if (file.size > 49 * 1024 * 1024) {
            throw new Error("Видео слишком большое");
        }

        await ctx.replyWithVideo(
            { source: filePath },
            { supports_streaming: true }
        );

    } catch (error) {
        console.error(error);

        await ctx.reply(
            "❌ Не удалось загрузить видео. Попробуйте другую ссылку."
        );

    } finally {
        await fs.rm(folder, {
            recursive: true,
            force: true
        });
    }
});

bot.launch()
    .then(() => console.log("🚀 Бот запущен!"))
    .catch(console.error);  