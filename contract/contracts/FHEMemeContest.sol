// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";
import { FHE, euint64, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";

/// @title FHEMemeContest
/// @notice Meme contest with:
///  - ETH reward held in escrow in this contract (per contest)
///  - Meme submissions
///  - Encrypted voting (FHE)
///  - Close contest -> make scores decryptable
///  - Reveal results (creator-only) verifying proof
///  - Finalize + pay winner (creator-only) AFTER reveal
///  - Refund to creator if no memes (after submission ends)
///  - initialRewardWei for UI display even after payout/refund
contract FHEMemeContest is ZamaEthereumConfig {
    using FHE for *;

    // ---------------------------------------------------------------------
    // Structs
    // ---------------------------------------------------------------------

    struct Contest {
        uint256 id;
        address creator;

        string name;
        string description;

        uint64 submissionStart;
        uint64 submissionEnd;

        uint64 voteStart;
        uint64 voteEnd;

        bool active;
        bool closed;
        bool settled;

        uint256 memeCount;
        uint256 winningMemeId;

        // winningScore = decrypted winning score (fits in uint64 for UI simplicity)
        uint64 winningScore;

        // ETH escrow (current balance; goes to 0 on payout/refund)
        uint256 rewardWei;

        // Permanent display value (total funded for this contest, never decreases)
        uint256 initialRewardWei;

        bool rewardPaid;
        bool refunded;
    }

    struct Meme {
        uint256 id;
        uint256 contestId;
        address creator;
        string  mediaUri;

        // FHE path
        euint64 encryptedScore;

        // OPTIONAL: public counter for UI (NOT used to decide winner)
        // This is just "number of votes cast for this meme" and can be removed if you prefer.
        uint256 voteCount;

        // tie-breaker: earliest timestamp wins if scores tie
        uint64 submittedAt;
    }

    // ---------------------------------------------------------------------
    // Storage
    // ---------------------------------------------------------------------

    uint256 public nextContestId;

    mapping(uint256 => Contest) public contests;
    mapping(uint256 => mapping(uint256 => Meme)) public memes;

    // ✅ One vote per contest per address
    mapping(uint256 => mapping(address => bool)) public hasVoted;

    // contestId => image URI
    mapping(uint256 => string) public contestImageUri;

    // slugHash => contestId + 1 (0 = unused)
    mapping(bytes32 => uint256) public slugToContestIdPlusOne;
    mapping(uint256 => bytes32) public contestIdToSlugHash;

    // ---------------------------------------------------------------------
    // Events
    // ---------------------------------------------------------------------

    event ContestCreated(
        uint256 indexed contestId,
        address indexed creator,
        string name,
        string description,
        uint64 submissionStart,
        uint64 submissionEnd,
        uint64 voteStart,
        uint64 voteEnd
    );

    event ContestFunded(uint256 indexed contestId, uint256 amountWei, uint256 newTotalRewardWei);

    event ContestImageUriSet(uint256 indexed contestId, string imageUri);
    event ContestSlugSet(uint256 indexed contestId, bytes32 indexed slugHash);

    event MemeSubmitted(
        uint256 indexed contestId,
        uint256 indexed memeId,
        address indexed creator,
        string mediaUri
    );

    event VotePlaced(
        uint256 indexed contestId,
        uint256 indexed memeId,
        address indexed voter
    );

    event ContestClosed(uint256 indexed contestId);

    event ResultsRevealed(
        uint256 indexed contestId,
        uint256 winningMemeId,
        uint64 winningScore
    );

    event ContestFinalizedAndPaid(
        uint256 indexed contestId,
        uint256 indexed winningMemeId,
        address indexed winner,
        uint256 rewardWei
    );

    event ContestRefunded(
        uint256 indexed contestId,
        address indexed creator,
        uint256 refundWei
    );

    // ---------------------------------------------------------------------
    // Modifiers
    // ---------------------------------------------------------------------

    modifier contestExists(uint256 contestId) {
        require(contestId < nextContestId, "Contest does not exist");
        _;
    }

    modifier onlyCreator(uint256 contestId) {
        require(msg.sender == contests[contestId].creator, "Only contest creator");
        _;
    }

    // ---------------------------------------------------------------------
    // Time helper
    // ---------------------------------------------------------------------

    function _toSeconds(
        uint64 days_,
        uint64 hours_,
        uint64 minutes_
    ) internal pure returns (uint64) {
        return days_ * 86400 + hours_ * 3600 + minutes_ * 60;
    }

    // ---------------------------------------------------------------------
    // Contest lifecycle + escrow funding
    // ---------------------------------------------------------------------

    /// @notice Create a contest and optionally fund the reward escrow via msg.value
    function createContest(
        string calldata _name,
        string calldata _description,
        uint64 submissionDays,
        uint64 submissionHours,
        uint64 submissionMinutes,
        uint64 votingDays,
        uint64 votingHours,
        uint64 votingMinutes
    ) external payable returns (uint256 contestId) {
        require(bytes(_name).length > 0, "Name required");

        uint64 nowTs = uint64(block.timestamp);

        uint64 submissionDuration = _toSeconds(submissionDays, submissionHours, submissionMinutes);
        uint64 votingDuration     = _toSeconds(votingDays, votingHours, votingMinutes);

        require(submissionDuration > 0, "Submission duration must be > 0");
        require(votingDuration > 0, "Voting duration must be > 0");

        uint64 submissionStart = nowTs;
        uint64 submissionEnd   = nowTs + submissionDuration;
        uint64 voteStart       = submissionEnd;
        uint64 voteEnd         = voteStart + votingDuration;

        contestId = nextContestId;
        nextContestId++;

        Contest storage c = contests[contestId];
        c.id = contestId;
        c.creator = msg.sender;
        c.name = _name;
        c.description = _description;
        c.submissionStart = submissionStart;
        c.submissionEnd = submissionEnd;
        c.voteStart = voteStart;
        c.voteEnd = voteEnd;

        c.active = true;
        c.closed = false;
        c.settled = false;

        c.memeCount = 0;
        c.winningMemeId = 0;
        c.winningScore = 0;

        // escrow funding
        c.rewardWei = msg.value;

        // permanent display amount
        c.initialRewardWei = msg.value;

        c.rewardPaid = false;
        c.refunded = false;

        emit ContestCreated(
            contestId,
            msg.sender,
            _name,
            _description,
            submissionStart,
            submissionEnd,
            voteStart,
            voteEnd
        );

        if (msg.value > 0) {
            emit ContestFunded(contestId, msg.value, c.rewardWei);
        }
    }

    /// @notice Optional top-up of reward escrow (only creator; before payout/refund)
    function fundContestReward(uint256 contestId)
        external
        payable
        contestExists(contestId)
        onlyCreator(contestId)
    {
        Contest storage c = contests[contestId];
        require(!c.rewardPaid, "Reward already paid");
        require(!c.refunded, "Contest already refunded");
        require(msg.value > 0, "No ETH sent");

        c.rewardWei += msg.value;
        c.initialRewardWei += msg.value;

        emit ContestFunded(contestId, msg.value, c.rewardWei);
    }

    // ---------------------------------------------------------------------
    // Image URI + Slug routing
    // ---------------------------------------------------------------------

    function setContestImageUri(
        uint256 contestId,
        string calldata imageUri
    )
        external
        contestExists(contestId)
        onlyCreator(contestId)
    {
        require(bytes(imageUri).length > 0, "Image URI required");
        contestImageUri[contestId] = imageUri;
        emit ContestImageUriSet(contestId, imageUri);
    }

    function getContestImageUri(uint256 contestId)
        external
        view
        contestExists(contestId)
        returns (string memory)
    {
        return contestImageUri[contestId];
    }

    function setContestSlug(
        uint256 contestId,
        bytes32 slugHash
    )
        external
        contestExists(contestId)
        onlyCreator(contestId)
    {
        require(slugHash != bytes32(0), "Invalid slugHash");
        require(slugToContestIdPlusOne[slugHash] == 0, "Slug already used");

        slugToContestIdPlusOne[slugHash] = contestId + 1;
        contestIdToSlugHash[contestId] = slugHash;

        emit ContestSlugSet(contestId, slugHash);
    }

    function getContestIdBySlugHash(bytes32 slugHash)
        external
        view
        returns (uint256 contestId)
    {
        uint256 v = slugToContestIdPlusOne[slugHash];
        require(v != 0, "Slug not found");
        return v - 1;
    }

    // ---------------------------------------------------------------------
    // Meme submission
    // ---------------------------------------------------------------------

    function submitMeme(
        uint256 contestId,
        string calldata mediaUri
    )
        external
        contestExists(contestId)
        returns (uint256 memeId)
    {
        Contest storage c = contests[contestId];
        require(c.active, "Contest not active");
        require(!c.closed, "Contest already closed");
        require(!c.settled, "Contest settled");
        require(!c.refunded, "Contest refunded");
        require(block.timestamp >= c.submissionStart, "Submission not started");
        require(block.timestamp <= c.submissionEnd, "Submission ended");
        require(bytes(mediaUri).length > 0, "Media URI required");

        memeId = ++c.memeCount;

        Meme storage m = memes[contestId][memeId];
        m.id = memeId;
        m.contestId = contestId;
        m.creator = msg.sender;
        m.mediaUri = mediaUri;
        m.submittedAt = uint64(block.timestamp);

        emit MemeSubmitted(contestId, memeId, msg.sender, mediaUri);
    }

    // ---------------------------------------------------------------------
    // Encrypted voting (FHE)
    // ---------------------------------------------------------------------

    function placeEncryptedVote(
        uint256 contestId,
        uint256 memeId,
        externalEuint64 encryptedVote,
        bytes calldata inputProof
    ) external contestExists(contestId) {
        Contest storage c = contests[contestId];
        require(c.active, "Contest not active");
        require(!c.closed, "Contest already closed");
        require(!c.settled, "Contest settled");
        require(!c.refunded, "Contest refunded");
        require(block.timestamp >= c.voteStart, "Voting not started");
        require(block.timestamp <= c.voteEnd, "Voting ended");

        Meme storage m = memes[contestId][memeId];
        require(m.id != 0, "Meme does not exist");

        // ✅ one vote per contest
        require(!hasVoted[contestId][msg.sender], "Already voted");
        hasVoted[contestId][msg.sender] = true;

        euint64 internalEncrypted = FHE.fromExternal(encryptedVote, inputProof);
        m.encryptedScore = FHE.add(m.encryptedScore, internalEncrypted);

        // Optional: UI counter (not used for winner selection)
        m.voteCount++;

        emit VotePlaced(contestId, memeId, msg.sender);
    }

    // ---------------------------------------------------------------------
    // Close + Reveal (FHE)
    // ---------------------------------------------------------------------

    function closeContest(uint256 contestId)
        external
        contestExists(contestId)
        onlyCreator(contestId)
    {
        Contest storage c = contests[contestId];
        require(c.active, "Contest not active");
        require(!c.closed, "Contest already closed");
        require(!c.refunded, "Contest refunded");
        require(block.timestamp >= c.voteEnd, "Voting still running");

        c.active = false;
        c.closed = true;

        for (uint256 i = 1; i <= c.memeCount; i++) {
            FHE.makePubliclyDecryptable(memes[contestId][i].encryptedScore);
        }

        emit ContestClosed(contestId);
    }

    function revealResults(
        uint256 contestId,
        bytes memory abiEncodedClearScores,
        bytes memory decryptionProof
    )
        external
        contestExists(contestId)
        onlyCreator(contestId)
    {
        Contest storage c = contests[contestId];
        require(c.closed, "Contest not closed yet");
        require(!c.refunded, "Contest refunded");
        require(!c.settled, "Contest already settled");

        uint256 count = c.memeCount;
        require(count > 0, "No memes submitted");

        // Build ciphertext list in the same order as scores[] must be provided.
        bytes32[] memory cts = new bytes32[](count);
        for (uint256 i = 0; i < count; i++) {
            cts[i] = FHE.toBytes32(memes[contestId][i + 1].encryptedScore);
        }

        // Verify signatures/proof for provided clear scores
        FHE.checkSignatures(cts, abiEncodedClearScores, decryptionProof);

        uint64[] memory scores = abi.decode(abiEncodedClearScores, (uint64[]));
        require(scores.length == count, "Length mismatch");

        // Choose best score, tie-breaker: earliest submittedAt, then lowest memeId.
        uint64 bestScore = 0;
        uint256 bestMemeId = 0;
        uint64 bestSubmittedAt = 0;

        for (uint256 i = 0; i < count; i++) {
            uint256 memeId = i + 1;
            uint64 sc = scores[i];
            uint64 subAt = memes[contestId][memeId].submittedAt;

            if (bestMemeId == 0) {
                bestScore = sc;
                bestMemeId = memeId;
                bestSubmittedAt = subAt;
                continue;
            }

            if (sc > bestScore) {
                bestScore = sc;
                bestMemeId = memeId;
                bestSubmittedAt = subAt;
                continue;
            }

            // Tie-breaker: earlier submission wins
            if (sc == bestScore && subAt < bestSubmittedAt) {
                bestMemeId = memeId;
                bestSubmittedAt = subAt;
                continue;
            }

            // Tie-breaker 2: same submittedAt -> lower memeId wins
            if (sc == bestScore && subAt == bestSubmittedAt && memeId < bestMemeId) {
                bestMemeId = memeId;
            }
        }

        c.settled = true;
        c.winningMemeId = bestMemeId;
        c.winningScore = bestScore;

        emit ResultsRevealed(contestId, bestMemeId, bestScore);
    }

    // ---------------------------------------------------------------------
    // Finalize + Pay (AFTER reveal)
    // ---------------------------------------------------------------------

    /// @notice Pays the escrow reward to the winner AFTER results have been revealed & stored.
    /// The UI can call this after it calls revealResults successfully.
    function finalizeAndPayAfterReveal(uint256 contestId)
        external
        contestExists(contestId)
        onlyCreator(contestId)
    {
        Contest storage c = contests[contestId];

        require(c.closed, "Contest not closed");
        require(c.settled, "Results not revealed");
        require(!c.rewardPaid, "Reward already paid");
        require(!c.refunded, "Contest refunded");
        require(c.winningMemeId != 0, "No winner");

        uint256 reward = c.rewardWei;

        // checks-effects-interactions
        c.rewardWei = 0;
        c.rewardPaid = true;
        c.active = false;

        address winner = memes[contestId][c.winningMemeId].creator;

        if (reward > 0) {
            (bool ok, ) = payable(winner).call{value: reward}("");
            require(ok, "Reward transfer failed");
        }

        emit ContestFinalizedAndPaid(contestId, c.winningMemeId, winner, reward);
    }

    // ---------------------------------------------------------------------
    // Refund (no memes submitted)
    // ---------------------------------------------------------------------

    function refundIfNoMemes(uint256 contestId)
        external
        contestExists(contestId)
        onlyCreator(contestId)
    {
        Contest storage c = contests[contestId];
        require(!c.rewardPaid, "Reward already paid");
        require(!c.refunded, "Already refunded");
        require(block.timestamp > c.submissionEnd, "Submission not ended");
        require(c.memeCount == 0, "Memes exist");

        // Close contest
        c.active = false;
        c.closed = true;
        c.refunded = true;

        uint256 refund = c.rewardWei;
        c.rewardWei = 0;
        c.rewardPaid = true;

        if (refund > 0) {
            (bool ok, ) = payable(c.creator).call{value: refund}("");
            require(ok, "Refund transfer failed");
        }

        emit ContestRefunded(contestId, c.creator, refund);
    }

    // ---------------------------------------------------------------------
    // Views
    // ---------------------------------------------------------------------

    function getContest(uint256 contestId)
        external
        view
        contestExists(contestId)
        returns (
            address creator,
            string memory name,
            string memory description,
            uint64 submissionStart,
            uint64 submissionEnd,
            uint64 voteStart,
            uint64 voteEnd,
            bool active,
            bool closed,
            bool settled,
            uint256 memeCount,
            uint256 winningMemeId,
            uint64 winningScore,
            uint256 rewardWei,
            uint256 initialRewardWei,
            bool rewardPaid,
            bool refunded
        )
    {
        Contest storage c = contests[contestId];
        return (
            c.creator,
            c.name,
            c.description,
            c.submissionStart,
            c.submissionEnd,
            c.voteStart,
            c.voteEnd,
            c.active,
            c.closed,
            c.settled,
            c.memeCount,
            c.winningMemeId,
            c.winningScore,
            c.rewardWei,
            c.initialRewardWei,
            c.rewardPaid,
            c.refunded
        );
    }

    function getMeme(uint256 contestId, uint256 memeId)
        external
        view
        contestExists(contestId)
        returns (
            address creator,
            string memory mediaUri,
            uint256 voteCount,
            uint64 submittedAt
        )
    {
        Meme storage m = memes[contestId][memeId];
        require(m.id != 0, "Meme does not exist");
        return (m.creator, m.mediaUri, m.voteCount, m.submittedAt);
    }

    function getEncryptedScore(uint256 contestId, uint256 memeId)
        external
        view
        contestExists(contestId)
        returns (euint64)
    {
        Meme storage m = memes[contestId][memeId];
        require(m.id != 0, "Meme does not exist");
        return m.encryptedScore;
    }

    // ---------------------------------------------------------------------
    // Receive ETH
    // ---------------------------------------------------------------------

    receive() external payable {}
}
