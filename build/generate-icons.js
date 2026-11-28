// build/generate-icons.js
// Renders the PNG icons and the social preview image from the SVG masters.
// Build-time only: sharp is a dev dependency and never reaches the browser.
//
//   npm install
//   npm run icons

const { copyFile, mkdir } = require("node:fs/promises");
const path = require("node:path");
const sharp = require("sharp");

const root = path.join(__dirname, "..");
const master = (name) => path.join(__dirname, "svg", name);
const asset = (name) => path.join(root, "assets", name);

const TARGETS = [
  ["icon.svg", "icons/icon-192.png", 192, 192],
  ["icon.svg", "icons/icon-512.png", 512, 512],
  ["icon-maskable.svg", "icons/icon-maskable-512.png", 512, 512],
  ["icon-apple.svg", "icons/apple-touch-icon.png", 180, 180],
  ["icon.svg", "favicon-32.png", 32, 32],
  // The OG image uses the Inter font if it is installed (else Arial).
  ["og-image.svg", "og-image.png", 1200, 630],
];

async function main() {
  await mkdir(asset("icons"), { recursive: true });
  await copyFile(master("icon.svg"), asset("favicon.svg"));

  for (const [source, output, width, height] of TARGETS) {
    await sharp(master(source), { density: 144 })
      .resize(width, height)
      .png()
      .toFile(asset(output));
    console.log(`assets/${output}  ${width}x${height}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
