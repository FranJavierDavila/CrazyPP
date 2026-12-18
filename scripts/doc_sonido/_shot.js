// Captura del diagrama de cadena de audio a PNG @2x (300 dpi equiv.)
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1200, height: 620 },
    deviceScaleFactor: 2,
  });
  await page.goto('file:///home/z/my-project/scripts/doc_sonido/diagrama_cadena.html');
  await page.waitForTimeout(400);
  await page.screenshot({
    path: '/home/z/my-project/scripts/doc_sonido/cadena_audio.png',
    clip: { x: 0, y: 0, width: 1200, height: 620 },
  });
  await browser.close();
  console.log('PNG OK');
})();
