import { formatEther } from "viem";

export const ipfsToHttp = (uri) => {
  if (!uri) return "";
  if (uri.startsWith("ipfs://")) return uri.replace("ipfs://", "https://ipfs.io/ipfs/");
  return uri;
};

export const isBytes32 = (v) => typeof v === "string" && v.startsWith("0x") && v.length === 66;

export const shortAddr = (a) => {
  const s = String(a || "");
  if (!s.startsWith("0x") || s.length < 10) return s || "—";
  return `${s.slice(0, 6)}…${s.slice(-4)}`;
};

export const toBigIntSafe = (v) => {
  try {
    if (typeof v === "bigint") return v;
    if (typeof v === "number") return BigInt(v);
    if (typeof v === "string") return BigInt(v);
    return BigInt(v?.toString?.() || "0");
  } catch {
    return 0n;
  }
};

export const formatRewardEth = (weiLike) => {
  try {
    const wei = toBigIntSafe(weiLike);
    const ethStr = formatEther(wei);
    const num = Number(ethStr);
    if (!Number.isFinite(num)) return "0.0000";
    if (num === 0) return "0.0000";
    if (num < 0.01) return num.toFixed(4);
    if (num < 1) return num.toFixed(3);
    return num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  } catch {
    return "0.0000";
  }
};

// ---- meme title local storage helpers ----
export const lsKey = (contestId) => `memeTitles:${contestId}`;

export const readTitleMap = (contestId) => {
  try {
    const raw = localStorage.getItem(lsKey(contestId));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export const writeTitle = (contestId, memeId, title) => {
  try {
    const map = readTitleMap(contestId);
    map[String(memeId)] = String(title || "");
    localStorage.setItem(lsKey(contestId), JSON.stringify(map));
  } catch {}
};

// ---- fallbacks ----
export const FALLBACK_BANNER =
  "https://images.unsplash.com/photo-1614850523296-d8c1af93d400?q=80&w=1600&auto=format&fit=crop";

export const FALLBACK_MEME = "https://via.placeholder.com/600x600?text=Meme";
