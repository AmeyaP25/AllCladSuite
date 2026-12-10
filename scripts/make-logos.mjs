// Builds transparent logo variants from the official All-Clad logo (public/brand/logo-dark.jpg).
import sharp from "sharp";

const src = "public/brand/logo-dark.jpg";
const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

function variant(darkTo) {
  const out = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const isRed = r > 140 && g < 110 && b < 130;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (isRed) {
      out[i] = 190; out[i + 1] = 13; out[i + 2] = 62;
      out[i + 3] = Math.min(255, Math.round((255 - g) * 1.25));
    } else {
      out[i] = darkTo[0]; out[i + 1] = darkTo[1]; out[i + 2] = darkTo[2];
      out[i + 3] = Math.max(0, Math.min(255, Math.round((255 - lum) * 1.1)));
    }
  }
  return out;
}

for (const [name, color] of [["logo-white.png", [255, 255, 255]], ["logo-black.png", [17, 17, 17]]]) {
  await sharp(variant(color), { raw: { width: info.width, height: info.height, channels: 4 } })
    .trim({ threshold: 1 })
    .png()
    .toFile(`public/brand/${name}`);
}
console.log("done");
