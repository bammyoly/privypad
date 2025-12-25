import React, { useMemo, useState } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

import { useNavigate } from "react-router-dom";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { decodeEventLog, keccak256, parseEther, toBytes } from "viem";

import {
  FHEMemeContestABI,
  FHEMemeContestAddress,
} from "../libs/FHEMemeContest";

// -------------------- helpers --------------------
const secondsToDHM = (totalSeconds) => {
  if (totalSeconds < 0) totalSeconds = 0;
  const days = Math.floor(totalSeconds / 86400);
  totalSeconds -= days * 86400;
  const hours = Math.floor(totalSeconds / 3600);
  totalSeconds -= hours * 3600;
  const minutes = Math.floor(totalSeconds / 60);
  return { days, hours, minutes };
};

const formatDHMLabel = ({ days, hours, minutes }) => {
  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes || parts.length === 0) parts.push(`${minutes}m`);
  return parts.join(" ");
};

const ipfsToHttp = (uri) => {
  if (!uri) return "";
  if (uri.startsWith("ipfs://"))
    return uri.replace("ipfs://", "https://ipfs.io/ipfs/");
  return uri;
};

const generateSlug = (len = 16) => {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += (bytes[i] % 36).toString(36);
  return out;
};

const extractContestIdFromReceipt = (receipt) => {
  for (const log of receipt.logs || []) {
    try {
      const decoded = decodeEventLog({
        abi: FHEMemeContestABI,
        data: log.data,
        topics: log.topics,
      });
      if (decoded?.eventName === "ContestCreated") {
        return Number(decoded.args.contestId);
      }
    } catch {
      // ignore non-matching logs
    }
  }
  return null;
};

