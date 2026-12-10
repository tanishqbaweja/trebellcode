import { RouteLink } from "../router/RouteLink";
import { t } from "../strings/strings";
import { GALLERY_ENTRIES } from "./entries";
import styles from "./Gallery.module.css";

/** The development gallery: its index at /next/gallery, and each entry on the whole window at /next/gallery/<id>. */
export default function Gallery({ entry }: { readonly entry: string | null }) {
  if (entry === null) return <GalleryIndex />;
  const found = GALLERY_ENTRIES.find(item => item.id === entry);
  if (!found) return <GalleryMissing entry={entry} />;
  return <found.Component />;
}

function GalleryIndex() {
  return (
    <main className={styles.page} data-tb="gallery">
      <h1 className={styles.title}>{t("gallery.title")}</h1>
      <p className={styles.intro}>{t("gallery.intro")}</p>
      <ul className={styles.list}>
        {GALLERY_ENTRIES.map(item => (
          <li key={item.id}>
            <RouteLink className={styles.link} to={{ name: "gallery", entry: item.id }} data-tb="gallery.entry" data-tb-entry={item.id}>
              {t(item.title)}
            </RouteLink>
          </li>
        ))}
      </ul>
    </main>
  );
}

function GalleryMissing({ entry }: { readonly entry: string }) {
  return (
    <main className={styles.page} data-tb="gallery">
      <h1 className={styles.title}>{t("gallery.title")}</h1>
      <p className={styles.intro}>{t("gallery.missing", { entry })}</p>
      <RouteLink className={styles.link} to={{ name: "gallery", entry: null }}>
        {t("gallery.index")}
      </RouteLink>
    </main>
  );
}
