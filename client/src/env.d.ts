// Build-time settings read from the environment by Vite (only VITE_* variables reach the client,
// and they end up in the public game files: never put secrets in them).
interface ImportMetaEnv {
  /**
   * Game server on another origin, e.g. `wss://taxibe-server.onrender.com`. Unset: the page's
   * own host under the `path` of client/network.json (development proxy, reverse proxy).
   */
  readonly VITE_GAME_SERVER_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