// -------------------- component --------------------
const CreateContest = () => {
  const navigate = useNavigate();
  const publicClient = usePublicClient();
  const { isConnected, address: walletAddress } = useAccount();
  const { writeContractAsync, isPending: isWriting } = useWriteContract();

  const [contestName, setContestName] = useState("");
  const [description, setDescription] = useState("");
  const [contestImage, setContestImage] = useState("");
  const [rewardEth, setRewardEth] = useState("0.01"); 

  const now = new Date();
  const [submissionEnd, setSubmissionEnd] = useState(
    new Date(now.getTime() + 60 * 60 * 1000)
  );
  const [votingEnd, setVotingEnd] = useState(
    new Date(now.getTime() + 2 * 60 * 60 * 1000)
  );

  const [statusMsg, setStatusMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");
  const [createdSlugHash, setCreatedSlugHash] = useState("");

  const { submissionDHM, votingDHM } = useMemo(() => {
    const nowSec = Math.floor(Date.now() / 1000);
    const subEndSec = Math.floor(submissionEnd.getTime() / 1000);
    const voteEndSec = Math.floor(votingEnd.getTime() / 1000);

    const submissionSeconds = Math.max(subEndSec - nowSec, 0);
    const votingSeconds = Math.max(voteEndSec - subEndSec, 0);

    return {
      submissionDHM: secondsToDHM(submissionSeconds),
      votingDHM: secondsToDHM(votingSeconds),
    };
  }, [submissionEnd, votingEnd]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrMsg("");
    setStatusMsg("");
    setCreatedSlugHash("");

    if (!isConnected) {
      alert("Please connect your wallet first.");
      return;
    }
    if (!publicClient) {
      setErrMsg("Public client not ready.");
      return;
    }

    const nameTrimmed = contestName.trim();
    const descTrimmed = (description || "").trim();
    const imageTrimmed = (contestImage || "").trim();

    if (!nameTrimmed) {
      alert("Contest name is required.");
      return;
    }

    // Process reward string to BigInt
    let rewardWei = 0n;
    try {
      rewardWei = parseEther(rewardEth || "0");
      if (rewardWei < 0n) throw new Error();
    } catch {
      alert("Please enter a valid ETH reward amount.");
      return;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const subEndSec = Math.floor(submissionEnd.getTime() / 1000);
    const voteEndSec = Math.floor(votingEnd.getTime() / 1000);

    if (subEndSec <= nowSec) {
      alert("Submission end time must be in the future.");
      return;
    }
    if (voteEndSec <= subEndSec) {
      alert("Voting end time must be after submission end time.");
      return;
    }

    const sub = secondsToDHM(subEndSec - nowSec);
    const vot = secondsToDHM(voteEndSec - subEndSec);

    try {
      const slug = generateSlug(18);
      const slugHash = keccak256(toBytes(slug));
      setCreatedSlugHash(slugHash);

      // STEP 1: Create contest & Deposit Initial Reward
      setStatusMsg("Confirming transaction: Creating contest and escrowing prize pool...");
      const tx1 = await writeContractAsync({
        abi: FHEMemeContestABI,
        address: FHEMemeContestAddress,
        functionName: "createContest",
        args: [
          nameTrimmed,
          descTrimmed,
          BigInt(sub.days),
          BigInt(sub.hours),
          BigInt(sub.minutes),
          BigInt(vot.days),
          BigInt(vot.hours),
          BigInt(vot.minutes),
        ],
        // The msg.value here triggers the contract to set initialRewardWei
        value: rewardWei, 
      });

      setStatusMsg("Awaiting block confirmation for contest creation...");
      const receipt1 = await publicClient.waitForTransactionReceipt({ hash: tx1 });
      const contestId = extractContestIdFromReceipt(receipt1);
      
      if (contestId === null) throw new Error("Contest ID not found in logs.");

      // STEP 2: Set Slug
      setStatusMsg("Finalizing: Linking your unique contest slug...");
      const tx2 = await writeContractAsync({
        abi: FHEMemeContestABI,
        address: FHEMemeContestAddress,
        functionName: "setContestSlug",
        args: [BigInt(contestId), slugHash],
      });
      await publicClient.waitForTransactionReceipt({ hash: tx2 });

      // STEP 3: Set Image (if provided)
      if (imageTrimmed) {
        setStatusMsg("Finalizing: Saving contest image...");
        const tx3 = await writeContractAsync({
          abi: FHEMemeContestABI,
          address: FHEMemeContestAddress,
          functionName: "setContestImageUri",
          args: [BigInt(contestId), imageTrimmed],
        });
        await publicClient.waitForTransactionReceipt({ hash: tx3 });
      }

      setStatusMsg("✨ Success! Redirecting to your contest...");
      setTimeout(() => navigate(`/contest/${slugHash}`), 1500);

    } catch (err) {
      console.error(err);
      setErrMsg(err?.shortMessage || "Transaction failed or was rejected.");
      setStatusMsg("");
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white pt-24 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-5xl font-extrabold text-center text-amber-400 mb-12">
          Create Your <span className="text-white">Contest</span>
        </h2>
        <div className="mb-8 max-w-2xl mx-auto text-center">
            {statusMsg && (
                <div className="bg-sky-500/10 border border-sky-500/50 p-4 rounded-xl text-sky-400 animate-pulse">
                    {statusMsg}
                </div>
            )}
            {errMsg && (
                <div className="bg-red-500/10 border border-red-500/50 p-4 rounded-xl text-red-400">
                    ❌ {errMsg}
                </div>
            )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
          <div className="sticky top-24 space-y-6">
            <div className="bg-gray-800 p-8 rounded-2xl shadow-xl border border-gray-700 flex flex-col items-center">
                <h3 className="text-xl font-bold text-gray-300 mb-6 uppercase tracking-wider">Contest Image Preview</h3>
                <div className="w-full h-80 bg-gray-900 rounded-xl overflow-hidden flex items-center justify-center border-2 border-dashed border-gray-700 relative">
                {contestImage ? (
                    <img
                    src={ipfsToHttp(contestImage)}
                    alt="Preview"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = "https://via.placeholder.com/400x300?text=Invalid+Image+Link";
                    }}
                    />
                ) : (
                    <div className="text-center p-6 text-gray-500">
                        <span className="text-5xl block mb-2">🖼️</span>
                        <p>Image link needed to preview</p>
                    </div>
                )}
                </div>
                <div className="mt-6 w-full p-4 bg-gray-900/50 rounded-xl border border-gray-700">
                    <p className="text-sm text-gray-400">Current Prize Pool:</p>
                    <p className="text-3xl font-black text-amber-400">{rewardEth || "0"} <span className="text-sm">ETH</span></p>
                </div>
            </div>
          </div>

          <div className="bg-gray-800 p-8 rounded-2xl shadow-xl border border-gray-700">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-gray-400 text-sm font-bold mb-2">Contest Name</label>
                <input
                  type="text"
                  className="w-full py-3 px-4 rounded-xl bg-gray-900 border border-gray-700 text-white focus:ring-2 focus:ring-amber-400 outline-none transition"
                  placeholder="e.g. Pepe's Big Adventure"
                  value={contestName}
                  onChange={(e) => setContestName(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block text-gray-400 text-sm font-bold mb-2">Description</label>
                <textarea
                  rows="3"
                  className="w-full py-3 px-4 rounded-xl bg-gray-900 border border-gray-700 text-white focus:ring-2 focus:ring-amber-400 outline-none transition"
                  placeholder="Rules and extra info..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-amber-400 text-sm font-bold mb-2">Reward Amount (ETH)</label>
                <div className="relative">
                    <input
                        type="number"
                        step="0.001"
                        className="w-full py-4 px-4 rounded-xl bg-gray-900 border border-amber-400/50 text-white text-xl font-bold focus:ring-2 focus:ring-amber-400 outline-none transition"
                        value={rewardEth}
                        onChange={(e) => setRewardEth(e.target.value)}
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold">ETH</span>
                </div>
                <p className="mt-2 text-xs text-gray-500">
                  This amount will be locked in the contract as the <strong>Initial Reward</strong> and paid to the winner automatically.
                </p>
              </div>

              <div>
                <label className="block text-gray-400 text-sm font-bold mb-2">Contest Image URL</label>
                <input
                  type="text"
                  className="w-full py-3 px-4 rounded-xl bg-gray-900 border border-gray-700 text-white focus:ring-2 focus:ring-amber-400 outline-none transition"
                  placeholder="ipfs://... or https://..."
                  value={contestImage}
                  onChange={(e) => setContestImage(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-400 text-sm font-bold mb-2">Submission End</label>
                  <DatePicker
                    selected={submissionEnd}
                    onChange={(date) => date && setSubmissionEnd(date)}
                    showTimeSelect
                    dateFormat="PPpp"
                    className="w-full py-3 px-4 rounded-xl bg-gray-900 border border-gray-700 text-white outline-none"
                  />
                  <p className="text-[10px] text-sky-400 mt-1">Duration: {formatDHMLabel(submissionDHM)}</p>
                </div>
                <div>
                  <label className="block text-gray-400 text-sm font-bold mb-2">Voting End</label>
                  <DatePicker
                    selected={votingEnd}
                    onChange={(date) => date && setVotingEnd(date)}
                    showTimeSelect
                    dateFormat="PPpp"
                    className="w-full py-3 px-4 rounded-xl bg-gray-900 border border-gray-700 text-white outline-none"
                  />
                  <p className="text-[10px] text-sky-400 mt-1">Duration: {formatDHMLabel(votingDHM)}</p>
                </div>
              </div>

              <button
                type="submit"
                disabled={isWriting}
                className="w-full py-4 bg-amber-400 hover:bg-amber-300 text-black font-black text-xl rounded-xl shadow-lg shadow-amber-400/20 transition transform hover:scale-[1.02] disabled:opacity-50"
              >
                {isWriting ? "Confirming..." : "Launch Contest"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateContest;