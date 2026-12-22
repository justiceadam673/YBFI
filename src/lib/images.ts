/** Turns a picture into a JPEG, so that every phone and browser can show it. Throws when the browser can't read it. */
export const toJpeg = async (file: File): Promise<Blob> => {
  if (file.type === "image/jpeg") return file;
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This picture can't be read. Please choose a JPG, PNG or WEBP.");
  });
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This picture can't be prepared on this device.");
  // JPEG has no transparency; without this, see-through parts turn black.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("This picture can't be prepared on this device."))), "image/jpeg", 0.92)
  );
};

export const jpegName = (file: File) => `${file.name.replace(/\.[^/.]+$/, "")}.jpg`;
