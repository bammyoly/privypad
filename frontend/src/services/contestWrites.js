
export async function placeEncryptedVoteTx({
  walletClient,
  publicClient,
  contestId,
  memeId,
  encryptedVoteHandle,
  inputProof,
  account,
}) {
  if (!walletClient) throw new Error("Missing walletClient");
  if (!publicClient) throw new Error("Missing publicClient");
  if (!account) throw new Error("Missing account");
  if (!encryptedVoteHandle || !inputProof) throw new Error("Missing encrypted vote or input proof");

  const { FHEMemeContestABI, FHEMemeContestAddress } = await import("../libs/FHEMemeContest");

  const nonce = await publicClient.getTransactionCount({
    address: account,
    blockTag: "pending",
  });

  const txHash = await walletClient.writeContract({
    address: FHEMemeContestAddress,
    abi: FHEMemeContestABI,
    functionName: "placeEncryptedVote",
    args: [BigInt(contestId), BigInt(memeId), encryptedVoteHandle, inputProof],
    nonce,
  });

  await publicClient.waitForTransactionReceipt({ hash: txHash });
  return txHash;
}
