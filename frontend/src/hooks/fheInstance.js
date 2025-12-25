import { createInstance } from "@zama-fhe/relayer-sdk/web";

let instancePromise = null;

export function getRelayerInstance() {
  if (!instancePromise) {
    instancePromise = createInstance({
      aclContractAddress: "0xf0Ffdc93b7E186bC2f8CB3dAA75D86d1930A433D",
      kmsContractAddress: "0xbE0E383937d564D7FF0BC3b46c51f0bF8d5C311A",
      inputVerifierContractAddress: "0xBBC1fFCdc7C316aAAd72E807D9b0272BE8F84DA0",
      verifyingContractAddressDecryption: "0x5D8BD78e2ea6bbE41f26dFe9fdaEAa349e077478",
      verifyingContractAddressInputVerification: "0x483b9dE06E4E4C7D35CCf5837A1668487406D955",
      chainId: 11155111,   
      gatewayChainId: 10901, 
      network: import.meta.env.VITE_SEPOLIA_RPC || "https://rpc.sepolia.org",
      relayerUrl: "https://relayer.testnet.zama.org",
    });
  }

  return instancePromise;
}
