import type { Design } from "./types";

/** Designs and photos are kept in this browser only, so they take no room in the site's database. */
export interface Draft {
  id: string;
  name: string;
  updated: number;
  design: Design;
  thumb: string;
}
/** Kept on every change, so closing the page loses nothing. */
export const LAST = "last";

const done = <T,>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

let opened: Promise<IDBDatabase> | null = null;
const open = () =>
  (opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("ybfi-studio", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("drafts", { keyPath: "id" });
      request.result.createObjectStore("pictures");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    opened = null;
    throw error;
  }));
const store = async (name: "drafts" | "pictures", mode: IDBTransactionMode) => (await open()).transaction(name, mode).objectStore(name);

export const readDraft = async (id: string) => done<Draft | undefined>((await store("drafts", "readonly")).get(id));
export const listDrafts = async () =>
  (await done<Draft[]>((await store("drafts", "readonly")).getAll())).filter((draft) => draft.id !== LAST).sort((a, b) => b.updated - a.updated);
export const saveDraft = async (draft: Draft) => void (await done((await store("drafts", "readwrite")).put(draft)));
export const savePicture = async (key: string, picture: Blob) => void (await done((await store("pictures", "readwrite")).put(picture, key)));
export const readPicture = async (key: string) => done<Blob | undefined>((await store("pictures", "readonly")).get(key));

export const OWN = "own:";
export const picturesIn = (design: Design) => [...new Set([...design.photos.filter(Boolean), ...design.elements.flatMap((element) => (element.kind === "photo" && element.asset ? [element.asset] : []))])];

export async function deleteDraft(id: string) {
  await done((await store("drafts", "readwrite")).delete(id));
  await tidyPictures();
}
/** Removes the photos that no design uses any more. */
export async function tidyPictures() {
  const used = new Set((await done<Draft[]>((await store("drafts", "readonly")).getAll())).flatMap((draft) => picturesIn(draft.design)));
  const pictures = await store("pictures", "readwrite");
  for (const key of await done(pictures.getAllKeys())) if (!used.has(String(key))) await done(pictures.delete(key));
}
