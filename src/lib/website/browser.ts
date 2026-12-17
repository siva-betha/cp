import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import {
  analyzeWebsiteColors,
  type RawObservedColor,
  type WebsiteColorEntry,
} from "./analyze";
import { startGuardingProxy } from "./proxy";

export interface WebsiteExtractSuccess {
  ok: true;
  url: string;
  colors: WebsiteColorEntry[];
  screenshot: string;
}

export interface WebsiteExtractFailure {
  ok: false;
  code:
    | "TIMEOUT"
    | "BOT_PROTECTION"
    | "EMPTY_PAGE"
    | "EXTRACTION_FAILED";
  message: string;
}

export type WebsiteExtractResult = WebsiteExtractSuccess | WebsiteExtractFailure;

async function resolveExecutablePath(): Promise<string> {
  if (process.env.CHROME_EXECUTABLE_PATH) {
    return process.env.CHROME_EXECUTABLE_PATH;
  }
  return chromium.executablePath();
}

export async function extractWebsiteColors(
  targetUrl: string,
): Promise<WebsiteExtractResult> {
  const proxy = await startGuardingProxy();
  const profileDir = await fs.mkdtemp(path.join(os.tmpdir(), "ct-chrome-"));
  let browser: Awaited<ReturnType<typeof puppeteer.launch>> | null = null;

  try {
    const executablePath = await resolveExecutablePath();
    browser = await puppeteer.launch({
      executablePath,
      headless: true,
      userDataDir: profileDir,
      args: [
        ...chromium.args,
        "--no-sandbox",
        "--disable-setuid-sandbox",
        `--proxy-server=http://127.0.0.1:${proxy.port}`,
        "--disable-quic",
        "--disable-webrtc-encryption",
      ],
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
    await page.setRequestInterception(true);

    page.on("request", (req) => {
      const url = req.url();
      if (
        req.isNavigationRequest() &&
        !url.startsWith("http://") &&
        !url.startsWith("https://")
      ) {
        void req.abort("blockedbyclient");
        return;
      }
      if (
        url.startsWith("file:") ||
        url.startsWith("ftp:") ||
        url.startsWith("chrome:")
      ) {
        void req.abort("blockedbyclient");
        return;
      }
      void req.continue();
    });

    const response = await page.goto(targetUrl, {
      waitUntil: "networkidle2",
      timeout: 15_000,
    });

    if (response && (response.status() === 403 || response.status() === 429)) {
      return {
        ok: false,
        code: "BOT_PROTECTION",
        message: `The site returned HTTP ${response.status()} and blocked automated access.`,
      };
    }

    const observations = await page.evaluate((): RawObservedColor[] => {
      const out: RawObservedColor[] = [];
      const rootStyle = getComputedStyle(document.documentElement);
      for (let i = 0; i < rootStyle.length; i += 1) {
        const prop = rootStyle[i];
        if (prop?.startsWith("--")) {
          const val = rootStyle.getPropertyValue(prop).trim();
          if (val) out.push({ value: val, kind: "css-var", weight: 500 });
        }
      }

      const elements = Array.from(document.querySelectorAll("*")).slice(0, 400);
      for (const el of elements) {
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        const area = Math.min(rect.width * rect.height, 1280 * 800);
        const style = getComputedStyle(el);
        if (style.backgroundColor) {
          out.push({
            value: style.backgroundColor,
            kind: "background",
            weight: area,
          });
        }
        if (style.color) {
          out.push({
            value: style.color,
            kind: "text",
            weight: Math.max(100, area * 0.25),
          });
        }
        if (style.borderTopColor && style.borderTopWidth !== "0px") {
          out.push({
            value: style.borderTopColor,
            kind: "border",
            weight: Math.max(50, area * 0.1),
          });
        }
      }
      return out;
    });

    const colors = analyzeWebsiteColors(observations, 10);
    if (colors.length === 0) {
      return {
        ok: false,
        code: "EMPTY_PAGE",
        message: "No visible colors could be extracted from that page.",
      };
    }

    const screenshotBuffer = await page.screenshot({
      type: "jpeg",
      quality: 72,
      encoding: "base64",
    });

    return {
      ok: true,
      url: page.url(),
      colors,
      screenshot: `data:image/jpeg;base64,${screenshotBuffer}`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("timeout")) {
      return {
        ok: false,
        code: "TIMEOUT",
        message: "The website took too long to load.",
      };
    }
    return {
      ok: false,
      code: "EXTRACTION_FAILED",
      message: `Could not extract colors from that URL (${msg}).`,
    };
  } finally {
    await browser?.close().catch(() => {});
    await proxy.close().catch(() => {});
    await fs.rm(profileDir, { recursive: true, force: true }).catch(() => {});
  }
}
