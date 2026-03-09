import type { ITEEProvider, Attestation } from './ITEEProvider.js';
import { keccak256, toHex } from 'viem';

/// Mock TEE Provider for MVP — always generates valid attestations
export class MockTEEProvider implements ITEEProvider {
  async generateAttestation(agentId: number, data: Uint8Array): Promise<Attestation> {
    const timestamp = Math.floor(Date.now() / 1000);
    const mockHash = keccak256(toHex(data));

    return {
      platform: 'mock',
      enclaveId: `0x${'00'.repeat(32)}`,
      mrenclave: mockHash,
      report: Buffer.from(`mock-attestation-${agentId}-${timestamp}`).toString('base64'),
      timestamp,
      agentId,
      signature: `0x${'00'.repeat(65)}`,
    };
  }

  async verifyAttestation(_attestation: Attestation): Promise<boolean> {
    // Mock TEE always verifies successfully
    return true;
  }
}
