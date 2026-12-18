export {};

declare global {
  interface Window {
    PP_GAME_SERVER?: string;
    PP_NET_MODE?: 'auto' | 'server' | 'p2p';
    PP_ICE_ENDPOINT?: string;
    PP_SRV?: {
      ServerLink: any;
      RemoteRoster: any;
      VoiceMesh: any;
      init: (opts?: { T?: any; DIMS?: any }) => void;
      enabled: () => boolean;
      version: string;
    };
  }
}
