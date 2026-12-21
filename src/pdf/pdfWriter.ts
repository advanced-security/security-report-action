/// <reference lib="es2022.error" />

import * as path from 'path';
import * as fs from 'fs';

import * as browsers from '@puppeteer/browsers';
import * as puppeteerCore from 'puppeteer-core';

const CHROME_BUILD_ID = '160.0.8195.19';

export async function createPDF(html: string, file: string, browserExecutablePath?: string): Promise<string> {
  const cacheDir = path.resolve(path.join('.cache', 'puppeteer'));
  let executablePath: string;

  if (browserExecutablePath) {
    executablePath = path.resolve(browserExecutablePath);
  } else {
    try {
      await browsers.install({
        browser: browsers.Browser.CHROME,
        buildId: CHROME_BUILD_ID,
        cacheDir,
      });
      executablePath = browsers.computeExecutablePath({
        browser: browsers.Browser.CHROME,
        buildId: CHROME_BUILD_ID,
        cacheDir,
      });
    } catch (error) {
      throw new Error(
        `Unable to install Chrome for PDF generation. Configure the browser_path input with an installed browser executable. ${getErrorMessage(error)}`,
        { cause: error }
      );
    }
  }

  let executableStats: fs.Stats;
  try {
    executableStats = fs.statSync(executablePath);
  } catch {
    throw new Error(`Browser executable was not found or could not be accessed at ${executablePath}. Configure the browser_path input.`);
  }
  if (!executableStats.isFile()) {
    throw new Error(`Browser executable is not a file: ${executablePath}`);
  }

  const browser = await puppeteerCore.launch({
    headless: true,
    executablePath,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-accelerated-2d-canvas',
      '--disable-gpu',
    ],
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html);
    await page.pdf({ path: file, format: 'A4' });
    return file;
  } finally {
    await browser.close();
  }
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
