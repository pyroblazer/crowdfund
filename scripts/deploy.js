const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Deployment script for CrowdFund smart contract
 * 
 * This script deploys the CrowdFund contract to the specified network,
 * logs deployment information, and saves deployment details to deployment.json
 * 
 * Usage:
 *   npx hardhat run scripts/deploy.js --network <network-name>
 * 
 * Example:
 *   npx hardhat run scripts/deploy.js --network sepolia
 *   npx hardhat run scripts/deploy.js --network localhost
 */

async function main() {
  console.log("\n🚀 Starting CrowdFund contract deployment...\n");

  try {
    // Get the network information
    const network = await hre.ethers.provider.getNetwork();
    const networkName = hre.network.name;
    const chainId = Number(network.chainId);

    console.log("📡 Network Information:");
    console.log(`   Network: ${networkName}`);
    console.log(`   Chain ID: ${chainId}\n`);

    // Get deployer account
    const [deployer] = await hre.ethers.getSigners();
    const deployerAddress = await deployer.getAddress();
    const balance = await hre.ethers.provider.getBalance(deployerAddress);

    console.log("👤 Deployer Account:");
    console.log(`   Address: ${deployerAddress}`);
    console.log(`   Balance: ${hre.ethers.formatEther(balance)} ETH\n`);

    // Deploy CrowdFund contract
    console.log("📦 Deploying CrowdFund contract...");
    const CrowdFund = await hre.ethers.getContractFactory("CrowdFund");
    const crowdFund = await CrowdFund.deploy();

    // Wait for deployment to complete (ethers.js v6 syntax)
    await crowdFund.waitForDeployment();
    const contractAddress = await crowdFund.getAddress();

    console.log(`✅ CrowdFund contract deployed successfully!`);
    console.log(`   Contract Address: ${contractAddress}\n`);

    // Verify deployment by reading contract state
    const campaignCount = await crowdFund.campaignCount();
    console.log("🔍 Contract Verification:");
    console.log(`   Campaign Count: ${campaignCount.toString()}\n`);

    // Prepare deployment information
    const deploymentInfo = {
      network: networkName,
      chainId: chainId,
      contractAddress: contractAddress,
      deployer: deployerAddress,
      deployedAt: new Date().toISOString(),
      transactionHash: crowdFund.deploymentTransaction()?.hash || "N/A",
    };

    // Save deployment information to deployment.json
    const deploymentFilePath = path.join(__dirname, "..", "deployment.json");
    let existingDeployments = {};

    // Read existing deployments if file exists
    if (fs.existsSync(deploymentFilePath)) {
      try {
        const data = fs.readFileSync(deploymentFilePath, "utf8");
        existingDeployments = JSON.parse(data);
      } catch (error) {
        console.warn("⚠️  Warning: Could not read existing deployment.json, creating new file");
      }
    }

    // Update deployments with new deployment info
    existingDeployments[networkName] = deploymentInfo;

    // Write updated deployments to file
    fs.writeFileSync(
      deploymentFilePath,
      JSON.stringify(existingDeployments, null, 2),
      "utf8"
    );

    console.log("💾 Deployment information saved to deployment.json\n");

    // Display deployment summary
    console.log("📋 Deployment Summary:");
    console.log("=".repeat(60));
    console.log(`Network:        ${networkName}`);
    console.log(`Chain ID:       ${chainId}`);
    console.log(`Contract:       ${contractAddress}`);
    console.log(`Deployer:       ${deployerAddress}`);
    console.log(`Deployed At:    ${deploymentInfo.deployedAt}`);
    console.log("=".repeat(60));
    console.log("\n✨ Deployment completed successfully!\n");

    // Return deployment info for potential programmatic use
    return deploymentInfo;
  } catch (error) {
    console.error("\n❌ Deployment failed!");
    console.error(`Error: ${error.message}\n`);

    // Provide helpful error messages based on common issues
    if (error.message.includes("insufficient funds")) {
      console.error("💡 Hint: The deployer account doesn't have enough ETH to pay for gas.");
      console.error("   Please fund your account and try again.\n");
    } else if (error.message.includes("network")) {
      console.error("💡 Hint: Network connection issue. Check your RPC URL and network configuration.\n");
    } else if (error.message.includes("private key")) {
      console.error("💡 Hint: Private key issue. Check your PRIVATE_KEY in .env file.\n");
    }

    // Re-throw the error for proper exit code
    throw error;
  }
}

// Execute deployment
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

// Export main function for testing purposes
module.exports = main;
