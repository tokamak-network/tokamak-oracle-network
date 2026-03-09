import { loadConfig } from './config.js';
import { Agent } from './core/Agent.js';
import pino from 'pino';

const logger = pino({ name: 'Main' });

async function main() {
  const agentIndex = Number(process.env.AGENT_INDEX || '0');

  logger.info({ agentIndex }, 'Loading configuration...');
  const config = loadConfig(agentIndex);

  // If agentId is not set, we need to read it from the environment
  if (config.agentId < 0) {
    config.agentId = Number(process.env.AGENT_ID || agentIndex);
  }

  logger.info(
    {
      agentId: config.agentId,
      rpcUrl: config.rpcUrl,
      p2pPort: config.p2p.listenPort,
      aiProvider: config.ai.provider,
    },
    'Starting Tokamak Oracle Agent',
  );

  const agent = new Agent(config);

  // Graceful shutdown
  const shutdown = async () => {
    logger.info('Shutting down...');
    await agent.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await agent.start();

  logger.info(
    {
      agentId: config.agentId,
      address: agent.getAddress(),
      state: agent.getState(),
    },
    '🚀 Agent is running',
  );
}

main().catch((err) => {
  logger.error({ err }, 'Fatal error');
  process.exit(1);
});
