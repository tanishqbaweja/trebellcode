import type { AnchorHTMLAttributes, MouseEvent } from "react";
import { BASE, navigate } from "./router";
import { routePath, type Route } from "./routes";

export interface RouteLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  readonly to: Route;
}

/**
 * A link to a route of the new UI. A plain press shows the route in place; a press with a modifier key, or with another button, does
 * what the browser does with a link (a new tab or window), since the href is the route's own address.
 */
export function RouteLink({ to, onClick, children, ...rest }: RouteLinkProps) {
  const follow = (event: MouseEvent<HTMLAnchorElement>): void => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || rest.target) return;
    event.preventDefault();
    navigate(to);
  };
  return (
    <a {...rest} href={routePath(to, BASE)} onClick={follow}>
      {children}
    </a>
  );
}
