// src/utils/votingConfig.js

// voteState: NOT_STARTED | OPEN | ENDED
export const VoteState = Object.freeze({
  NOT_STARTED: "NOT_STARTED",
  OPEN: "OPEN",
  ENDED: "ENDED",
});

export const formatCountdown = (targetTs) => {
  const now = Math.floor(Date.now() / 1000);
  const diff = Math.max(Number(targetTs || 0) - now, 0);

  const d = Math.floor(diff / 86400);
  const h = Math.floor((diff % 86400) / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;

  if (diff === 0) return "00:00:00";
  if (d > 0) return `${d}d ${String(h).padStart(2, "0")}h`;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

export const getPhase = (nowSec, contest) => {
  if (!contest) {
    return {
      label: "Loading",
      pill: "bg-gray-700",
      canUpload: false,
      voteState: VoteState.NOT_STARTED,
      countdownLabel: "",
      countdownTo: 0,
    };
  }

  const ended =
    contest.closed ||
    contest.settled ||
    nowSec > contest.voteEnd ||
    !contest.active;

  const inSubmission =
    nowSec >= contest.submissionStart &&
    nowSec <= contest.submissionEnd &&
    contest.active &&
    !contest.closed;

  const inVoting =
    nowSec >= contest.voteStart &&
    nowSec <= contest.voteEnd &&
    contest.active &&
    !contest.closed;

  // before submissions begin
  if (!ended && nowSec < contest.submissionStart) {
    return {
      label: "⏳ Not Started Yet",
      pill: "bg-gray-700",
      canUpload: false,
      voteState: VoteState.NOT_STARTED,
      countdownLabel: "Starts in",
      countdownTo: contest.submissionStart,
    };
  }

  // submissions open
  if (inSubmission) {
    return {
      label: "✨ Submissions Open",
      pill: "bg-sky-600",
      canUpload: true,
      voteState: VoteState.NOT_STARTED,
      countdownLabel: "Submission ends in",
      countdownTo: contest.submissionEnd,
    };
  }

  // submission ended, voting not started yet
  if (!ended && nowSec < contest.voteStart) {
    return {
      label: "🕒 Voting Not Started Yet",
      pill: "bg-gray-700",
      canUpload: false,
      voteState: VoteState.NOT_STARTED,
      countdownLabel: "Voting starts in",
      countdownTo: contest.voteStart,
    };
  }

  // voting open
  if (inVoting) {
    return {
      label: "🔥 Voting Live",
      pill: "bg-amber-500",
      canUpload: false,
      voteState: VoteState.OPEN,
      countdownLabel: "Voting ends in",
      countdownTo: contest.voteEnd,
    };
  }

  // ended
  if (ended) {
    return {
      label: "🏛️ Closed",
      pill: "bg-gray-700",
      canUpload: false,
      voteState: VoteState.ENDED,
      countdownLabel: "Ended",
      countdownTo: 0,
    };
  }

  // fallback
  return {
    label: "Pending",
    pill: "bg-gray-700",
    canUpload: false,
    voteState: VoteState.NOT_STARTED,
    countdownLabel: "",
    countdownTo: 0,
  };
};

export const voteButtonLabel = ({ hasVoted, voteState }) => {
  if (hasVoted) return "Voted!";
  if (voteState === VoteState.NOT_STARTED) return "Voting Not Started";
  if (voteState === VoteState.ENDED) return "Voting Ended";
  return "Vote";
};

export const canVoteNow = (voteState) => voteState === VoteState.OPEN;
