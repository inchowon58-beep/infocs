import sharp from "sharp";
import { mkdirSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "public/seals/source.png");
const outPng = join(root, "public/seals/vendor-seal.png");
const outJson = join(root, "src/data/default-vendor-seal.json");

mkdirSync(dirname(outJson), { recursive: true });

const trimmedBuf = await sharp(src).trim({ threshold: 15 }).toBuffer();
const { width: tw = 862, height: th = 460 } = await sharp(trimmedBuf).metadata();

/** 우측 하단 사각 인영만 (외곽 테두리 선 제외) */
const cropSide = 162;
const left = tw - cropSide - 10;
const top = th - cropSide - 22;
const transparent = { r: 255, g: 255, b: 255, alpha: 0 };

const outBuf = await sharp(trimmedBuf)
  .extract({
    left: Math.max(0, left),
    top: Math.max(0, top),
    width: Math.min(cropSide, tw - left),
    height: Math.min(cropSide, th - top),
  })
  .trim({ threshold: 18 })
  .resize(280, 280, { fit: "inside", background: transparent })
  .extend({ top: 10, bottom: 10, left: 10, right: 10, background: transparent })
  .png({ compressionLevel: 9 })
  .toBuffer();

await sharp(outBuf).toFile(outPng);

writeFileSync(
  outJson,
  JSON.stringify({ dataUrl: `data:image/png;base64,${outBuf.toString("base64")}` }),
);

console.log("wrote", outPng, outBuf.length, "bytes", { tw, th, left, top, cropSide });