import { formatEther } from "viem";
import { FHEMemeContestABI, FHEMemeContestAddress } from "../libs/FHEMemeContest";

export async function resolveContestId(publicClient, routeId, isBytes32) {
  if (!publicClient) throw new Error("Missing publicClient");
  if (!routeId) throw new Error("Missing routeId");

  // If bytes32 slugHash
  if (isBytes32(routeId)) {
    const id = await publicClient.readContract({
      address: FHEMemeContestAddress,
      abi: FHEMemeContestABI,
      functionName: "getContestIdBySlugHash",
      args: [routeId],
    });
    return Number(id);
  }

  // numeric id
  const n = Number(routeId);
  if (Number.isNaN(n)) throw new Error("Invalid contest id/slug");
  return n;
}

export async function readContestOnChain(publicClient, contestId) {
  if (!publicClient) throw new Error("Missing publicClient");

  const res = await publicClient.readContract({
    address: FHEMemeContestAddress,
    abi: FHEMemeContestABI,
    functionName: "getContest",
    args: [BigInt(contestId)],
  });

  // getContest returns tuple:
  // (
  // creator, name, description, submissionStart, submissionEnd, voteStart, voteEnd,
  // active, closed, settled, memeCount, winningMemeId, winningScore,
  // rewardWei, initialRewardWei, rewardPaid, refunded
  // )

  const [
    creator,
    name,
    description,
    submissionStart,
    submissionEnd,
    voteStart,
    voteEnd,
    active,
    closed,
    settled,
    memeCount,
    winningMemeId,
    winningScore,
    rewardWei,
    initialRewardWei,
    rewardPaid,
    refunded,
  ] = res;

  const rewardEth = (() => {
    try {
      return formatEther(rewardWei);
    } catch {
      return "0";
    }
  })();

  return {
    creator,
    name,
    description,
    submissionStart: Number(submissionStart),
    submissionEnd: Number(submissionEnd),
    voteStart: Number(voteStart),
    voteEnd: Number(voteEnd),
    active,
    closed,
    settled,
    memeCount: Number(memeCount),
    winningMemeId: Number(winningMemeId),
    winningScore: Number(winningScore),
    rewardWei,
    initialRewardWei,
    rewardPaid,
    refunded,
    rewardEth,
  };
}

export async function getContestImageUri(publicClient, contestId) {
  if (!publicClient) throw new Error("Missing publicClient");

  return await publicClient.readContract({
    address: FHEMemeContestAddress,
    abi: FHEMemeContestABI,
    functionName: "getContestImageUri",
    args: [BigInt(contestId)],
  });
}

/**
 * ✅ NEW (matches your updated contract)
 * mapping(uint256 => mapping(address => bool)) public hasVoted;
 */
export async function hasVoted(publicClient, contestId, voterAddress) {
  if (!publicClient) throw new Error("Missing publicClient");
  if (!voterAddress) return false;

  return await publicClient.readContract({
    address: FHEMemeContestAddress,
    abi: FHEMemeContestABI,
    functionName: "hasVoted",
    args: [BigInt(contestId), voterAddress],
  });
}

export async function getMeme(publicClient, contestId, memeId) {
  if (!publicClient) throw new Error("Missing publicClient");

  // getMeme returns: (creator, mediaUri, voteCount, submittedAt)
  return await publicClient.readContract({
    address: FHEMemeContestAddress,
    abi: FHEMemeContestABI,
    functionName: "getMeme",
    args: [BigInt(contestId), BigInt(memeId)],
  });
}

/**
 * Refresh memes for UI.
 * - Expects your viewContestHelpers.writeTitle() to store titles locally
 * - Converts IPFS -> http in ViewContest via helper you already have
 */
export async function refreshMemes(publicClient, contestId, memeCount) {
  const count = Number(memeCount || 0);
  if (!publicClient || count <= 0) return [];

  const list = [];
  for (let i = 1; i <= count; i++) {
    try {
      const [creator, mediaUri, voteCount, submittedAt] = await getMeme(publicClient, contestId, i);

      list.push({
        id: i,
        creator,
        mediaUri,
        voteCount: typeof voteCount === "bigint" ? Number(voteCount) : Number(voteCount || 0),
        submittedAt: typeof submittedAt === "bigint" ? Number(submittedAt) : Number(submittedAt || 0),

        // Your UI uses these fields:
        // - meme.image
        // - meme.title
        // Make sure your existing refreshMemes already sets these.
        // If you have localStorage title logic, keep it.
        image: mediaUri, // ViewContest converts via ipfsToHttp()
        title: `Meme #${i}`, // your writeTitle() can override this elsewhere
      });
    } catch {
      // ignore missing meme slots
    }
  }

  return list;
}
