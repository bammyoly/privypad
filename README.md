# 🛡️ PrivyPad

**PrivyPad** is a **confidential contest arena** that allows users to host and participate in private, trustless competitions where votes are **encrypted**, results are **verifiable**, and rewards are distributed **on-chain**—without exposing individual voting choices.

Built on Ethereum Sepolia with **Zama FHE (Fully Homomorphic Encryption)**, PrivyPad ensures that votes remain confidential during the voting phase while still enabling transparent and provable outcomes.

---

## ✨ Key Features

* 🔐 **Confidential Voting**

  * Votes are encrypted using Zama’s FHE technology.
  * Individual voting choices are never revealed on-chain.

* 🏟️ **Contest-Based Arena**

  * Hosts create contests with:

    * Submission period
    * Voting period
    * ETH reward pool
  * Participants submit entries (e.g. memes, media, content).

* 🗳️ **One-Person-One-Vote**

  * Each wallet can vote once per contest.
  * Voting is enforced at the smart contract level.

* 🧮 **Encrypted Tally & Controlled Reveal**

  * Vote counts remain encrypted during voting.
  * After voting ends, the host decrypts the final tally.
  * The winning entry is determined transparently.

* 💰 **Automatic Reward Distribution**

  * ETH rewards are escrowed in the contract.
  * Winner is paid automatically after finalization.
  * Refunds are possible if no entries are submitted.

* 🌐 **Frontend-Only dApp**

  * No centralized backend.
  * Wallet-based interactions using Wagmi, Viem, and RainbowKit.
  * Designed for decentralized hosting (Vercel).

---

## 🧱 Architecture Overview

```
├── contracts/        # Solidity smart contracts (Hardhat)
│   └── FHEMemeContest.sol
│
├── frontend/         # React + Vite frontend
│   ├── src/
│   ├── public/
│   ├── vite.config.js
│   └── vercel.json
│
├── README.md
└── .gitignore
```

---

## 🔗 Smart Contracts

* **Network:** Ethereum Sepolia
* **Core Contract:** `FHEMemeContest`
* **Responsibilities:**

  * Contest lifecycle management
  * Meme/content submission
  * Encrypted vote handling
  * Finalization, payout, and refunds

Contracts are written to support:

* Plain voting (testing / fallback)
* Encrypted voting (Zama FHE)
* Creator-controlled finalization

---

## 🖥️ Frontend Stack

* **React + Vite**
* **Wagmi / Viem / RainbowKit** – wallet & blockchain interactions
* **Tailwind CSS** – UI styling
* **Zama FHE Relayer SDK** – encrypted inputs
* **IPFS** – decentralized media storage

The frontend is fully client-side and deployable on **Vercel**.

---

## 🚀 Getting Started (Frontend)

### 1. Install dependencies

```bash
cd frontend
npm install
```

### 2. Environment variables

Create a `.env` file in `frontend/`:

```env
VITE_SEPOLIA_RPC=your_sepolia_rpc_url
```

### 3. Run locally

```bash
npm run dev
```

### 4. Build for production

```bash
npm run build
```

---

## ☁️ Deployment

* The frontend is deployed via **Vercel**.
* The `frontend/` folder is used as the project root in Vercel.
* Client-side routing is handled via `vercel.json` rewrites.

---

## 🔐 Privacy Model

PrivyPad uses **Fully Homomorphic Encryption (FHE)** to ensure:

* Votes are encrypted **before** submission.
* Encrypted tallies are stored on-chain.
* Only authorized decryption occurs after voting ends.
* Results are verifiable without exposing individual votes.

This enables **privacy-preserving governance and competitions** without sacrificing transparency.

---

## 🧭 Roadmap

* Full migration to `fhevmjs` for encryption
* Multiple contest categories
* DAO / community-governed arenas
* Reputation & anti-sybil extensions
* Cross-chain deployment

---

## ⚠️ Disclaimer

This project is currently deployed on **testnet** and is intended for experimentation, demos, and hackathon use.
Do not use in production environments with real funds without a full security audit.

