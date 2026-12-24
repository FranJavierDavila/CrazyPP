export class VoiceMesh {
  private peers = new Map<string, RTCPeerConnection>();
  private iceQueues = new Map<string, RTCIceCandidateInit[]>();
  private micStream: MediaStream | null = null;
  private remoteAudio: HTMLAudioElement | null = null;
  micOn = true;
  voiceState: 'off' | 'asking' | 'on' | 'denied' | 'error' = 'off';

  constructor(
    private readonly sendSignal: (toSid: string, pay: unknown) => void,
    private readonly getIceServers: () => RTCIceServer[] | Promise<RTCIceServer[]>,
  ) {}

  async initMic(): Promise<MediaStream | null> {
    if (this.micStream) return this.micStream;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.voiceState = 'error';
      return null;
    }
    this.voiceState = 'asking';
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      this.micStream = stream;
      this.voiceState = 'on';
      for (const t of stream.getAudioTracks()) t.enabled = this.micOn;
      return stream;
    } catch {
      this.voiceState = 'denied';
      return null;
    }
  }

  toggleMic(): boolean {
    this.micOn = !this.micOn;
    if (this.micStream) {
      for (const t of this.micStream.getAudioTracks()) {
        t.enabled = this.micOn;
      }
    }
    return this.micOn;
  }

  async callPeer(targetSid: string): Promise<void> {
    if (typeof RTCPeerConnection === 'undefined') return;
    const pc = await this.ensurePeer(targetSid);
    const stream = await this.initMic();
    if (stream) {
      for (const track of stream.getAudioTracks()) {
        pc.addTrack(track, stream);
      }
    }
    const offer = await pc.createOffer({ offerToReceiveAudio: true });
    await pc.setLocalDescription(offer);
    this.sendSignal(targetSid, { k: 'voice-sdp', d: offer });
  }

  async handleSignal(fromSid: string, pay: Record<string, unknown>): Promise<void> {
    if (typeof RTCPeerConnection === 'undefined') return;
    const pc = await this.ensurePeer(fromSid);
    if (pay.k === 'voice-sdp' && pay.d) {
      const desc = pay.d as RTCSessionDescriptionInit;
      await pc.setRemoteDescription(desc);
      const q = this.iceQueues.get(fromSid);
      if (q && q.length > 0) {
        this.iceQueues.delete(fromSid);
        for (const c of q) {
          try {
            await pc.addIceCandidate(c);
          } catch { /* */ }
        }
      }
      if (desc.type === 'offer') {
        const stream = await this.initMic();
        if (stream) {
          for (const track of stream.getAudioTracks()) {
            pc.addTrack(track, stream);
          }
        }
        const ans = await pc.createAnswer();
        await pc.setLocalDescription(ans);
        this.sendSignal(fromSid, { k: 'voice-sdp', d: ans });
      }
    } else if (pay.k === 'voice-ice' && pay.c) {
      const cand = pay.c as RTCIceCandidateInit;
      if (!pc.remoteDescription || !pc.remoteDescription.type) {
        let q = this.iceQueues.get(fromSid);
        if (!q) {
          q = [];
          this.iceQueues.set(fromSid, q);
        }
        if (q.length < 64) q.push(cand);
      } else {
        try {
          await pc.addIceCandidate(cand);
        } catch { /* */ }
      }
    }
  }

  private async ensurePeer(sid: string): Promise<RTCPeerConnection> {
    const existing = this.peers.get(sid);
    if (existing) return existing;
    let iceServers: RTCIceServer[] = [];
    try {
      const res = await this.getIceServers();
      if (Array.isArray(res)) iceServers = res;
    } catch { /* */ }
    const again = this.peers.get(sid);
    if (again) return again;
    const pc = new RTCPeerConnection({ iceServers });
    this.peers.set(sid, pc);
    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.sendSignal(sid, { k: 'voice-ice', c: ev.candidate });
      }
    };
    pc.ontrack = (ev) => {
      if (typeof document === 'undefined') return;
      if (!this.remoteAudio) {
        this.remoteAudio = document.createElement('audio');
        this.remoteAudio.autoplay = true;
      }
      this.remoteAudio.srcObject = ev.streams[0] || new MediaStream([ev.track]);
      this.remoteAudio.play().catch(() => {});
    };
    return pc;
  }

  close(): void {
    for (const pc of this.peers.values()) {
      try { pc.close(); } catch { /* */ }
    }
    this.peers.clear();
    this.iceQueues.clear();
    if (this.micStream) {
      for (const t of this.micStream.getTracks()) {
        try { t.stop(); } catch { /* */ }
      }
      this.micStream = null;
    }
    if (this.remoteAudio) {
      this.remoteAudio.srcObject = null;
      this.remoteAudio = null;
    }
    this.voiceState = 'off';
  }
}
