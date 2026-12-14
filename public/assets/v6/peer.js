import * as audio from './audio.js?v=6';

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
    pc.ontrack = ({ track }) => {
      if (!this.closed && track.kind === 'audio') {
        const stream = new MediaStream([track]);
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
      } else if (state === 'failed' || state === 'disconnected') this.watch(4500);
    };
    if (initiator) this.useChannel(pc.createDataChannel('chat'));
    else
      pc.ondatachannel = (e) => {
        if (e.channel.label === 'chat' && !this.channel) this.useChannel(e.channel);
        else e.channel.close();
      };
    this.watch(15000);
  }

  async start() {
    await this.replace();
    if (this.initiator) await this.offer(false);
  }
  async replace() {
    if (!this.transceiver) return;
    const track = audio.track();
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
        // Reuse the offered audio section. A second transceiver leaves the
        // answerer's microphone on an unnegotiated section.
        this.transceiver = pc.getTransceivers().find((t) => t.receiver.track.kind === 'audio');
        this.transceiver.direction = 'sendrecv';
        await this.replace();
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.signal({ type: 'answer', sdp: answer.sdp });
      }
    }
  }
  watch(ms) {
    clearTimeout(this.timeout);
    this.timeout = setTimeout(async () => {
      if (this.closed || this.pc.connectionState === 'connected') return;
      if (this.attempts++ >= 1) return this.events.state('unreachable');
      this.events.state('retry');
      try {
        if (this.initiator) await this.offer(true);
        else if (this.generation) this.signal({ type: 'restart' });
      } catch {
        this.events.state('unreachable');
      }
      if (!this.closed) this.watch(15000);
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
        this.events.message(message.body);
      }
    };
  }
  publishMic() {
    if (this.channel?.readyState === 'open') {
      this.channel.send(JSON.stringify({ type: 'mic', on: !!audio.track()?.enabled }));
    }
  }
  sendText(body) {
    if (this.channel?.readyState !== 'open' || this.channel.bufferedAmount > 65536) return false;
    try {
      this.channel.send(JSON.stringify({ type: 'text', body }));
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
  }
}
