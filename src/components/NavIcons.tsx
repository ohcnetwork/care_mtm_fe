import type { ReactNode } from "react";

/**
 * Care FE's two-tone sidebar icons: a muted layer under a solid one. They
 * render in the host's sidebar, outside the plugin's style container, so the
 * classes are the exact ones Care FE's own sidebar icons use.
 */
function NavIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className="size-4 shrink-0 text-soft-foreground [--sidebar-icon-muted-opacity:0.32] dark:[--sidebar-icon-muted-opacity:0.5] in-data-[active=true]:text-primary in-data-[icon-active=true]:text-primary"
    >
      {children}
    </svg>
  );
}

/** A muted house with a family in it. */
export function HouseholdsNavIcon() {
  return (
    <NavIcon>
      <path
        opacity="var(--sidebar-icon-muted-opacity, 0.32)"
        d="M7.2 1.5a1.2 1.2 0 0 1 1.6 0l5.6 4.9c.4.35.6.85.6 1.37V13a1.8 1.8 0 0 1-1.8 1.8H3.2A1.8 1.8 0 0 1 1.4 13V7.77c0-.52.22-1.02.6-1.37z"
      />
      <circle cx="6.1" cy="8.2" r="1.35" />
      <path d="M3.7 14.8v-1.6a2.4 2.4 0 0 1 4.8 0v1.6z" />
      <circle cx="10.6" cy="9.4" r="1.05" />
      <path d="M8.8 14.8v-1.1a1.8 1.8 0 0 1 3.6 0v1.1z" />
    </NavIcon>
  );
}

/** Two people: a muted one behind a solid one. */
export function PeopleNavIcon() {
  return (
    <NavIcon>
      <path
        opacity="var(--sidebar-icon-muted-opacity, 0.32)"
        d="M10.6 8.4c2.3 0 4.1 1.7 4.1 3.9v1.3c0 .7-.5 1.2-1.2 1.2H7.7c-.7 0-1.2-.5-1.2-1.2v-1.3c0-2.2 1.8-3.9 4.1-3.9z"
      />
      <circle
        opacity="var(--sidebar-icon-muted-opacity, 0.32)"
        cx="10.6"
        cy="4.6"
        r="2.4"
      />
      <path d="M5.4 8.2c2.4 0 4.3 1.8 4.3 4.1v1.5c0 .6-.5 1-1 1H2.1c-.6 0-1-.4-1-1v-1.5c0-2.3 1.9-4.1 4.3-4.1z" />
      <circle cx="5.4" cy="4.2" r="2.6" />
    </NavIcon>
  );
}
