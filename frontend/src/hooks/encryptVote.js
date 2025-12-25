
import { getRelayerInstance } from "./fheInstance";

export async function encryptVote64({ contractAddress, userAddress, value = 1n }) {
  const instance = await getRelayerInstance();

  const v = typeof value === "bigint" ? value : BigInt(value);

  const normalizedContract = contractAddress.toLowerCase();
  const normalizedUser = userAddress.toLowerCase();

  console.log("🧠 Encrypting vote with:");
  console.log("→ Contract:", normalizedContract);
  console.log("→ User:", normalizedUser);
  console.log("→ Value:", v.toString());

  try {
    const encryptedInput = await instance
      .createEncryptedInput(normalizedContract, normalizedUser)
      .add64(v)
      .encrypt();

    const handle = encryptedInput?.handles?.[0];
    const proof = encryptedInput?.inputProof;

    if (!handle || !proof) {
      throw new Error("Encryption failed: missing handle or input proof.");
    }

    return {
      encryptedVoteHandle: handle,
      inputProof: proof,
    };
  } catch (err) {
    console.error("❌ encryptVote64 failed:", err);
    throw err;
  }
}
