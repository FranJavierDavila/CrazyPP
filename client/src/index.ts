import { RemoteRoster } from './remoteRoster.js';
import { isServerModeEnabled, ServerLink } from './serverLink.js';
import { VoiceMesh } from './voice.js';

let _T: any = null;
let _DIMS: any = null;

export function initServerNet({ T, DIMS }: { T?: any; DIMS?: any } = {}): void {
  if (T) _T = T;
  if (DIMS) _DIMS = DIMS;
}

export const PP_SRV = {
  ServerLink,
  RemoteRoster,
  VoiceMesh,
  init: initServerNet,
  enabled: isServerModeEnabled,
  version: '2.0.0',
  getConfig: () => ({ T: _T, DIMS: _DIMS }),
};

const g = (typeof window !== 'undefined' ? window : globalThis) as any;
g.PP_SRV = PP_SRV;

export { ServerLink, RemoteRoster, VoiceMesh, isServerModeEnabled as enabled };
