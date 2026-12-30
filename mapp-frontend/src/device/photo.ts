// Image edits happen on the phone before upload: the backend stores files as they arrive
// (multipart "image", JPEG/PNG/WebP, at most 5 MB) and has no crop or rotate.
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import type { ImageFile } from "../api";

/** Catalog photo frame, width / height (same as PHOTO_RATIO in ui.tsx). */
const FRAME = 384 / 432;
/** Long enough for a sharp full-width photo, small enough to stay far below 5 MB. */
const MAX_WIDTH = 1200;

/** Rotates a local photo by 90° clockwise and returns the new local URI. */
export async function rotatePhoto(uri: string) {
  const ref = await ImageManipulator.manipulate(uri).rotate(90).renderAsync();
  // Kept near-lossless; the final compression happens once, in preparePhoto.
  return (await ref.saveAsync({ compress: 0.95, format: SaveFormat.JPEG })).uri;
}

/**
 * The upload file for a photo as the editor previews it: cover-fitted into the catalog
 * frame and scaled by zoom around the centre. Output: JPEG, at most 1200 px wide.
 */
export async function preparePhoto(uri: string, zoom = 1): Promise<ImageFile> {
  const source = await ImageManipulator.manipulate(uri).renderAsync();
  const { width: w, height: h } = source;
  // The largest centred FRAME-shaped area ("cover"), then the part visible at this zoom.
  let cw = w;
  let ch = w / FRAME;
  if (ch > h) {
    ch = h;
    cw = h * FRAME;
  }
  cw /= Math.max(1, zoom);
  ch /= Math.max(1, zoom);
  const crop = {
    originX: Math.max(0, Math.round((w - cw) / 2)),
    originY: Math.max(0, Math.round((h - ch) / 2)),
    width: Math.min(w, Math.round(cw)),
    height: Math.min(h, Math.round(ch)),
  };
  const ctx = ImageManipulator.manipulate(source).crop(crop);
  if (crop.width > MAX_WIDTH) ctx.resize({ width: MAX_WIDTH });
  const out = await (await ctx.renderAsync()).saveAsync({ compress: 0.82, format: SaveFormat.JPEG });
  return { uri: out.uri, mime: "image/jpeg" };
}
