import * as audio from './audio.js?v=9';

// A single designated offerer keeps simultaneous joins and ICE restarts deterministic.
export class Peer {
  constructor(other, initiator, iceServers, events) {
    this.other = other;
    this.initiator = initiator;
    this.events = events;
    this.waiting = [];
    this.closed = false;
    this.attempts = 0;
    this.generation = '';
    this.pc = new RTCPeerConnection({ iceServers });
    const pc = this.pc;
    this.transceiver = initiator ? pc.addTransceiver('audio', { direction: 'sendrecv' }) : null;
    if (initiator && other.client >= 8) this.video = pc.addTransceiver('video', { direction: 'sendrecv' });
    // Audio sections always appear in voice, host music, custom effect order.
    if (initiator && audio.supportsRoomAudio && other.client >= 9) {
      this.music = pc.addTransceiver('audio', { direction: 'sendrecv' });
      this.clip = pc.addTransceiver('audio', { direction: 'sendrecv' });
    }
    pc.ontrack = ({ track, transceiver }) => {
      if (!this.closed && track.kind === 'video') events.video(new MediaStream([track]));
      if (!this.closed && track.kind === 'audio') {
        const stream = new MediaStream([track]);
        const index = this.audioSections().indexOf(transceiver);
        if (index !== 0) {
          const kind = ['voice', 'music', 'clip'][index];
          if (kind && this.other.client >= 9)
            audio.attachRemote(transceiver, stream, () =>
              this.closed || this.events.blocked() ? 0 : this.events.level(kind),
            );
          return;
        }
        if (this.other.micLocked) audio.remoteMic(this.other.id, false);
        audio.attachRemote(this.other.id, stream);
        events.audio(stream);
      }
    };
    pc.onicecandidate = ({ candidate }) => {
      if (!candidate || this.closed) return;
      this.signal({ type: 'ice', candidate: candidate.candidate, mid: candidate.sdpMid ?? '0' });
    };
    pc.onconnectionstatechange = () => {
      if (this.closed) return;
      const state = pc.connectionState;
      events.state(state);
      if (state === 'connected') {
        clearTimeout(this.timeout);
        this.attempts = 0;
      } else if (state === 'failed' || state === 'disconnected') {
        this.watch(state === 'failed' ? 600 : 2500);
      }
    };
    if (initiator) this.useChannel(pc.createDataChannel('chat'));
    pc.ondatachannel = (e) => {
      if (e.channel.label.startsWith('fj:')) return events.file(e.channel);
      if (!initiator && e.channel.label === 'chat' && !this.channel) this.useChannel(e.channel);
      else e.channel.close();
    };
    this.watch(12000);
  }

