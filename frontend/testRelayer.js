// testRelayerSdkPublicKey.js
import { createInstance } from "@zama-fhe/relayer-sdk/node";

// Replace with your wallet address and deployed contract address
const userAddress = "0x39bE65E7FA2bbE6bf39372CA2f06Adf6ab3a4f61";
const contractAddress = "0x02A1CcBB1282AC7Dff110c997e1e0e110456b777";

const main = async () => {
  try {
    const instance = await createInstance({
      aclContractAddress: "0xf0Ffdc93b7E186bC2f8CB3dAA75D86d1930A433D",
      kmsContractAddress: "0xbE0E383937d564D7FF0BC3b46c51f0bF8d5C311A",
      inputVerifierContractAddress: "0xBBC1fFCdc7C316aAAd72E807D9b0272BE8F84DA0",
      verifyingContractAddressDecryption: "0x5D8BD78e2ea6bbE41f26dFe9fdaEAa349e077478",
      verifyingContractAddressInputVerification: "0x483b9dE06E4E4C7D35CCf5837A1668487406D955",
      chainId: 11155111,
      gatewayChainId: 10901,
      network: "https://eth-sepolia.g.alchemy.com/v2/RL0K93iLy4_YN01pONT5H",
      relayerUrl: "https://relayer.testnet.zama.org",
    });

    const publicKey = await instance.getPublicKey({ contractAddress, userAddress });

    console.log("✅ Public key loaded from relayer:");
    console.log(publicKey);
  } catch (err) {
    console.error("❌ Failed to load public key via SDK:");
    console.error(err);
  }
};

main();


