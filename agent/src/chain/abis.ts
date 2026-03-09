import { createRequire } from 'module';
const require = createRequire(import.meta.url);

export const IdentityRegistryABI = require('./abi/IdentityRegistry.json');
export const StakingManagerABI = require('./abi/StakingManager.json');
export const OracleRequestManagerABI = require('./abi/OracleRequestManager.json');
export const DisputeResolutionABI = require('./abi/DisputeResolution.json');
export const LivenessMonitorABI = require('./abi/LivenessMonitor.json');
export const RewardPoolABI = require('./abi/RewardPool.json');
export const MockTONABI = require('./abi/MockTON.json');
