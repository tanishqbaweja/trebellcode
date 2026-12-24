// The unit tests load this file through tsx, which compiles JSX by the repository's own settings, and the repository has no tsconfig at its
// root: this gives it React's automatic runtime, which the app's build uses.
/** @jsxRuntime automatic */
import { Children, createContext, createElement, isValidElement, memo, use, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import { CheckIcon } from "@phosphor-icons/react/dist/csr/Check";
import { CopyIcon } from "@phosphor-icons/react/dist/csr/Copy";
import { ImageIcon } from "@phosphor-icons/react/dist/csr/Image";
import { WarningIcon } from "@phosphor-icons/react/dist/csr/Warning";
import Markdown, { defaultUrlTransform, type Components, type ExtraProps } from "react-markdown";
import remarkGfm from "remark-gfm";
import { pressOnce } from "../press/press-once";
import { t } from "../strings/strings";
import { markdownStream, type RecordStep } from "./blocks";
import { remarkSoftBreaks } from "./breaks";
import { writeClipboardText } from "./clipboard";
import { FileLinks, fileReference } from "./file-links";
import { externalHref } from "./links";
import { mayLoad, onPictures, showPicture, trustSite, webPicture, type WebPicture } from "./pictures";

// The model's text drawn as Markdown (CONV-TEXT-01, CONV-TEXT-02, CONV-STREAM-01): GitHub-flavoured, raw HTML kept as text (the renderer
// draws it as markup only with rehype-raw, which is not used), unsafe link protocols dropped by the renderer, a single line break kept
// (breaks.ts), and a link only when it is an absolute web or mail link (links.ts). A picture from the web waits for the person's press
// (CONV-TEXT-04, pictures.ts), so no text of the model's asks anything of a site by itself. A streaming text is drawn block by block
// (StreamingMarkdown): each block the stream has finished is parsed once and kept, and only the open tail after them is parsed again as
// text arrives (blocks.ts, the classic window's splitter). A code block offers Copy once it is closed. Each block of the text (a
// paragraph, a heading, a list, a quote, a table, a rule, a code block) that comes while the text streams fades in once, as its words
// first show, and never again.
//
// This module draws with no style of its own, so the unit tests draw it in Node: Markdown.tsx gives it the class names of its style sheet
// through LookContext.

/** The class names the drawing takes from its style sheet. */
export interface MarkdownLook {
  /** The element each drawing of a part of the text is in (md.block). */
  readonly block?: string | undefined;
  /** A block of the text that came while the text streamed, which fades in once. */
  readonly fresh?: string | undefined;
  /** A code block (code.block): its head with its language and Copy, and its code. */
  readonly code?: string | undefined;
  readonly codeHead?: string | undefined;
  readonly language?: string | undefined;
  readonly copy?: string | undefined;
  readonly refused?: string | undefined;
  readonly pre?: string | undefined;
  /** A link to a file, which opens it in place (md.file). */
  readonly file?: string | undefined;
  /** The place of a picture from the web (md.picture): its mark, its address and the person's choices, or the picture itself. */
  readonly picture?: string | undefined;
  readonly pictureAddress?: string | undefined;
}

export const LookContext = createContext<MarkdownLook>({});

// How long a code block's Copy reads Copied (CONV-TEXT-02).
const COPIED_MS = 1500;

/**
 * What a code block keeps across its drawings, by where it starts in the whole text: a child of a streamed text's open tail that is
 * still open when the text before it is cut off is drawn again in the new tail's element, and the code block it holds takes the outcome
 * of its last copy and the keyboard on its Copy along (CONV-TEXT-02, LEDGER-CONV-3).
 */
interface KeptCode {
  readonly refused: boolean;
  readonly copiedUntil: number;
  readonly focused: boolean;
}

/** What a streamed text keeps from one drawing to the next. */
export interface LiveText {
  /** The text the last drawing was given: a text that does not go on from it was read again or started over. */
  text: string;
  /**
   * How much of the text is on screen: what the last drawing painted. A block of the text first drawn while it starts at or past this
   * point is new, and fades in once; a block that starts before it holds words already shown, and does not.
   */
  shown: number;
  /** Each code block's copy outcome and keyboard focus, by where the block starts in the whole text. */
  readonly kept: Map<number, KeptCode>;
}

/** The text a part of a streamed text parses, as its blocks read it. */
export interface BlockSource {
  /** Where the part starts in the whole text. */
  readonly from: number;
  readonly text: string;
  /** Whether the part can no longer change: a finished block, or the last part of a text that has ended. */
  readonly final: boolean;
  readonly live: LiveText;
}

/** The source of the text a drawing parses: set by StreamingMarkdown for each part of a streamed text, and by the unit tests. */
export const SourceContext = createContext<BlockSource | null>(null);

/** An element's class names, leaving out the ones that are not set. */
const classNames = (...names: readonly (string | false | undefined)[]): string | undefined => names.filter(Boolean).join(" ") || undefined;

// The elements a parse draws at the top level of its text, its blocks, noted by a step that runs once the Markdown has become elements:
// an element drawn for one of them finds itself here, as a block that may fade in.
const TOP_LEVEL = new WeakSet<object>();
const noteTopLevel = () => (tree: { readonly children: readonly { readonly type: string }[] }) => {
  for (const child of tree.children) if (child.type === "element") TOP_LEVEL.add(child);
};

/**
 * Whether an element of the text fades in as it is first drawn (CONV-STREAM-01): a block at the top level of a streamed text that starts
 * at or past what is on screen, so its words show for the first time. It is settled as the element is first drawn. A block whose words
 * were already on screen does not fade, also when it is drawn in a new element: the open tail's children move into a new tail as the text
 * before them is cut off, and a text drawn for the first time with its words (a thread opened, a row scrolled back into view) counts them
 * all as shown.
 */
function useFades(node: ExtraProps["node"]): boolean {
  const source = use(SourceContext);
  const [fades] = useState(() => {
    const start = node?.position?.start.offset;
    return source !== null && node !== undefined && TOP_LEVEL.has(node) && start !== undefined && source.from + start >= source.live.shown;
  });
  return fades;
}

const OPENING_FENCE = /^[ \t]*(`{3,}|~{3,})/;
// A fence's closing line, inside any quote or list it stands in.
const CLOSING_FENCE = /^(?:[ \t]*>)*[ \t]*(`{3,}|~{3,})[ \t]*$/;
const LINE_ENDING = /^(?:\r\n?|\n)/;

/**
 * Whether the code block a text holds from start to end is closed, so the model no longer writes inside it: text that is not blank
 * follows it (it ended, and what comes next is a block of its own), or it is a fenced block whose closing fence has come, with the line
 * ending after it (until then the line could still become something else, such as ```js).
 */
export function codeClosed(text: string, start: number, end: number): boolean {
  if (/\S/.test(text.slice(end))) return true;
  const lines = text.slice(start, end).split(/\r\n|\r|\n/);
  const opening = OPENING_FENCE.exec(lines[0] ?? "")?.[1];
  const closing = lines.length > 1 ? CLOSING_FENCE.exec(lines.at(-1) ?? "")?.[1] : undefined;
  if (!opening || !closing) return false;
  return closing.charAt(0) === opening.charAt(0) && closing.length >= opening.length && LINE_ENDING.test(text.slice(end, end + 2));
}

/** The code's text, from the elements the renderer gives a code block. */
function codeText(children: ReactNode): string {
  return Children.toArray(children)
    .map(child => (typeof child === "string" ? child : isValidElement<{ children?: ReactNode }>(child) ? codeText(child.props.children) : ""))
    .join("");
}

/**
 * A closed code block's Copy (CONV-TEXT-02): it copies the code without its fence and reads Copied for 1.5 s, or Copy failed when the
 * clipboard refuses, until the next copy. A block drawn again in a new element takes the outcome of its last copy and the keyboard along.
 */
function CopyCode({ code, at, kept }: { readonly code: string; readonly at: number | null; readonly kept: Map<number, KeptCode> | null }) {
  const look = use(LookContext);
  const [held] = useState(() => (at === null ? undefined : kept?.get(at)));
  const [copied, setCopied] = useState(() => (held?.copiedUntil ?? 0) > Date.now());
  const [refused, setRefused] = useState(() => held?.refused === true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const left = (held?.copiedUntil ?? 0) - Date.now();
    if (left > 0) timer.current = setTimeout(() => setCopied(false), left);
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, [held]);
  // The element this one replaces leaves its note as it goes, in the same commit, before this one's layout effect runs.
  useLayoutEffect(() => {
    const note = at === null ? undefined : kept?.get(at);
    if (at !== null && note?.focused) {
      kept?.set(at, { ...note, focused: false });
      button.current?.focus({ preventScroll: true });
    }
    const element = button.current;
    return () => {
      if (at !== null && element !== null && document.activeElement === element) kept?.set(at, { refused: false, copiedUntil: 0, ...kept.get(at), focused: true });
    };
  }, [at, kept]);
  const copy = async (): Promise<void> => {
    const done = await writeClipboardText(code).catch(() => false);
    if (timer.current !== null) clearTimeout(timer.current);
    setCopied(done);
    setRefused(!done);
    if (at !== null) kept?.set(at, { refused: !done, copiedUntil: done ? Date.now() + COPIED_MS : 0, focused: false });
    if (done) timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  };
  const state = copied ? "copied" : refused ? "refused" : "idle";
  const Mark = copied ? CheckIcon : refused ? WarningIcon : CopyIcon;
  return (
    <button ref={button} type="button" className={[look.copy, refused && !copied ? look.refused : undefined].filter(Boolean).join(" ") || undefined} data-tb="code.copy" data-tb-state={state} onClick={() => void copy()}>
      <Mark aria-hidden="true" focusable="false" />
      <span>{t(copied ? "conv.code.copied" : refused ? "conv.code.copyFailed" : "conv.code.copy")}</span>
    </button>
  );
}

/** A code block (CONV-TEXT-02): its language, or Code, over the code, and Copy once it is closed. */
function CodeBlock({ children, node }: ComponentProps<"pre"> & ExtraProps) {
  const look = use(LookContext);
  const source = use(SourceContext);
  const fades = useFades(node);
  const first = Children.toArray(children)[0];
  const code = isValidElement<{ className?: string; children?: ReactNode }>(first) ? first : null;
  const language = /language-([\w+#.-]+)/.exec(code?.props.className ?? "")?.[1] ?? "";
  const start = node?.position?.start.offset;
  const end = node?.position?.end.offset;
  const closed = source === null || source.final || (start !== undefined && end !== undefined && codeClosed(source.text, start, end));
  return (
    <div className={classNames(look.code, fades && look.fresh)} data-tb="code.block" data-tb-state={closed ? "closed" : "open"}>
      <div className={look.codeHead}>
        <span className={look.language}>{language || t("conv.code.language")}</span>
        {closed && <CopyCode code={codeText(code?.props.children).replace(/\n$/, "")} at={source !== null && start !== undefined ? source.from + start : null} kept={source?.live.kept ?? null} />}
      </div>
      <pre className={look.pre}>{children}</pre>
    </div>
  );
}

/** A paragraph, a heading, a list, a quote, a table or a rule, drawn as its own element; at the top level of a streamed text it may fade in. */
function BlockElement({ node, className, ...props }: ExtraProps & { readonly className?: string | undefined; readonly children?: ReactNode }) {
  const look = use(LookContext);
  const fades = useFades(node);
  return createElement(node?.tagName ?? "div", { ...props, className: classNames(className, fades && look.fresh) });
}

/** A picture from the web once the person has let it load: on its way, there, or not to be had, which the person can ask for again. */
function PictureView({ picture, name, title }: { readonly picture: WebPicture; readonly name: string; readonly title: string | undefined }) {
  const look = use(LookContext);
  const [state, setState] = useState<"loading" | "shown" | "failed">("loading");
  const [tries, setTries] = useState(0);
  return (
    <span className={state === "shown" ? undefined : look.picture} tabIndex={-1} data-tb="md.picture" data-tb-state={state}>
      {state !== "shown" && <PictureName picture={picture} name={name} />}
      {state !== "shown" && <span role="status">{t(state === "loading" ? "conv.picture.loading" : "conv.picture.failed")}</span>}
      {state === "failed"
        ? <button type="button" data-tb="md.picture.show" onClick={pressOnce(() => { setTries(tries + 1); setState("loading"); })}>{t("conv.picture.show")}</button>
        : <img key={tries} src={picture.href} alt={name} title={title || picture.href} hidden={state !== "shown"} referrerPolicy="no-referrer" onLoad={() => setState("shown")} onError={() => setState("failed")} />}
    </span>
  );
}

function PictureName({ picture, name }: { readonly picture: WebPicture; readonly name: string }) {
  const look = use(LookContext);
  return <span className={look.pictureAddress} data-tb-data=""><ImageIcon aria-hidden="true" focusable="false" />{name && `${name} `}{picture.href}</span>;
}

/**
 * A picture in the text (CONV-TEXT-04). One from the web shows its address until the person lets it load. Any other address, as a path, is
 * asked of nobody: its name reads as text, as a link to a path does.
 */
function MarkdownPicture({ src, alt, title }: ComponentProps<"img"> & ExtraProps) {
  const look = use(LookContext);
  const picture = useMemo(() => webPicture(typeof src === "string" ? src : null), [src]);
  const loads = useSyncExternalStore(onPictures, () => picture !== null && mayLoad(picture), () => false);
  const place = useRef<HTMLSpanElement>(null);
  const pressed = useRef(false);
  const name = alt ?? "";
  // The button that was pressed goes with the choice. The keyboard stays where it was: on the picture.
  useLayoutEffect(() => {
    if (loads && pressed.current) (place.current?.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true });
    pressed.current = false;
  }, [loads]);
  if (!picture) return <span data-tb="md.pictureText" title={typeof src === "string" && src ? src : undefined}>{name || src}</span>;
  // The picture can stand inside a link: a press for it is not the link's.
  const choose = (choice: (picture: WebPicture) => void) => pressOnce<MouseEvent>(event => {
    event.preventDefault();
    pressed.current = true;
    choice(picture);
  });
  return (
    <span ref={place}>
      {loads ? <PictureView picture={picture} name={name} title={title} /> : (
        <span className={look.picture} data-tb="md.picture" data-tb-state="waiting">
          <PictureName picture={picture} name={name} />
          <button type="button" data-tb="md.picture.show" onClick={choose(showPicture)}>{t("conv.picture.show")}</button>
          <button type="button" data-tb="md.picture.always" onClick={choose(trustSite)}>{t("conv.picture.always", { site: picture.site })}</button>
        </span>
      )}
    </span>
  );
}

/** A link: one that opens, in a new tab that cannot reach back to the app, only when it is an absolute web or mail link (CONV-TEXT-01). */
function MarkdownLink({ href, children }: ComponentProps<"a"> & ExtraProps): ReactNode {
  const external = externalHref(href);
  const openFile = use(FileLinks), look = use(LookContext);
  // A picture that is a link's face stands beside the link, which keeps its name: a button in a link would be two targets in one.
  const parts = Children.toArray(children);
  const pictures = parts.filter(part => isValidElement<{ alt?: string }>(part) && part.type === MarkdownPicture);
  if (external && pictures.length) {
    const words = parts.filter(part => !pictures.includes(part));
    const names = pictures.map(part => (isValidElement<{ alt?: string }>(part) ? part.props.alt : "")).filter(Boolean).join(" ");
    return <>{createElement(MarkdownLink, { href }, words.length ? words : names || external)} {pictures}</>;
  }
  // A file of the project's opens where the reply names it (CONV-FILE-01).
  const file = !external && openFile ? fileReference(href) : null;
  if (file && openFile) {
    return (
      <button type="button" className={look.file} data-tb="md.file" title={href} onClick={() => openFile(file)}>
        {children}
      </button>
    );
  }
  if (!external) {
    return (
      <span data-tb="md.linkText" title={href || undefined}>
        {children}
      </span>
    );
  }
  return (
    <a href={external} target="_blank" rel="noopener noreferrer" title={external} data-tb="md.link">
      {children}
    </a>
  );
}

// Every kind of block the text can hold at its top level is drawn by a component of the renderer's own, which may fade it in.
const COMPONENTS: Components = {
  a: MarkdownLink,
  img: MarkdownPicture,
  pre: CodeBlock,
  p: BlockElement,
  h1: BlockElement,
  h2: BlockElement,
  h3: BlockElement,
  h4: BlockElement,
  h5: BlockElement,
  h6: BlockElement,
  ul: BlockElement,
  ol: BlockElement,
  blockquote: BlockElement,
  table: BlockElement,
  hr: BlockElement,
};
const REHYPE_PLUGINS = [noteTopLevel];
// The renderer drops the target of a link whose scheme it does not know, and takes a drive's letter for one.
const keptTarget = (target: string): string => (fileReference(target) ? target : defaultUrlTransform(target));

/** A remark step that tells the length of each text parsed: a test build's parse count (PERF-P2). */
const counted = (onParse: (length: number) => void) => () => (_tree: unknown, file: { readonly value: unknown }) => {
  onParse(String(file.value).length);
};

export interface MarkdownTextProps {
  readonly text: string;
  /** For a streamed text's open tail: the remark step that records the tail's blocks as it is parsed (blocks.ts). */
  readonly record?: (() => RecordStep) | null;
  /** In a test build, told the length of each text parsed. */
  readonly onParse?: ((length: number) => void) | null;
}

/**
 * One parse of a text, drawn. record sees the parsed tree before its soft breaks become line breaks, which turn a block of raw HTML into a
 * paragraph with no place in the text.
 */
export const MarkdownText = memo(function MarkdownText({ text, record = null, onParse = null }: MarkdownTextProps) {
  const plugins = [remarkGfm, ...(onParse ? [counted(onParse)] : []), ...(record ? [record] : []), remarkSoftBreaks];
  return (
    <Markdown remarkPlugins={plugins} rehypePlugins={REHYPE_PLUGINS} components={COMPONENTS} urlTransform={keptTarget}>
      {text}
    </Markdown>
  );
});

/** A part of a streamed text, each drawn in its own element: a finished block, the open tail, or the whole text. */
interface Part {
  /** Where the part starts in the whole text: its element's key. */
  readonly from: number;
  readonly text: string;
  readonly final: boolean;
  /** For the open tail: the remark step that records its blocks as it is parsed (blocks.ts). */
  readonly record: (() => RecordStep) | null;
}

interface BlockProps extends Part {
  readonly live: LiveText;
  readonly onParse: ((length: number) => void) | null;
}

/** One part of a text in its own element (md.block): a finished block, or the open tail. */
const Block = memo(function Block({ from, text, final, live, record, onParse }: BlockProps) {
  const look = use(LookContext);
  const source = useMemo<BlockSource>(() => ({ from, text, final, live }), [from, text, final, live]);
  return (
    <div className={look.block} data-tb="md.block" data-tb-state={final ? "finished" : "open"}>
      <SourceContext value={source}>
        <MarkdownText text={text} record={record} onParse={onParse} />
      </SourceContext>
    </div>
  );
});

/** How many characters two texts share from their start. */
function sharedLength(one: string, other: string): number {
  let length = 0;
  while (length < one.length && length < other.length && one.charCodeAt(length) === other.charCodeAt(length)) length += 1;
  return length;
}

export interface StreamingMarkdownProps {
  readonly text: string;
  /** Whether the text has ended: its last block is finished, and each of its code blocks closed. */
  readonly done: boolean;
  /** In a test build, told the length of each text parsed: the parse count PERF-P2 is held by. */
  readonly onParse?: ((length: number) => void) | null;
}

/**
 * A text as it streams, block by block (CONV-STREAM-01). Each block the stream has finished is its own memoized drawing, parsed once, and
 * only the open tail is parsed again as text arrives. The finished blocks and the tail are one list keyed by where each starts, so the
 * tail's element, keyed by where the tail starts, becomes the finished block that starts there as the text after it is cut off, and what
 * is on screen stays in place. A tail that turns out to define a link or a footnote has the whole text drawn as one part, in the element
 * of the part that starts the text, before that frame is painted. A child of the tail that is still open when the text before it is cut
 * off moves into the new tail and is drawn again there, and each code block's copy outcome and keyboard focus go with it, until the text
 * starts again.
 *
 * Each block of the text fades in once, as its words first show (useFades). A text drawn for the first time with its words (a thread
 * opened, the page loaded again) or drawn again (a scroll, a thread opened again) draws as it stands, so a text already shown never fades
 * again; a tail with no text yet (a segment that just opened) has no element, and its first blocks are new.
 */
export const StreamingMarkdown = memo(function StreamingMarkdown({ text, done, onParse = null }: StreamingMarkdownProps) {
  // The stream's cut and what is on screen change as it draws, which the React Compiler cannot follow, so it leaves this component as
  // written.
  "use no memo";
  const [stream] = useState(markdownStream);
  const [live] = useState<LiveText>(() => ({ text, shown: text.length, kept: new Map<number, KeptCode>() }));
  const [, again] = useReducer((count: number) => count + 1, 0);
  // Once a drawing is on screen, its text is what the next drawing's new blocks are told from. A drawing whose tail turns out to define a
  // link or a footnote is drawn again whole before it is painted, so what is on screen is still what the drawing before it showed.
  useLayoutEffect(() => {
    if (stream.wantsWhole()) again();
    else live.shown = text.length;
  });
  const { whole, blocks, from } = stream.step(text);
  // A text that does not go on from the one drawn last was read again or started over: its code blocks start again, and only what it
  // shares with the text on screen counts as shown.
  if (!text.startsWith(live.text)) {
    live.kept.clear();
    live.shown = Math.min(live.shown, sharedLength(live.text, text));
  }
  live.text = text;
  const parts: Part[] = whole ? [{ from: 0, text, final: done, record: null }] : blocks.map(block => ({ from: block.from, text: block.text, final: true, record: null }));
  if (!whole && from < text.length) parts.push({ from, text: text.slice(from), final: done, record: stream.record });
  return parts.map(part => <Block key={part.from} from={part.from} text={part.text} final={part.final} live={live} record={part.record} onParse={onParse} />);
});
