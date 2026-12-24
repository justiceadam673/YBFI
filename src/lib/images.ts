/** Draws part of a picture as a JPEG. Throws when the browser can't read it. */
const drawJpeg = async (file: Blob, quality: number, fit: (width: number, height: number) => { x: number; y: number; w: number; h: number; width: number; height: number }) => {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This picture can't be read. Please choose a JPG, PNG or WEBP.");
  });
  const { x, y, w, h, width, height } = fit(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This picture can't be prepared on this device.");
  // JPEG has no transparency; without this, see-through parts turn black.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, x, y, w, h, 0, 0, width, height);
  bitmap.close();
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("This picture can't be prepared on this device."))), "image/jpeg", quality)
  );
};

/** Turns a picture into a JPEG, so that every phone and browser can show it. */
export const toJpeg = async (file: File): Promise<Blob> =>
  file.type === "image/jpeg" ? file : drawJpeg(file, 0.92, (width, height) => ({ x: 0, y: 0, w: width, h: height, width, height }));

const FACE_SIZE = 512;

/** The middle square of a photo, small enough to keep one for every member (well under 100 KB). */
export const toProfilePhoto = (file: Blob): Promise<Blob> =>
  drawJpeg(file, 0.8, (width, height) => {
    const side = Math.min(width, height);
    const size = Math.min(side, FACE_SIZE);
    return { x: (width - side) / 2, y: (height - side) / 2, w: side, h: side, width: size, height: size };
  });

export const jpegName = (file: File) => `${file.name.replace(/\.[^/.]+$/, "")}.jpg`;
