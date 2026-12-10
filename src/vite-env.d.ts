/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Comma-separated sidebar link ids to hide. See src/config.ts. */
  readonly VITE_MTM_HIDDEN_NAV_ITEMS?: string;
}

declare global {
  interface Window {
    /** Backend base URL, set by the Care FE host. */
    CARE_API_URL: string;
    /** The host's auth context. React is shared, so useContext() works here. */
    AuthUserContext?: React.Context<unknown>;
  }
}

export {};
