import { pressOnce } from "../press/press-once";
import type { ReplyOffer } from "./marks";
import styles from "./ReplyFile.module.css";

// What a reply offers to go on with (CONV-MARK-01): the next steps Codex suggests, each a button, and the templates it has, each a card. A
// press puts the words into the message box, where the person can change them, and sends nothing.

export function ReplyOffers({ offers, onPick }: { readonly offers: readonly ReplyOffer[]; readonly onPick: (prompt: string) => void }) {
  const rows = (["step", "template"] as const).map(kind => offers.filter(offer => offer.kind === kind)).filter(row => row.length > 0);
  return (
    <div className={styles.offers} data-tb="reply.offers">
      {rows.map((row, at) => (
        <div key={at} className={styles.offersRow}>
          {row.map(({ kind, title, detail, prompt }, index) => (
            <button key={index} type="button" className={kind === "template" ? styles.template : styles.step} data-tb="reply.offer" data-tb-kind={kind} title={prompt} onClick={pressOnce(() => onPick(prompt))}>
              <span>{title}</span>
              {detail && <span className={styles.detail}>{detail}</span>}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
