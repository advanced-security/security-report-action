import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPDF } from './pdfWriter';

const mocks = vi.hoisted(() => ({
  install: vi.fn(),
  computeExecutablePath: vi.fn(),
  launch: vi.fn(),
}));

vi.mock('@puppeteer/browsers', () => ({
  Browser: { CHROME: 'chrome' },
  install: mocks.install,
  computeExecutablePath: mocks.computeExecutablePath,
}));

vi.mock('puppeteer-core', () => ({
  launch: mocks.launch,
}));

describe('pdfWriter', function () {
  const page = {
    setContent: vi.fn(),
    pdf: vi.fn(),
  };
  const browser = {
    newPage: vi.fn(),
    close: vi.fn(),
  };

  beforeEach(() => {
    vi.resetAllMocks();
    page.setContent.mockResolvedValue(undefined);
    page.pdf.mockResolvedValue(undefined);
    browser.newPage.mockResolvedValue(page);
    browser.close.mockResolvedValue(undefined);
    mocks.launch.mockResolvedValue(browser);
    mocks.computeExecutablePath.mockReturnValue('/installed/chrome');
  });

  it('uses an explicitly configured browser without downloading one', async () => {
    const file = 'summary.pdf';

    await expect(createPDF('<h1>Hello World</h1>', file, process.execPath)).resolves.toBe(file);
    expect(mocks.install).not.toHaveBeenCalled();
    expect(mocks.launch).toHaveBeenCalledWith(expect.objectContaining({
      executablePath: process.execPath,
    }));
    expect(page.pdf).toHaveBeenCalledWith({ path: file, format: 'A4' });
    expect(browser.close).toHaveBeenCalledOnce();
  });

  it('resolves the installed browser executable for the current platform', async () => {
    const file = 'summary.pdf';
    mocks.computeExecutablePath.mockReturnValue(process.execPath);

    await expect(createPDF('<h1>Hello World</h1>', file)).resolves.toBe(file);
    expect(mocks.install).toHaveBeenCalledOnce();
    expect(mocks.computeExecutablePath).toHaveBeenCalledOnce();
    expect(mocks.launch).toHaveBeenCalledWith(expect.objectContaining({
      executablePath: process.execPath,
    }));
  });

  it('returns a helpful error when the browser cannot be installed', async () => {
    mocks.install.mockRejectedValue(new Error('network unavailable'));

    await expect(createPDF('<h1>Hello World</h1>', 'summary.pdf'))
      .rejects.toThrow('Unable to install Chrome for PDF generation. Configure the browser_path input');
    expect(mocks.launch).not.toHaveBeenCalled();
  });

  it('reports a missing configured browser executable clearly', async () => {
    await expect(createPDF('<h1>Hello World</h1>', 'summary.pdf', '/missing/chrome'))
      .rejects.toThrow('Browser executable was not found or could not be accessed at /missing/chrome');
    expect(mocks.install).not.toHaveBeenCalled();
  });

  it('closes the browser if rendering fails', async () => {
    page.pdf.mockRejectedValue(new Error('render failed'));

    await expect(createPDF('<h1>Hello World</h1>', 'summary.pdf', process.execPath))
      .rejects.toThrow('render failed');
    expect(browser.close).toHaveBeenCalledOnce();
  });
});