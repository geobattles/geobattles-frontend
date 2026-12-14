// Render the local SVG without loading the app or contacting a network service.
import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const root = new URL("../public/", import.meta.url);
const mark = await readFile(new URL("images/emerald-mark.svg", root), "base64");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
    const page = await browser.newPage({ offline: true });
    const outputs = [
        ["logo.png", 1024, 1],
        ["icons/favicon-32.png", 32, 1],
        ["icons/icon-192.png", 192, 1],
        ["icons/icon-512.png", 512, 1],
        ["icons/apple-touch-icon.png", 180, 0.78],
        ["icons/maskable-512.png", 512, 0.76],
    ];
    for (const [file, size, scale] of outputs) {
        const png = await page.evaluate(
            async ({ mark, size, scale }) => {
                const image = new Image();
                image.src = "data:image/svg+xml;base64," + mark;
                await image.decode();
                const canvas = document.createElement("canvas");
                canvas.width = canvas.height = size;
                const ctx = canvas.getContext("2d");
                if (scale < 1) {
                    ctx.fillStyle = "#071b26";
                    ctx.fillRect(0, 0, size, size);
                }
                const height = size * scale;
                const width = (height * 64) / 68;
                ctx.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
                return canvas.toDataURL("image/png").split(",")[1];
            },
            { mark, size, scale }
        );
        await writeFile(new URL(file, root), Buffer.from(png, "base64"));
    }
} finally {
    await browser.close();
}
