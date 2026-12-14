import bwipjs from '@bwip-js/browser';

export const CDN_FONTS_BASE_URL =
  'https://cdn.jsdelivr.net/gh/opentemply-user/OpenTemply@main/projects/opentemply-commons/fonts/';

export const AVAILABLE_FONTS: Record<string, string> = {
  Arial: 'Arial.ttf',
  'Courier New': 'Courier New.ttf',
  Inconsolata: 'Inconsolata.otf',
  Lato: 'Lato.ttf',
  Montserrat: 'Montserrat.otf',
  OpenSans: 'OpenSans.ttf',
  Oswald: 'Oswald.ttf',
  Poppins: 'Poppins.otf',
  Raleway: 'Raleway.ttf',
  Roboto: 'Roboto.ttf',
  'Roboto Mono': 'Roboto Mono.ttf',
  'Source Sans Pro': 'Source Sans Pro.otf',
  'Times New Roman': 'Times New Roman.ttf',
};

export const FONT_OPTIONS_LIST = [
  'OCR-B',
  'OCR-A',
  'Arial',
  'Courier New',
  'Inconsolata',
  'Lato',
  'Montserrat',
  'OpenSans',
  'Oswald',
  'Poppins',
  'Raleway',
  'Source Sans Pro',
  'Times New Roman',
] as const;

export const DEFAULT_FALLBACK_FONT = 'OCR-B';

const loadedFonts = new Set<string>(['OCR-A', 'OCR-B']);
const pendingFontLoads = new Map<string, Promise<void>>();

export function isBuiltInFont(fontName?: string | null): boolean {
  if (!fontName) return true;
  const name = fontName.trim().toUpperCase();
  return name === 'OCR-A' || name === 'OCR-B' || name === 'OCRA' || name === 'OCRB';
}

export function isFontLoaded(fontName?: string | null): boolean {
  if (!fontName) return true;
  const name = fontName.trim();
  if (isBuiltInFont(name)) return true;
  return loadedFonts.has(name);
}

export async function loadCdnFont(fontName: string): Promise<void> {
  if (!fontName) return;
  const name = fontName.trim();

  if (isBuiltInFont(name) || loadedFonts.has(name)) return;
  if (pendingFontLoads.has(name)) return pendingFontLoads.get(name)!;

  const loadPromise = (async () => {
    const candidateFiles = AVAILABLE_FONTS[name]
      ? [AVAILABLE_FONTS[name]]
      : [`${name}.ttf`, `${name}.otf`];

    let response: Response | null = null;
    for (const fileName of candidateFiles) {
      try {
        const url = `${CDN_FONTS_BASE_URL}${encodeURIComponent(fileName)}`;
        const res = await fetch(url);
        if (res.ok) {
          response = res;
          break;
        }
      } catch {
        // try next candidate
      }
    }

    if (!response || !response.ok) {
      throw new Error(`Font "${name}" is not available on CDN.`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const fontData = new Uint8Array(arrayBuffer);

    if ((bwipjs as unknown as { loadFont?: Function })?.loadFont) {
      (bwipjs as unknown as { loadFont: Function }).loadFont(name, 100, 100, fontData);
      const noSpaceName = name.replace(/\s+/g, '');
      if (noSpaceName !== name) {
        try {
          (bwipjs as unknown as { loadFont: Function }).loadFont(noSpaceName, 100, 100, fontData);
        } catch {
          // ignore duplicate registration
        }
      }
    }

    loadedFonts.add(name);
  })();

  pendingFontLoads.set(name, loadPromise);

  try {
    await loadPromise;
  } catch (err) {
    pendingFontLoads.delete(name);
    throw err;
  }
}
