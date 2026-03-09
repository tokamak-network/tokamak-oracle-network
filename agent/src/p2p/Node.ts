import { createLibp2p, type Libp2p } from 'libp2p';
import { tcp } from '@libp2p/tcp';
import { noise } from '@chainsafe/libp2p-noise';
import { yamux } from '@chainsafe/libp2p-yamux';
import { gossipsub, type GossipSub } from '@chainsafe/libp2p-gossipsub';
import { identify } from '@libp2p/identify';
import { mdns } from '@libp2p/mdns';
import { bootstrap } from '@libp2p/bootstrap';
import { multiaddr } from '@multiformats/multiaddr';
import { TOPICS } from './Topics.js';
import type { P2PMessage } from '../types/messages.js';
import pino from 'pino';

const logger = pino({ name: 'P2PNode' });

export type MessageCallback = (topic: string, message: P2PMessage) => void | Promise<void>;

export class P2PNode {
  private node: Libp2p | null = null;
  private messageCallbacks: MessageCallback[] = [];
  private port: number;
  private bootstrapPeers: string[];
  private dialPeers: string[];
  private reconnectTimer: ReturnType<typeof setInterval> | null = null;

  constructor(port: number, bootstrapPeers: string[] = [], dialPeers: string[] = []) {
    this.port = port;
    this.bootstrapPeers = bootstrapPeers;
    this.dialPeers = dialPeers;
  }

  async start(): Promise<void> {
    const peerDiscovery: any[] = [mdns()];
    if (this.bootstrapPeers.length > 0) {
      peerDiscovery.push(bootstrap({ list: this.bootstrapPeers }));
    }

    this.node = await createLibp2p({
      addresses: {
        listen: [`/ip4/0.0.0.0/tcp/${this.port}`],
      },
      transports: [tcp()],
      connectionEncrypters: [noise()],
      streamMuxers: [yamux()],
      peerDiscovery,
      services: {
        identify: identify(),
        pubsub: gossipsub({
          emitSelf: false,
          allowPublishToZeroTopicPeers: true,
          heartbeatInterval: 1000,
        }),
      },
    });

    // Subscriptions and message handling...
    const pubsub = this.node.services.pubsub as GossipSub;
    for (const topic of Object.values(TOPICS)) {
      pubsub.subscribe(topic);
    }

    this.node.addEventListener('peer:discovery', (evt) => {
      logger.debug({ peerId: evt.detail.id.toString() }, 'Peer discovered');
    });

    this.node.addEventListener('peer:connect', (evt) => {
      logger.info({ peerId: evt.detail.toString() }, 'Peer connected');
    });

    pubsub.addEventListener('message', (event) => {
      try {
        const msg = JSON.parse(new TextDecoder().decode(event.detail.data)) as P2PMessage;
        for (const cb of this.messageCallbacks) {
          cb(event.detail.topic, msg);
        }
      } catch (err) {
        logger.warn({ err }, 'Failed to parse P2P message');
      }
    });

    const peerId = this.node.peerId.toString();
    const addrs = this.node.getMultiaddrs().map((a) => a.toString());
    logger.info({ peerId, addrs, port: this.port }, 'P2P node started');

    // Manually dial bootstrap peers to ensure connection
    for (const addr of this.bootstrapPeers) {
      try {
        await this.node.dial(multiaddr(addr));
        logger.info({ addr }, 'Manually dialed bootstrap peer');
      } catch (err) {
        logger.debug({ addr, err: (err as Error).message }, 'Manual dial failed (expected if peer not up)');
      }
    }

    // Dial peers by IP:Port (no PeerId required)
    await this.dialAllPeers();

    // Periodically re-dial to maintain full mesh
    this.reconnectTimer = setInterval(async () => {
      const peerCount = this.getPeerCount();
      if (peerCount < this.dialPeers.length) {
        logger.info({ peerCount, expected: this.dialPeers.length }, 'Reconnecting to missing peers...');
        await this.dialAllPeers();
      }
    }, 15000);
  }

  private async dialAllPeers(): Promise<void> {
    if (!this.node) return;
    for (const peer of this.dialPeers) {
      const addr = `/ip4/${peer.split(':')[0]}/tcp/${peer.split(':')[1]}`;
      try {
        await this.node.dial(multiaddr(addr));
        logger.info({ addr }, 'Dialed peer');
      } catch (err) {
        logger.debug({ addr, err: (err as Error).message }, 'Dial peer failed (may retry later)');
      }
    }
  }

  onMessage(callback: MessageCallback): void {
    this.messageCallbacks.push(callback);
  }

  async publish(topic: string, message: P2PMessage): Promise<void> {
    if (!this.node) throw new Error('Node not started');
    const pubsub = this.node.services.pubsub as GossipSub;
    const data = new TextEncoder().encode(JSON.stringify(message));
    await pubsub.publish(topic, data);
  }

  getPeerId(): string {
    if (!this.node) throw new Error('Node not started');
    return this.node.peerId.toString();
  }

  getMultiaddrs(): string[] {
    if (!this.node) return [];
    return this.node.getMultiaddrs().map((a) => a.toString());
  }

  getPeerCount(): number {
    if (!this.node) return 0;
    return this.node.getPeers().length;
  }

  async stop(): Promise<void> {
    if (this.reconnectTimer) {
      clearInterval(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.node) {
      await this.node.stop();
      this.node = null;
      logger.info('P2P node stopped');
    }
  }
}
