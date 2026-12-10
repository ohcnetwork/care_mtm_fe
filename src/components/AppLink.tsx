import type { AnchorHTMLAttributes, MouseEvent } from "react";

import { useGo } from "@/hooks/useGo";

/**
 * A real link that the host router handles without a page reload. Modified
 * clicks (new tab, new window) keep the browser's own behaviour.
 */
export function AppLink({
  to,
  onClick,
  ...props
}: { to: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  const go = useGo();
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    go(to);
  };
  return <a href={to} onClick={handleClick} {...props} />;
}
