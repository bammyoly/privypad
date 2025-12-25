import { createInstance } from "fhevmjs";

/**
 * Singleton FHEVM instance (browser-side)
 */
let _fhevmInstance = null;

/**
 * Get or create the FHEVM JS instance.
 * Note: `createInstance` may require chainId / gateway urls depending on your fhevmjs version.
 */
export async function getFhevmInstance() {
  if (_fhevmInstance) return _fhevmInstance;

  // Minimal setup:
  // Many fhevmjs builds can infer everything when running against a supported network/gateway.
  // If your version requires config, add it here (chainId, publicKey fetch, gateway urls, etc.)
  _fhevmInstance = await createInstance();
  return _fhevmInstance;
}

/**
 * Encrypt a uint64 vote for `placeEncryptedVote(contestId, memeId, externalEuint64, inputProof)`
 *
 * Returns:
 * - encryptedVote: bytes32-like handle compatible with externalEuint64 param
 * - inputProof: bytes
 */
export async function encryptVote({ contractAddress, userAddress, voteValue }) {
  if (!contractAddress) throw new Error("encryptVote: missing contractAddress");
  if (!userAddress) throw new Error("encryptVote: missing userAddress");

  const v = Number(voteValue);
  if (!Number.isFinite(v) || v < 0) throw new Error("encryptVote: invalid voteValue");

  const fhevm = await getFhevmInstance();

  /**
   * This is the standard pattern used across Zama examples:
   * createEncryptedInput(contractAddress, userAddress)
   *  -> add64(voteValue)
   *  -> encrypt()
   *
   * It produces:
   * - handles[]  (ciphertext handles)
   * - inputProof (ZK proof for fromExternal verification)
   *
   * If your fhevmjs version uses different names, keep the pattern but adjust method names.
   */
  const enc = await fhevm
    .createEncryptedInput(contractAddress, userAddress)
    .add64(v)
    .encrypt();

  return {
    encryptedVote: enc.handles[0],
    inputProof: enc.inputProof,
  };
}
