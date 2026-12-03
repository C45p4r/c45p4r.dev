/**
 * The scene's own fonts, self-hosted subsets (public/fonts, CREDITS.md): "Inter
 * Sign" (Inter with the tailed l, standing in for the Transport face) and "Noto Sans
 * TC Sign" (only the characters the scene draws). Canvas textures are drawn once, so
 * the scene waits for these before it mounts; if they fail, the stacks fall back to
 * platform fonts.
 */
export const SIGN_LATIN = '"Inter Sign", "Helvetica Neue", Helvetica, Arial, sans-serif';
export const SIGN_CJK = '"Noto Sans TC Sign", "PingFang HK", "PingFang TC", "Microsoft JhengHei", sans-serif';

const FACES = [
  { family: 'Inter Sign', url: '/fonts/inter-sign.woff2', weight: '400 800' },
  { family: 'Noto Sans TC Sign', url: '/fonts/noto-sans-tc-sign.woff2', weight: '500 900' },
];

let loading: Promise<void> | null = null;

export function loadSceneFonts(): Promise<void> {
  loading ??= Promise.all(
    FACES.map(async ({ family, url, weight }) => {
      const face = new FontFace(family, `url(${url}) format("woff2")`, { weight, display: 'block' });
      document.fonts.add(await face.load());
    }),
  ).then(
    () => undefined,
    () => undefined,
  );
  return loading;
}
