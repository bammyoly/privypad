require("@nomicfoundation/hardhat-toolbox");
// require("@fhevm/hardhat-plugin");
require("dotenv").config();

const SEPOLIA_RPC_URL = process.env.SEPOLIA_RPC_URL || "";
const PRIVATE_KEY = process.env.PRIVATE_KEY || "";

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  // Corrected Solidity version to match your contract pragma
  solidity: {
    version: "0.8.24", // Changed from "0.8.28" to match your contract: pragma solidity ^0.8.24;
    // ⭐ Add the settings block here to fix the "Stack too deep" error
    settings: {
      optimizer: {
        enabled: true, // Enables the optimizer
        runs: 200,      // Default value, adjust if needed
      },
      viaIR: true, // ⭐ This is the key setting to fix the stack depth issue
    },
  },
  networks: {
    sepolia: {
      url: SEPOLIA_RPC_URL,
      chainId: 11155111,
      accounts: PRIVATE_KEY !== "" ? [PRIVATE_KEY] : [],
    },
  },
};