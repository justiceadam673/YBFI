import { toast } from "sonner";

/** Hands something made in the browser to the person, as a download or through their phone's share menu. */
export function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function shareFile(file: File) {
  try {
    await navigator.share({ files: [file] });
  } catch (error) {
    // Closing the share sheet is not a failure.
    if ((error as Error).name !== "AbortError") toast.error("Sharing did not work. Please download it instead.");
  }
}

export const canShareFile = (name: string, type: string) => Boolean(navigator.canShare?.({ files: [new File([], name, { type })] }));
