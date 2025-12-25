
export function selectVotingOpen(contest, nowSec) {
  if (!contest) return false;
  const vs = Number(contest.voteStart || 0);
  const ve = Number(contest.voteEnd || 0);
  return nowSec >= vs && nowSec < ve && !contest.settled && !contest.refunded && !contest.closed;
}

export function selectSubmissionsOpen(contest, nowSec) {
  if (!contest) return false;
  const ss = Number(contest.submissionStart || 0);
  const se = Number(contest.submissionEnd || 0);
  return nowSec >= ss && nowSec < se && !contest.settled && !contest.refunded && !contest.closed;
}

export function selectVoteEnded(contest, nowSec) {
  if (!contest) return false;
  return nowSec >= Number(contest.voteEnd || 0);
}

export function selectSubmissionEnded(contest, nowSec) {
  if (!contest) return false;
  return nowSec >= Number(contest.submissionEnd || 0);
}

export function selectIsCreator(walletAddress, contestCreator) {
  if (!walletAddress || !contestCreator) return false;
  return walletAddress.toLowerCase() === String(contestCreator).toLowerCase();
}
