import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { usePublicClient } from "wagmi";
import { formatEther } from "viem";

import {
  FHEMemeContestABI,
  FHEMemeContestAddress,
} from "../libs/FHEMemeContest";

const safeLower = (v) => String(v || "").toLowerCase();

const ipfsToHttp = (uri) => {
  if (!uri) return "";
  if (uri.startsWith("ipfs://"))
    return uri.replace("ipfs://", "https://ipfs.io/ipfs/");
  return uri;
};

const fallbackImage = "https://images.unsplash.com/photo-1614850523296-d8c1af93d400?q=80&w=1000&auto=format&fit=crop";

const isZeroBytes32 = (v) =>
  !v ||
  v === "0x0000000000000000000000000000000000000000000000000000000000000000";

const formatCountdown = (targetTs) => {
  const now = Math.floor(Date.now() / 1000);
  const diff = Math.max(Number(targetTs) - now, 0);
  const d = Math.floor(diff / 86400);
  const h = Math.floor((diff % 86400) / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;

  if (diff === 0) return "EXPIRED";
  if (d > 0) return `${d}d ${h}h`;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

const formatRewardEth = (rewardWeiLike) => {
  try {
    const wei = BigInt(rewardWeiLike || 0);
    if (wei === 0n) return "0.00";
    const ethNum = parseFloat(formatEther(wei));
    return ethNum >= 1 ? ethNum.toFixed(2) : ethNum.toFixed(4);
  } catch { return "0.00"; }
};

const Contests = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [contests, setContests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const publicClient = usePublicClient();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let mounted = true;
    const loadContests = async () => {
      if (!publicClient) return;
      setIsLoading(true);
      try {
        const nextId = await publicClient.readContract({
          address: FHEMemeContestAddress,
          abi: FHEMemeContestABI,
          functionName: "nextContestId",
        });
        const total = Number(nextId);
        
        if (!mounted) return;
        if (!total || total <= 0) {
          setContests([]);
          setIsLoading(false);
          return;
        }

        const contestCalls = [];
        const imageCalls = [];
        const slugHashCalls = [];

        for (let i = 0; i < total; i++) {
          const args = [BigInt(i)];
          contestCalls.push({ address: FHEMemeContestAddress, abi: FHEMemeContestABI, functionName: "getContest", args });
          imageCalls.push({ address: FHEMemeContestAddress, abi: FHEMemeContestABI, functionName: "getContestImageUri", args });
          slugHashCalls.push({ address: FHEMemeContestAddress, abi: FHEMemeContestABI, functionName: "contestIdToSlugHash", args });
        }

        const [contestResults, imageResults, slugHashResults] = await Promise.all([
          publicClient.multicall({ contracts: contestCalls, allowFailure: true }),
          publicClient.multicall({ contracts: imageCalls, allowFailure: true }),
          publicClient.multicall({ contracts: slugHashCalls, allowFailure: true }),
        ]);

        const nowSec = Math.floor(Date.now() / 1000);
        const parsed = contestResults.map((r, idx) => {
          if (!r || r.status !== "success") return null;
          
          const [
            creator, name, description, sStart, sEnd, vStart, vEnd, 
            active, closed, settled, memeCount, winningMemeId, winningScore,
            rewardWei, initialRewardWei, rewardPaid
          ] = r.result;

          const isInSubmission = nowSec >= Number(sStart) && nowSec <= Number(sEnd) && active && !closed;
          const isInVoting = nowSec >= Number(vStart) && nowSec <= Number(vEnd) && active && !closed;
          const isPast = closed || settled || nowSec > Number(vEnd) || !active;

          let status = "Latest";
          if (isInVoting) status = "Trending";
          else if (isPast) status = "Past";

          const imageUri = imageResults?.[idx]?.status === "success" ? imageResults[idx].result : "";
          const slugHash = slugHashResults?.[idx]?.status === "success" ? slugHashResults[idx].result : "";
          
          return {
            id: idx,
            name: String(name || `Contest #${idx}`),
            rewardEthLabel: formatRewardEth(initialRewardWei),
            rewardPaid: Boolean(rewardPaid),
            status,
            image: ipfsToHttp(imageUri) || fallbackImage,
            entries: Number(memeCount),
            href: !isZeroBytes32(slugHash) ? `/contest/${slugHash}` : `/contest/${idx}`,
            countdownTarget: status === "Latest" ? Number(sEnd) : status === "Trending" ? Number(vEnd) : 0,
            winningMemeId: Number(winningMemeId),
            settled: Boolean(settled)
          };
        }).filter(Boolean);

        if (mounted) {
          setContests(parsed.sort((a, b) => b.id - a.id));
          setIsLoading(false);
        }
      } catch (err) {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };
    loadContests();
    return () => { mounted = false; };
  }, [publicClient]);

  const filteredContests = useMemo(() => {
    if (!searchTerm) return contests;
    return contests.filter((c) => safeLower(c.name).includes(safeLower(searchTerm)));
  }, [contests, searchTerm]);

  const sections = [
    { title: "🔥 Trending Now", data: filteredContests.filter(c => c.status === "Trending") },
    { title: "Open Submissions", data: filteredContests.filter(c => c.status === "Latest") },
    { title: "Past Contests", data: filteredContests.filter(c => c.status === "Past") },
  ];

  const ContestCard = ({ contest }) => (
    <Link to={contest.href} className="group relative flex flex-col bg-gray-800 border border-white/5 rounded-[2rem] overflow-hidden hover:border-amber-400/30 transition-all duration-500 shadow-2xl">
      <div className="relative h-64 overflow-hidden">
        <img src={contest.image} alt={contest.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
        <div className="absolute inset-0 bg-gradient-to-t from-gray-900 via-transparent to-transparent" />
        
        <div className="absolute top-4 left-4">
          <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest backdrop-blur-md border ${
            contest.status === "Trending" ? "bg-amber-400/20 text-amber-400 border-amber-400/20" : 
            contest.status === "Latest" ? "bg-sky-400/20 text-sky-400 border-sky-400/20" : "bg-gray-800/50 text-gray-400 border-white/5"
          }`}>
            {contest.status === "Trending" ? "• Voting" : contest.status === "Latest" ? "• Open" : "Ended"}
          </span>
        </div>
      </div>

      <div className="p-8 -mt-12 relative z-10">
        <div className="bg-gray-900 border border-white/5 rounded-2xl p-4 mb-6 shadow-2xl">
          <p className="text-[10px] uppercase tracking-[0.2em] text-gray-500 font-bold mb-1">Total Prize Pool</p>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-white">{contest.rewardEthLabel}</span>
            <span className="text-amber-400 font-bold text-sm">ETH</span>
          </div>
        </div>

        <h3 className="text-2xl font-bold text-white mb-2 group-hover:text-amber-400 transition-colors truncate">{contest.name}</h3>
        
        <div className="flex justify-between items-center text-sm mb-6">
          <div className="flex flex-col">
            <span className="text-gray-500 text-[10px] uppercase font-bold tracking-wider">Time Left</span>
            <span className="text-gray-200 font-mono font-bold">
              {contest.status === "Past" ? "CLOSED" : formatCountdown(contest.countdownTarget)}
            </span>
          </div>
          <div className="flex flex-col text-right">
            <span className="text-gray-500 text-[10px] uppercase font-bold tracking-wider">Entries</span>
            <span className="text-gray-200 font-bold">{contest.entries} Memes</span>
          </div>
        </div>

        <button className="w-full py-4 rounded-xl bg-white/5 border border-white/10 text-white font-black text-xs uppercase tracking-widest group-hover:bg-amber-400 group-hover:text-black group-hover:border-amber-400 transition-all duration-300">
          {contest.status === "Past" ? "View Results" : "Enter Arena"}
        </button>
      </div>
    </Link>
  );

  return (
    <div className="min-h-screen bg-gray-900 text-white relative overflow-hidden pt-32 pb-20">
      
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-amber-400/10 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/10 blur-[120px] rounded-full"></div>
      </div>

      <div className="max-w-7xl mx-auto px-6 relative z-10">
        
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-8">
          <div className="max-w-2xl">
            <h2 className="text-5xl md:text-7xl font-black tracking-tighter mb-4">
              Explore <span className="text-amber-400">Arenas</span>
            </h2>
            <p className="text-gray-400 text-lg font-medium leading-relaxed">
              Participate in confidential contests powered by Zama FHE.
            </p>
          </div>

          <div className="relative w-full md:w-96 group">
            <div className="absolute inset-y-0 left-5 flex items-center pointer-events-none text-gray-500 group-focus-within:text-amber-400">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            </div>
            <input
              type="text"
              placeholder="Search Arenas..."
              className="w-full bg-gray-800 border border-white/5 rounded-2xl py-5 pl-14 pr-6 text-sm focus:outline-none focus:border-amber-400/50 focus:bg-gray-800 transition-all font-bold shadow-xl"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-32">
            <div className="w-12 h-12 border-4 border-amber-400/20 border-t-amber-400 rounded-full animate-spin mb-4"></div>
            <p className="text-gray-500 font-black tracking-widest uppercase text-xs">Syncing with Blockchain</p>
          </div>
        ) : filteredContests.length === 0 ? (
          <div className="text-center py-32 bg-gray-800/50 rounded-[3rem] border border-dashed border-white/10">
            <h3 className="text-2xl font-bold mb-2 text-gray-300">No Arenas Found</h3>
            <Link to="/create" className="px-10 py-4 bg-amber-400 text-black font-black rounded-2xl hover:bg-amber-300 transition-all inline-block mt-6">
              Launch Contest
            </Link>
          </div>
        ) : (
          <div className="space-y-32">
            {sections.map((section, idx) => section.data.length > 0 && (
              <div key={idx}>
                <div className="flex items-center gap-4 mb-10">
                  <h3 className="text-3xl font-black tracking-tight">{section.title}</h3>
                  <div className="h-[1px] flex-1 bg-white/5"></div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                  {section.data.map(c => <ContestCard key={c.id} contest={c} />)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Contests;