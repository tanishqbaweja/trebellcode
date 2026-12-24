import { useState } from "react";
import { wholePath } from "../markdown/file-links";
import { pressOnce } from "../press/press-once";
import type { StepPicture } from "../protocol/wire";
import { t } from "../strings/strings";
import styles from "./Conversation.module.css";

// The pictures of a step (CONV-PICTURE-01): a screenshot a tool took, a picture the agent looked at, one it made. Each shows small under
// the step's line, all at one height, so nothing below moves as they load, and large in its place once it is pressed.

export interface StepPicturesProps {
  readonly pictures: readonly StepPicture[];
  readonly threadId: string;
  /** The thread's folder and environment, where a picture's path is. */
  readonly folder: string | null;
  readonly environmentId: string | null;
  readonly large: (index: number) => boolean;
  readonly toggle: (index: number, large: boolean) => void;
}

/** Where the window reads a picture: in the thread's own pictures, or a file as the server gives any file of a folder. */
function pictureSource(picture: StepPicture, { threadId, folder, environmentId }: Pick<StepPicturesProps, "threadId" | "folder" | "environmentId">): string {
  if ("url" in picture) return picture.url;
  if ("id" in picture) return `/api/thread-picture?${new URLSearchParams({ threadId, id: picture.id }).toString()}`;
  // A picture can lie outside the project (Codex keeps those it makes in its own home), so the folder it is asked in is its own.
  const path = wholePath(picture.path, folder);
  return `/api/workspace/raw?${new URLSearchParams({ root: path.replace(/[^\\/]*$/, ""), path, ...(environmentId ? { environmentId } : {}) }).toString()}`;
}

export function StepPictures({ pictures, large, toggle, ...place }: StepPicturesProps) {
  return (
    <div className={styles.pictures} data-tb="step.pictures">
      {pictures.map((picture, index) => <OnePicture key={index} src={pictureSource(picture, place)} large={large(index)} onPress={() => toggle(index, !large(index))} />)}
    </div>
  );
}

function OnePicture({ src, large, onPress }: { readonly src: string; readonly large: boolean; readonly onPress: () => void }) {
  const [gone, setGone] = useState(false);
  if (gone) return <p className={styles.why} data-tb="step.picture" data-tb-state="failed">{t("conv.picture.failed")}</p>;
  return (
    <button type="button" className={large ? styles.pictureLarge : styles.picture} data-tb="step.picture" data-tb-state={large ? "large" : "small"} aria-expanded={large} aria-label={t(large ? "conv.step.pictureSmall" : "conv.step.pictureLarge")} onClick={pressOnce(onPress)}>
      <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setGone(true)} />
    </button>
  );
}
