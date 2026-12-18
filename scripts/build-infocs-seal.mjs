import sharp from "sharp";
import { mkdirSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outPng = join(root, "public/seals/vendor-seal.png");
const outJson = join(root, "src/data/default-vendor-seal.json");

mkdirSync(dirname(outJson), { recursive: true });

const svg = `
<svg width="320" height="320" xmlns="http://www.w3.org/2000/svg">
  <circle cx="160" cy="160" r="148" fill="none" stroke="#c41e3a" stroke-width="8"/>
  <circle cx="160" cy="160" r="132" fill="none" stroke="#c41e3a" stroke-width="3"/>
  <text x="160" y="118" text-anchor="middle" font-family="Malgun Gothic, Apple SD Gothic Neo, sans-serif" font-size="26" font-weight="700" fill="#c41e3a">인포씨에스</text>
  <text x="160" y="168" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#1e3a5f">INFOCS</text>
  <text x="160" y="210" text-anchor="middle" font-family="Malgun Gothic, sans-serif" font-size="18" fill="#c41e3a">전자계약인</text>
</svg>
`;

const outBuf = await sharp(Buffer.from(svg))
  .resize(280, 280, {
    fit: "contain",
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  })
  .png({ compressionLevel: 9 })
  .toBuffer();

await sharp(outBuf).toFile(outPng);

writeFileSync(
  outJson,
  JSON.stringify({
    dataUrl: `data:image/png;base64,${outBuf.toString("base64")}`,
  }),
);

console.log("wrote INFOCS seal", outPng, outBuf.length, "bytes");