  audioSections() {
    return this.pc.getTransceivers().filter((t) => t.receiver.track.kind === 'audio');
  }
  async publish(kind, track) {
    const sender = this[kind]?.sender;
    if (!sender || this.closed) return;
    await sender.replaceTrack(this.events.blocked() ? null : track);
  }
  async share(track) {
    if (!this.video || this.closed) return;
    const s = this.video.sender;
    await s.replaceTrack(track || null);
    this.videoBudget = null;
    this.rateSamples = 0;
    this.videoFactor = 1;
    if (track) await this.adaptVideo();
  }
  // Reduce screen traffic only on the constrained path. Leave headroom for
  // voice and require sustained recovery before increasing the bitrate.
  async adaptVideo(stats, pair) {
    const sender = this.video?.sender;
    if (this.closed || !sender?.track || this.tuning) return;
    const limit = this.events.rate();
    const estimate = pair?.availableOutgoingBitrate;
    let loss;
    stats?.forEach((report) => {
      if (
        report.type === 'remote-inbound-rtp' &&
        report.kind === 'video' &&
        Number.isFinite(report.fractionLost)
      )
        loss = report.fractionLost;
    });
    if (stats && (loss >= 0.06 || (estimate > 0 && estimate < limit * this.videoFactor * 0.85))) {
      this.rateSamples = Math.min(0, this.rateSamples) - 1;
      if (this.rateSamples <= -2) {
        this.videoFactor = Math.max(
          0.25,
          Math.min(this.videoFactor * 0.7, estimate > 0 ? (estimate - 80000) / limit : 1),
        );
        this.rateSamples = 0;
      }
    } else if (
      stats &&
      (loss < 0.02 || estimate > 0) &&
      !(loss > 0.02) &&
      (!estimate || estimate > limit * this.videoFactor * 1.15)
    ) {
      this.rateSamples = Math.max(0, this.rateSamples) + 1;
      if (this.rateSamples >= 3) {
        this.videoFactor = Math.min(1, this.videoFactor + 0.15);
        this.rateSamples = 0;
      }
    } else this.rateSamples = 0;
    const budget = Math.max(120000, Math.round(limit * this.videoFactor));
    if (budget === this.videoBudget) return;
    this.tuning = true;
    try {
      const cfg = sender.getParameters();
      if (!cfg.encodings?.length) return;
      cfg.encodings[0].maxBitrate = budget;
      await sender.setParameters(cfg);
      if (sender.track) this.videoBudget = budget;
    } catch {
      // Browser congestion control remains active on unsupported senders.
    } finally {
      this.tuning = false;
    }
  }
  async start() {
    await this.share(this.events.screen());
    await this.replace();
    if (this.initiator) await this.offer(false);
  }
  async replace() {
    if (!this.transceiver) return;
    const track = this.events.blocked() ? null : audio.track();
    // Detach muted input entirely while testing locally or waiting for push to talk.
    await this.transceiver.sender.replaceTrack(track?.enabled ? track : null);
  }
  signal(body) {
    if (!this.closed) this.events.send({ ...body, generation: this.generation, id: crypto.randomUUID() });
  }
  async offer(restart) {
    if (this.closed || this.pc.signalingState !== 'stable') return;
    this.generation = crypto.randomUUID();
    const offer = await this.pc.createOffer({ iceRestart: restart });
    await this.pc.setLocalDescription(offer);
    this.signal({ type: 'offer', sdp: offer.sdp });
  }
  async receive(data) {
    if (this.closed || this.other.epoch !== data.epoch) return;
    const pc = this.pc;
    if (data.type === 'restart') {
      if (this.initiator && this.generation === data.generation) await this.offer(true);
    } else if (data.type === 'ice') {
      const ice = { candidate: data.candidate, sdpMid: data.mid };
      if (data.generation === this.remoteGeneration) {
        await pc.addIceCandidate(ice);
      } else if (this.waiting.length < 64) this.waiting.push({ generation: data.generation, ice });
    } else {
      if (
        data.type === 'answer' &&
        (data.generation !== this.generation || pc.signalingState !== 'have-local-offer')
      )
        return;
      if (data.type === 'offer' && data.generation === this.remoteGeneration) return;
      this.generation = data.generation;
      await pc.setRemoteDescription({ type: data.type, sdp: data.sdp });
      this.remoteGeneration = data.generation;
      for (const queued of this.waiting) {
        if (queued.generation === data.generation) await pc.addIceCandidate(queued.ice);
      }
      this.waiting = [];
      if (data.type === 'offer') {
        // Reuse offered sections, including after an ICE restart.
        [this.transceiver, this.music, this.clip] = this.audioSections();
        this.transceiver.direction = 'sendrecv';
        if (this.music && this.clip && this.other.client >= 9) {
          this.music.direction = this.clip.direction = 'sendrecv';
        }
        this.video = pc.getTransceivers().find((t) => t.receiver.track.kind === 'video');
        if (this.video) {
          this.video.direction = 'sendrecv';
          await this.share(this.events.screen());
        }
        await this.replace();
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.signal({ type: 'answer', sdp: answer.sdp });
      }
    }
  }
  recover(networkChanged) {
    if (this.closed || this.pc.connectionState === 'connected' || this.channel?.readyState === 'closed')
      return;
    // A network handover can restore a path that had exhausted its retry budget.
    if (!networkChanged && this.attempts <= 3) return;
    if (Date.now() < (this.nextRecovery || 0)) return;
    this.nextRecovery = Date.now() + 8000;
    this.attempts = 0;
    this.watch(300);
  }
  watch(ms) {
    clearTimeout(this.timeout);
    this.timeout = setTimeout(async () => {
      if (this.closed || this.pc.connectionState === 'connected') return;
      if (this.attempts++ >= 3) return this.events.state('unreachable');
      this.events.state('retry');
      try {
        if (this.initiator) {
          if (this.pc.signalingState === 'have-local-offer')
            await this.pc.setLocalDescription({ type: 'rollback' });
          await this.offer(true);
        } else if (this.generation) this.signal({ type: 'restart' });
      } catch {
        this.events.state('unreachable');
      }
      if (!this.closed) this.watch(6000 + 4500 * this.attempts);
    }, ms);
  }
  useChannel(channel) {
    this.channel = channel;
    channel.onopen = () => {
      if (this.closed) return;
      this.publishMic();
      this.events.ready(true);
    };
    channel.onclose = () => {
      if (!this.closed) this.events.ready(false);
    };
    channel.onmessage = ({ data }) => {
      if (typeof data !== 'string' || data.length > 12288 || this.closed) return;
      let message;
      try {
        message = JSON.parse(data);
      } catch {
        return;
      }
      if (message?.type === 'studio') this.events.studio(message);
      if (message?.type === 'mic') this.events.mic(message.on === true);
      if (message?.type === 'text' && typeof message.body === 'string' && message.body.length <= 1000) {
        this.events.message(message);
      }
    };
  }
  publishMic() {
    if (this.channel?.readyState === 'open') {
      this.channel.send(
        JSON.stringify({ type: 'mic', on: !this.events.blocked() && !!audio.track()?.enabled }),
      );
    }
  }
  sendText(body, meta = {}) {
    if (this.channel?.readyState !== 'open' || this.channel.bufferedAmount > 65536) return false;
    try {
      this.channel.send(JSON.stringify({ type: 'text', body, ...meta }));
      return true;
    } catch {
      return false;
    }
  }
  close() {
    this.closed = true;
    clearTimeout(this.timeout);
    this.channel?.close();
    this.pc.close();
    audio.attachRemote(this.other.id, null);
    for (const section of [this.music, this.clip]) if (section) audio.attachRemote(section, null);
  }
}
