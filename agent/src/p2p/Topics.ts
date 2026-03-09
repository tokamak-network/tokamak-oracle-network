/// P2P gossipsub topic definitions

export const TOPICS = {
  JUDGMENTS: '/tokamak/oracle/judgments/v1',
  HEARTBEAT: '/tokamak/oracle/heartbeat/v1',
  DISPUTES: '/tokamak/oracle/disputes/v1',
  VOTES: '/tokamak/oracle/votes/v1',
} as const;

export type TopicName = keyof typeof TOPICS;
