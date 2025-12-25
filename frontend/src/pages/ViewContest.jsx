
import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { useAccount, usePublicClient, useWalletClient } from "wagmi";

import UploadMemeModal from "../components/UploadMemeModal";
import MemePreviewModal from "../components/MemePreviewModal";
import { getPhase, formatCountdown } from "../utils/votingConfig";

import {
  ipfsToHttp,
  isBytes32,
  shortAddr,
  writeTitle,
  FALLBACK_BANNER,
} from "../utils/viewContestHelpers";

import {
  resolveContestId,
  readContestOnChain,
  getContestImageUri,
  refreshMemes,
  getMeme,
  hasVoted,
} from "../services/contestReads";

import {
  selectVotingOpen,
  selectSubmissionsOpen,
  selectVoteEnded,
  selectSubmissionEnded,
  selectIsCreator,
} from "../utils/contestSelectors";

import { encryptVote64 } from "../hooks/encryptVote";
import { placeEncryptedVoteTx } from "../services/contestWrites";


const ViewContest = () => {
  const params = useParams();
  const routeId = params?.id || params?.slugHash;

  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();
  const { address: walletAddress, isConnected } = useAccount();

  const [isModalOpen, setIsModalOpen] = useState(false);

  // ✅ Preview modal state
  const [previewOpen, setPreviewOpen] = useState(false);
  const [selectedMeme, setSelectedMeme] = useState(null);

  const openPreview = (meme) => {
    setSelectedMeme(meme);
    setPreviewOpen(true);
  };

  const closePreview = () => {
    setPreviewOpen(false);
    setSelectedMeme(null);
  };

  const [contestId, setContestId] = useState(null);
  const [contest, setContest] = useState(null);
  const [contestImageUri, setContestImageUri] = useState("");

  const [memes, setMemes] = useState([]);
  const [votedMemes, setVotedMemes] = useState({});
  const [votingMemeId, setVotingMemeId] = useState(null);
  const [memeVoteState, setMemeVoteState] = useState({});

  const [isProcessing, setIsProcessing] = useState(false);
  const [adminStatus, setAdminStatus] = useState("");
  const [adminError, setAdminError] = useState("");

  const [winnerAddr, setWinnerAddr] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // tick for countdown UI
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const refreshHasVoted = useCallback(
    async (cid) => {
      if (!publicClient || !walletAddress || cid === null || cid === undefined) return;
      try {
        // ✅ new mapping: hasVoted(contestId, walletAddress)
        const voted = await hasVoted(publicClient, cid, walletAddress);
        setVotedMemes((prev) => ({ ...prev, __contestVoted: !!voted }));
      } catch {
        // ignore
      }
    },
    [publicClient, walletAddress]
  );

  // -------------------- Initial load --------------------
  useEffect(() => {
    let mounted = true;

    const load = async () => {
      if (!publicClient) return;
      setLoading(true);
      setError("");

      try {
        const idNum = await resolveContestId(publicClient, routeId, isBytes32);
        if (!mounted) return;
        setContestId(idNum);

        const obj = await readContestOnChain(publicClient, idNum);
        if (!mounted) return;
        setContest(obj);

        const imgUri = await getContestImageUri(publicClient, idNum);
        if (!mounted) return;
        setContestImageUri(imgUri || "");

        const list = await refreshMemes(publicClient, idNum, obj.memeCount);
        if (!mounted) return;
        setMemes(list);

        await refreshHasVoted(idNum);

        if (obj.settled && obj.winningMemeId > 0) {
          try {
            const winnerData = await getMeme(publicClient, idNum, obj.winningMemeId);
            if (mounted) setWinnerAddr(winnerData[0]);
          } catch {
            // ignore
          }
        }

        setLoading(false);
      } catch (e) {
        if (!mounted) return;
        setError(e?.shortMessage || e?.message || "Failed to load contest.");
        setLoading(false);
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, [publicClient, routeId, refreshHasVoted]);

  // -------------------- Phase + selectors --------------------
  const nowSec = Math.floor(Date.now() / 1000);
  const phase = useMemo(() => getPhase(nowSec, contest), [nowSec, contest, tick]);

  const votingOpen = useMemo(() => selectVotingOpen(contest, nowSec), [contest, nowSec, tick]);
  const submissionsOpen = useMemo(() => selectSubmissionsOpen(contest, nowSec), [contest, nowSec, tick]);
  const ended = useMemo(() => selectVoteEnded(contest, nowSec), [contest, nowSec, tick]);

  // ✅ refund only after submission end
  const submissionEnded = useMemo(() => selectSubmissionEnded(contest, nowSec), [contest, nowSec, tick]);

  const isCreator = useMemo(
    () => selectIsCreator(walletAddress, contest?.creator),
    [walletAddress, contest?.creator]
  );

  // -------------------- Voting (FHE) --------------------
  const handleVote = async (memeId) => {
    setAdminError("");
    setAdminStatus("");

    if (!isConnected) return;
    if (!walletClient || !publicClient) return;
    if (contestId === null || contestId === undefined) return;

    if (!votingOpen) return;
    if (votedMemes.__contestVoted) return;
    if (votingMemeId !== null) return;

    try {
      setVotingMemeId(memeId);
      setMemeVoteState((prev) => ({ ...prev, [memeId]: "encrypting" }));

      // Small UX pause
      await new Promise((res) => setTimeout(res, 150));

      const { FHEMemeContestAddress } = await import("../libs/FHEMemeContest");

      // ✅ Encrypt a uint64 "1" vote for the selected meme
      const { encryptedVoteHandle, inputProof } = await encryptVote64({
        contractAddress: FHEMemeContestAddress,
        userAddress: walletAddress,
        value: 1n,
      });

      await placeEncryptedVoteTx({
        walletClient,
        publicClient,
        contestId,
        memeId,
        encryptedVoteHandle,
        inputProof,
        account: walletAddress,
      });

      setMemeVoteState((prev) => ({ ...prev, [memeId]: "voted" }));
      setVotedMemes((prev) => ({ ...prev, __contestVoted: true }));

      await refreshHasVoted(contestId);
    } catch (e) {
      console.error(e);
      setMemeVoteState((prev) => ({ ...prev, [memeId]: "failed" }));
    } finally {
      setVotingMemeId(null);
    }
  };

  // -------------------- Creator actions (Close -> Reveal -> Pay) --------------------

  /**
   * ✅ Your backend/relayer service should return:
   * {
   *   abiEncodedClearScores: "0x...",
   *   decryptionProof: "0x..."
   * }
   *
   * Notes:
   * - `abiEncodedClearScores` must be ABI-encoded `uint64[]` matching meme order [memeId 1..N].
   * - both fields must be hex strings starting with 0x
   */
  const fetchDecryptionPayload = async (cid) => {
    // 🔧 Change this endpoint to your real backend route
    const resp = await fetch(`/api/contests/${cid}/decrypt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contestId: cid }),
    });

    if (!resp.ok) {
      const text = await resp.text().catch(() => "");
      throw new Error(text || "Failed to fetch decryption payload from backend.");
    }

    const data = await resp.json();
    if (!data?.abiEncodedClearScores || !data?.decryptionProof) {
      throw new Error("Backend response missing abiEncodedClearScores or decryptionProof.");
    }

    return data;
  };

  const handleDecryptAndPay = async () => {
    setAdminError("");
    setAdminStatus("");

    if (!isCreator) return;
    if (!walletClient || !publicClient) return;
    if (contestId === null || contestId === undefined) return;
    if (isProcessing) return;

    try {
      setIsProcessing(true);

      const { FHEMemeContestABI, FHEMemeContestAddress } = await import("../libs/FHEMemeContest");

      // 1) Close contest (if not already closed)
      if (!contest?.closed) {
        setAdminStatus("Closing contest…");

        const nonceClose = await publicClient.getTransactionCount({
          address: walletAddress,
          blockTag: "pending",
        });

        const txClose = await walletClient.writeContract({
          address: FHEMemeContestAddress,
          abi: FHEMemeContestABI,
          functionName: "closeContest",
          args: [BigInt(contestId)],
          nonce: nonceClose,
        });

        await publicClient.waitForTransactionReceipt({ hash: txClose });
      }

      // 2) Fetch clear scores + proof from backend/relayer
      setAdminStatus("Requesting decryption proof…");
      const { abiEncodedClearScores, decryptionProof } = await fetchDecryptionPayload(contestId);

      // 3) Reveal results (verifies proof + stores winner)
      setAdminStatus("Revealing results on-chain…");

      const nonceReveal = await publicClient.getTransactionCount({
        address: walletAddress,
        blockTag: "pending",
      });

      const txReveal = await walletClient.writeContract({
        address: FHEMemeContestAddress,
        abi: FHEMemeContestABI,
        functionName: "revealResults",
        args: [BigInt(contestId), abiEncodedClearScores, decryptionProof],
        nonce: nonceReveal,
      });

      await publicClient.waitForTransactionReceipt({ hash: txReveal });

      // 4) Finalize + pay winner
      setAdminStatus("Paying winner…");

      const noncePay = await publicClient.getTransactionCount({
        address: walletAddress,
        blockTag: "pending",
      });

      const txPay = await walletClient.writeContract({
        address: FHEMemeContestAddress,
        abi: FHEMemeContestABI,
        functionName: "finalizeAndPayAfterReveal",
        args: [BigInt(contestId)],
        nonce: noncePay,
      });

      await publicClient.waitForTransactionReceipt({ hash: txPay });

      setAdminStatus("✅ Winner revealed and paid.");

      // Refresh UI
      const obj = await readContestOnChain(publicClient, contestId);
      setContest(obj);

      const list = await refreshMemes(publicClient, contestId, obj.memeCount);
      setMemes(list);

      if (obj.settled && obj.winningMemeId > 0) {
        try {
          const winnerData = await getMeme(publicClient, contestId, obj.winningMemeId);
          setWinnerAddr(winnerData[0]);
        } catch {
          // ignore
        }
      }
    } catch (e) {
      console.error(e);
      setAdminStatus("");
      setAdminError(e?.shortMessage || e?.message || "Decrypt & Pay failed.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRefund = async () => {
    setAdminError("");
    setAdminStatus("");

    if (!isCreator) return;
    if (!walletClient || !publicClient) return;
    if (contestId === null || contestId === undefined) return;
    if (isProcessing) return;

    try {
      setIsProcessing(true);
      setAdminStatus("Processing refund…");

      const nonce = await publicClient.getTransactionCount({
        address: walletAddress,
        blockTag: "pending",
      });

      const { FHEMemeContestABI, FHEMemeContestAddress } = await import("../libs/FHEMemeContest");

      const txHash = await walletClient.writeContract({
        address: FHEMemeContestAddress,
        abi: FHEMemeContestABI,
        functionName: "refundIfNoMemes",
        args: [BigInt(contestId)],
        nonce,
      });

      await publicClient.waitForTransactionReceipt({ hash: txHash });

      setAdminStatus("✅ Refunded to creator.");

      const obj = await readContestOnChain(publicClient, contestId);
      setContest(obj);
    } catch (e) {
      setAdminStatus("");
      setAdminError(e?.shortMessage || e?.message || "Refund failed.");
    } finally {
      setIsProcessing(false);
    }
  };

  // -------------------- UI states --------------------
  const bannerSrc = ipfsToHttp(contestImageUri) || FALLBACK_BANNER;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 border-4 border-amber-400 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-white font-mono uppercase tracking-widest animate-pulse">Entering Arena...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-6">
        <div className="bg-red-500/10 border border-red-500/20 p-8 rounded-3xl text-center">
          <p className="text-red-400 font-mono mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="bg-white/10 hover:bg-white/20 px-6 py-2 rounded-xl text-white font-bold"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const phaseHeadline = contest?.settled
    ? "Arena Finalized"
    : votingOpen
    ? "Voting in Progress"
    : submissionsOpen
    ? "Submissions Open"
    : ended
    ? "Computing Results"
    : "Waiting to Start";

  const phaseDesc = contest?.settled
    ? "The winner has been crowned. Results are displayed below."
    : votingOpen
    ? "Cast your confidential vote. Every vote counts!"
    : submissionsOpen
    ? "The arena is open. Upload your best meme to enter."
    : ended
    ? "Voting has ended. Waiting for the host to decrypt and pay the winner."
    : "This contest will begin soon. Check the countdown.";

  const countdownTo = contest?.settled
    ? null
    : votingOpen
    ? contest?.voteEnd
    : submissionsOpen
    ? contest?.submissionEnd
    : contest?.submissionStart;

  return (
    <div className="min-h-screen bg-gray-900 text-white relative overflow-hidden pt-32 pb-20">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full pointer-events-none">
        <div className="absolute top-[-5%] left-[-10%] w-[40%] h-[40%] bg-amber-400/10 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-[-5%] right-[-10%] w-[40%] h-[40%] bg-blue-500/10 blur-[120px] rounded-full"></div>
      </div>

      <div className="max-w-7xl mx-auto px-6 relative z-10">
        <div className="mb-6">
          <Link
            to="/contests"
            className="inline-flex items-center gap-2 text-sm font-bold text-gray-300 hover:text-white"
          >
            <span className="opacity-70">←</span> Back to contests
          </Link>
        </div>

        {/* PHASE */}
        <div className="mb-12 rounded-[2.5rem] border backdrop-blur-xl p-10 transition-all duration-700 relative overflow-hidden bg-gray-800/40 border-white/5">
          <div className="flex flex-col md:flex-row items-center justify-between gap-8 relative z-10">
            <div className="flex items-center gap-8">
              <div className="w-20 h-20 rounded-3xl flex items-center justify-center text-4xl shadow-2xl bg-white/5 text-amber-300">
                {contest?.settled ? "🏁" : votingOpen ? "🗳️" : submissionsOpen ? "⌛" : ended ? "⏱️" : "⏱️"}
              </div>

              <div>
                <h2 className="text-4xl font-black text-white mb-2">{phaseHeadline}</h2>
                <p className="text-gray-400 text-lg font-medium max-w-md">{phaseDesc}</p>
              </div>
            </div>

            <div className="flex flex-col items-center md:items-end gap-2 min-w-[220px]">
              <span className="text-xs uppercase font-black tracking-widest text-amber-400">
                {contest?.settled ? "Status" : "Ends In"}
              </span>
              <div className="text-5xl font-mono font-black text-white tracking-tighter tabular-nums">
                {contest?.settled ? "DONE" : countdownTo ? formatCountdown(countdownTo) : "—"}
              </div>
            </div>
          </div>
        </div>

        {/* CREATOR ACTIONS */}
        {isCreator && (
          <>
            {ended && !contest?.settled && !contest?.refunded && (
              <div className="mb-12 bg-amber-400/10 border border-amber-400/30 backdrop-blur-md rounded-3xl p-8 flex flex-col md:flex-row items-center justify-between gap-6">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="bg-amber-400 text-black text-[10px] font-black px-3 py-1 rounded-lg uppercase tracking-wider">
                      Host Admin
                    </span>
                  </div>
                  <h2 className="text-2xl font-bold text-white">
                    {Number(contest?.memeCount || 0) > 0
                      ? "Voting complete. Decrypt and pay the winner?"
                      : "No entries found."}
                  </h2>

                  <div className="mt-2 space-y-1">
                    {adminStatus && <p className="text-amber-200 text-sm font-semibold">{adminStatus}</p>}
                    {adminError && <p className="text-red-300 text-sm font-semibold">{adminError}</p>}
                  </div>
                </div>

                <button
                  onClick={handleDecryptAndPay}
                  disabled={isProcessing || Number(contest?.memeCount || 0) === 0}
                  className={`px-10 py-4 rounded-2xl font-black transition-all ${
                    isProcessing || Number(contest?.memeCount || 0) === 0
                      ? "bg-gray-700 text-gray-400 cursor-not-allowed"
                      : "bg-amber-400 hover:bg-amber-300 text-black"
                  }`}
                >
                  {isProcessing ? "Decrypting…" : "Decrypt & Pay Winner"}
                </button>
              </div>
            )}

            {submissionEnded &&
              !contest?.settled &&
              !contest?.refunded &&
              Number(contest?.memeCount || 0) === 0 && (
                <div className="mb-12 bg-red-500/10 border border-red-500/30 backdrop-blur-md rounded-3xl p-8 flex flex-col md:flex-row items-center justify-between gap-6">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="bg-red-500 text-black text-[10px] font-black px-3 py-1 rounded-lg uppercase tracking-wider">
                        Host Admin
                      </span>
                    </div>
                    <h2 className="text-2xl font-bold text-white">No entries? You can refund the reward.</h2>
                    <p className="text-gray-300 text-sm mt-1">
                      Available after submissions end (contract will enforce this).
                    </p>
                  </div>

                  <button
                    onClick={handleRefund}
                    disabled={isProcessing || !submissionEnded}
                    className={`px-10 py-4 rounded-2xl font-black transition-all ${
                      isProcessing
                        ? "bg-gray-700 text-gray-400 cursor-not-allowed"
                        : "bg-red-500 hover:bg-red-400 text-black"
                    }`}
                  >
                    {isProcessing ? "Processing…" : "Refund Reward"}
                  </button>
                </div>
              )}
          </>
        )}

        {/* HERO */}
        <div className="rounded-[3.5rem] overflow-hidden shadow-2xl mb-20 bg-gray-950 border border-white/10 relative">
          <div className="relative h-[450px]">
            <img src={bannerSrc} className="w-full h-full object-cover opacity-80" alt="banner" />
            <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-gray-950/20 to-transparent" />

            <div className="absolute bottom-0 left-0 p-10 md:p-16 w-full">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-10">
                <div className="max-w-3xl">
                  <div className="flex items-center gap-4 mb-4">
                    <span className="px-4 py-1.5 rounded-lg bg-black/60 backdrop-blur-md border border-white/20 text-amber-400 text-[11px] font-black uppercase tracking-widest">
                      💰 {contest?.rewardEth} ETH Pool
                    </span>
                    <span className="px-4 py-1.5 rounded-lg bg-black/60 backdrop-blur-md border border-white/20 text-gray-300 text-[11px] font-black uppercase tracking-widest">
                      Host: {shortAddr(contest?.creator)}
                    </span>
                  </div>

                  <h1 className="text-6xl md:text-8xl font-black text-white mb-6 tracking-tighter leading-[0.85] drop-shadow-2xl">
                    {contest?.name}
                  </h1>

                  <p className="text-white text-xl font-bold italic drop-shadow-md">
                    {contest?.description ? `"${contest.description}"` : "“No description provided.”"}
                  </p>
                </div>

                {submissionsOpen && (
                  <button
                    onClick={() => setIsModalOpen(true)}
                    className="bg-sky-400 hover:bg-sky-300 text-black px-12 py-6 rounded-[2rem] font-black text-xl transition-all shadow-2xl shadow-sky-400/40 transform hover:-translate-y-1"
                  >
                    Submit Entry
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ENTRIES COUNT */}
        <div className="mb-12 flex items-center gap-4">
          <h3 className="text-5xl font-black tracking-tight text-white">The Entries</h3>
          <div className="h-[2px] flex-grow bg-white/10"></div>
          <span className="bg-white/5 border border-white/10 px-6 py-2 rounded-2xl text-lg font-black text-gray-400">
            {memes.length}
          </span>
        </div>

        {/* GRID */}
        {memes.length === 0 ? (
          <div className="text-center py-40 bg-gray-800/20 rounded-[4rem] border border-dashed border-white/10">
            <p className="text-gray-500 font-black text-2xl uppercase tracking-[0.2em]">Arena is currently empty</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-10">
            {memes.map((meme) => {
              const isWinner = contest?.settled && contest?.winningMemeId === meme.id;

              const canUserVote =
                votingOpen &&
                !votedMemes.__contestVoted &&
                !contest?.settled &&
                !contest?.refunded &&
                votingMemeId === null;

              const state = memeVoteState[meme.id] || "idle";

              const buttonLabel = votedMemes.__contestVoted
                ? "Voted"
                : !votingOpen
                ? ended
                  ? "Voting Ended"
                  : "Voting Not Started"
                : state === "encrypting"
                ? "Encrypting…"
                : state === "failed"
                ? "Try Again"
                : "Cast Vote";

              return (
                <div
                  key={meme.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openPreview(meme)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") openPreview(meme);
                  }}
                  className={`group bg-gray-900 rounded-[3rem] overflow-hidden border transition-all duration-500 cursor-zoom-in ${
                    isWinner ? "border-emerald-500 ring-4 ring-emerald-500/20" : "border-white/5 hover:border-white/20"
                  }`}
                >
                  <div className="aspect-square overflow-hidden relative">
                    <img
                      src={meme.image}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                      alt={meme.title}
                      draggable={false}
                    />
                    {isWinner && (
                      <div className="absolute top-6 right-6 bg-emerald-500 text-black text-[10px] font-black px-5 py-2.5 rounded-2xl shadow-2xl uppercase tracking-widest">
                        Arena Winner
                      </div>
                    )}
                  </div>

                  <div className="p-10">
                    <h4 className="font-black text-2xl truncate mb-1 text-white">{meme.title}</h4>
                    <p className="text-xs text-gray-500 font-bold uppercase tracking-widest mb-4">
                      By {shortAddr(meme.creator)}
                    </p>

                    <p className="text-[11px] text-gray-500 mb-8">Votes are encrypted and hidden.</p>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleVote(meme.id);
                      }}
                      disabled={
                        !canUserVote &&
                        !(
                          state === "failed" &&
                          votingOpen &&
                          !votedMemes.__contestVoted &&
                          votingMemeId === null
                        )
                      }
                      className={`w-full py-5 rounded-[1.5rem] font-black text-xs uppercase tracking-[0.2em] transition-all border ${
                        canUserVote ||
                        (state === "failed" && votingOpen && !votedMemes.__contestVoted && votingMemeId === null)
                          ? "bg-white/5 text-white border-white/10 hover:bg-amber-400 hover:text-black hover:border-amber-400"
                          : "bg-gray-950 text-gray-600 border-white/5 cursor-not-allowed"
                      }`}
                    >
                      {votingMemeId === meme.id ? "Encrypting…" : buttonLabel}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ✅ Preview Modal */}
        <MemePreviewModal isOpen={previewOpen} onClose={closePreview} meme={selectedMeme} />

        <UploadMemeModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          contestId={contestId}
          onMemeSubmitted={async ({ contestId: cid, memeId, title }) => {
            if (cid !== null && memeId) writeTitle(cid, memeId, title);

            const obj = await readContestOnChain(publicClient, contestId);
            setContest(obj);

            const list = await refreshMemes(publicClient, contestId, obj.memeCount);
            setMemes(list);
          }}
        />
      </div>
    </div>
  );
};

export default ViewContest;
