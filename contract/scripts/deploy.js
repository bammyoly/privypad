// contracts/scripts/deploy.js
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("🚀 Deploying FHEMemeContest to Sepolia...");

  const [deployer] = await hre.ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const FHEMemeContest = await hre.ethers.getContractFactory("FHEMemeContest");
  const contract = await FHEMemeContest.deploy();
  await contract.waitForDeployment();

  const contractAddress = await contract.getAddress();
  console.log("✅ Contract deployed at:", contractAddress);

  const artifact = await hre.artifacts.readArtifact("FHEMemeContest");

  const frontendContractsDir = path.join(
    __dirname,
    "..",
    "..",
    "frontend",
    "src",
    "contracts"
  );

  if (!fs.existsSync(frontendContractsDir)) {
    fs.mkdirSync(frontendContractsDir, { recursive: true });
  }

  // 1️⃣ Write ABI separately
  const abiFile = path.join(frontendContractsDir, "FHEMemeContestABI.json");
  fs.writeFileSync(abiFile, JSON.stringify(artifact.abi, null, 2));
  console.log("📝 ABI written to:", abiFile);

  // 2️⃣ Write address separately
  const addressFile = path.join(
    frontendContractsDir,
    "FHEMemeContestAddress.json"
  );
  fs.writeFileSync(
    addressFile,
    JSON.stringify({ address: contractAddress }, null, 2)
  );
  console.log("📝 Address written to:", addressFile);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Error:", error);
    process.exit(1);
  });
