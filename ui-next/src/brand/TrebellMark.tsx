import { HeadphonesIcon } from "@phosphor-icons/react/dist/csr/Headphones";

/**
 * Trebell's mark, as direction A draws it beside the name. It is drawn inline from the bundle, so the error screen, which may make no
 * request, can show it too.
 */
export function TrebellMark({ className }: { readonly className?: string }) {
  return <HeadphonesIcon className={className} aria-hidden="true" focusable="false" />;
}
