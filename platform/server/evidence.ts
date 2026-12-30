import sharp from "sharp";
import { z } from "zod";
import { sports } from "../shared/scoring";
import { levels } from "../shared/onboarding";
export const startingSport = z.discriminatedUnion("method", [
  z.strictObject({
    sport: z.enum(sports),
    method: z.literal("level"),
    level: z.enum(levels),
  }),
  z.strictObject({
    sport: z.enum(sports),
    method: z.literal("external"),
    provider: z.string().trim().min(2).max(80),
    rating: z.number().nonnegative().max(10000000),
    screenshot: z.string().max(7000000).base64(),
  }),
]);
export async function cleanScreenshot(base64: string) {
  const bytes = Buffer.from(base64, "base64");
  if (!bytes.length || bytes.length > 5 * 1024 * 1024) throw Error("size");
  const image = sharp(bytes, { limitInputPixels: 24000000, failOn: "warning" });
  const info = await image.metadata();
  if (!["jpeg", "png", "webp"].includes(info.format) || (info.pages ?? 1) > 1)
    throw Error("format");
  return image
    .rotate()
    .resize({
      width: 1920,
      height: 1920,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 86 })
    .toBuffer();
}
