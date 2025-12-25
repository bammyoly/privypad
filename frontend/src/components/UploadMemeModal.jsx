import React, { useEffect, useMemo, useState } from "react";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { decodeEventLog } from "viem";

import {
  FHEMemeContestABI,
  FHEMemeContestAddress,
} from "../libs/FHEMemeContest";

// -------- helpers ----------
const ipfsToHttp = (uri) => {
  if (!uri) return "";
  if (uri.startsWith("ipfs://")) return uri.replace("ipfs://", "https://ipfs.io/ipfs/");
  return uri;
};

const isProbablyUrl = (v) => {
  try {
    if (String(v || "").startsWith("ipfs://")) return true;
    new URL(v);
    return true;
  } catch {
    return false;
  }
};

const extractMemeIdFromReceipt = (receipt) => {
  for (const log of receipt?.logs || []) {
    try {
      const decoded = decodeEventLog({
        abi: FHEMemeContestABI,
        data: log.data,
        topics: log.topics,
      });
      if (decoded?.eventName === "MemeSubmitted") {
        const memeId = decoded?.args?.memeId;
        if (memeId !== undefined && memeId !== null) return Number(memeId);
      }
    } catch { }
  }
  return null;
};

const UploadMemeModal = ({ isOpen, onClose, contestId, onMemeSubmitted }) => {
  const publicClient = usePublicClient();
  const { isConnected } = useAccount();
  const { writeContractAsync, isPending } = useWriteContract();

  const [memeLink, setMemeLink] = useState("");
  const [title, setTitle] = useState("");
  const [step, setStep] = useState("idle"); // idle, signing, confirming, success
  const [errMsg, setErrMsg] = useState("");

  useEffect(() => {
    if (isOpen) {
      setStep("idle");
      setErrMsg("");
    }
  }, [isOpen]);

  const previewUrl = useMemo(() => ipfsToHttp(memeLink.trim()), [memeLink]);

  const canSubmit =
    Boolean(title.trim()) &&
    Boolean(memeLink.trim()) &&
    isProbablyUrl(memeLink.trim()) &&
    contestId !== null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrMsg("");
    if (!isConnected) return setErrMsg("Please connect your wallet first.");
    if (!canSubmit) return setErrMsg("Details incomplete.");

    try {
      setStep("signing");
      const txHash = await writeContractAsync({
        abi: FHEMemeContestABI,
        address: FHEMemeContestAddress,
        functionName: "submitMeme",
        args: [BigInt(contestId), memeLink.trim()],
      });

      setStep("confirming");
      const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
      const memeId = extractMemeIdFromReceipt(receipt);

      setStep("success");

      if (typeof onMemeSubmitted === "function") {
        onMemeSubmitted({
          contestId,
          memeId: memeId ?? null,
          title: title.trim(),
          mediaUri: memeLink.trim(),
          txHash,
        });
      }

      setTimeout(() => {
        setMemeLink("");
        setTitle("");
        onClose?.();
      }, 2000);
    } catch (err) {
      setErrMsg(err?.shortMessage || "Transaction failed");
      setStep("idle");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-gray-950/80 backdrop-blur-md transition-opacity" onClick={onClose} />

      {/* Modal Container */}
      <div className="relative w-full max-w-xl bg-gray-900 border border-white/10 rounded-[2.5rem] shadow-[0_0_50px_rgba(0,0,0,0.5)] overflow-hidden">
        
        {/* Top Accent Bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-sky-500 via-amber-400 to-sky-500" />

        <div className="p-8 sm:p-10">
          <div className="flex justify-between items-start mb-8">
            <div>
              <h3 className="text-3xl font-black text-white tracking-tighter">Enter the <span className="text-amber-400">Arena</span></h3>
              <p className="text-gray-500 text-[10px] font-black uppercase tracking-[0.2em] mt-1">Arena ID: #{String(contestId)}</p>
            </div>
            <button onClick={onClose} className="p-2 bg-white/5 rounded-full text-gray-400 hover:text-white hover:bg-white/10 transition-all">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>

          {errMsg && (
            <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-sm font-bold flex items-center gap-3">
              <span className="w-2 h-2 bg-red-400 rounded-full animate-pulse" />
              {errMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Image Preview Area */}
            <div className="group relative aspect-video w-full rounded-3xl bg-black/40 border-2 border-dashed border-white/5 overflow-hidden transition-all hover:border-sky-400/30">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="w-full h-full object-contain"
                  onError={(e) => { e.currentTarget.src = "https://via.placeholder.com/800x450?text=Invalid+Image+Link"; }}
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500 gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-2xl">🖼️</div>
                  <p className="text-xs font-bold uppercase tracking-widest">Image Preview</p>
                </div>
              )}
            </div>

            <div className="space-y-4">
              {/* Title Input */}
              <div className="relative">
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2 block ml-1">Meme Title</label>
                <input
                  type="text"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-6 text-white focus:outline-none focus:border-sky-400/50 transition-all font-bold placeholder:text-gray-700"
                  placeholder="The Ultimate Rickroll..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={step !== "idle"}
                />
              </div>

              {/* Link Input */}
              <div className="relative">
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2 block ml-1">Media Link (IPFS/HTTPS)</label>
                <input
                  type="text"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-6 text-white font-mono text-sm focus:outline-none focus:border-sky-400/50 transition-all placeholder:text-gray-700"
                  placeholder="ipfs://... or https://..."
                  value={memeLink}
                  onChange={(e) => setMemeLink(e.target.value)}
                  disabled={step !== "idle"}
                />
              </div>
            </div>

            {/* Action Button */}
            <button
              type="submit"
              disabled={!canSubmit || step !== "idle"}
              className={`w-full py-5 rounded-2xl font-black uppercase tracking-widest text-sm transition-all relative overflow-hidden group ${
                !canSubmit || step !== "idle" 
                ? "bg-gray-800 text-gray-600 cursor-not-allowed" 
                : "bg-sky-400 text-black hover:bg-sky-300 shadow-xl shadow-sky-400/20 active:scale-95"
              }`}
            >
              <div className="relative z-10 flex items-center justify-center gap-3">
                {step === "signing" && <><span className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin" /> Check Wallet</>}
                {step === "confirming" && <><span className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin" /> Minting on Chain...</>}
                {step === "success" && <>✅ Submission Complete!</>}
                {step === "idle" && <>Launch Submission</>}
              </div>
              
              {/* Progress Fill Layer */}
              {(step === "signing" || step === "confirming") && (
                <div className="absolute inset-y-0 left-0 bg-white/20 animate-[progress_3s_ease-in-out_infinite]" style={{ width: '30%' }} />
              )}
            </button>
          </form>

          <p className="text-center text-[10px] text-gray-600 font-bold uppercase tracking-[0.2em] mt-8">
            Confidential Voting powered by FHE
          </p>
        </div>
      </div>
    </div>
  );
};

export default UploadMemeModal;