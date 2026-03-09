export interface Attestation {
  platform: string;
  enclaveId: string;
  mrenclave: string;
  report: string;
  timestamp: number;
  agentId: number;
  signature: string;
}

export interface ITEEProvider {
  generateAttestation(agentId: number, data: Uint8Array): Promise<Attestation>;
  verifyAttestation(attestation: Attestation): Promise<boolean>;
}
