const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Interaction script for CrowdFund smart contract
 * 
 * This script demonstrates how to interact with the CrowdFund contract:
 * - Creating a campaign
 * - Funding a campaign
 * - Checking campaign status
 * - Claiming funds (when goal is met)
 * - Requesting a refund (when goal is not met)
 * 
 * Usage:
 *   npx hardhat run scripts/interact.js --network <network-name>
 * 
 * Example:
 *   npx hardhat run scripts/interact.js --network localhost
 *   npx hardhat run scripts/interact.js --network sepolia
 */

// Constants for demonstration
const CAMPAIGN_TITLE = "Build a Decentralized App";
const FUNDING_GOAL_ETH = "1.0"; // 1 ETH
const CAMPAIGN_DURATION_DAYS = 7; // 7 days
const CONTRIBUTION_ETH = "0.5"; // 0.5 ETH contribution

/**
 * Get the deployed contract address from deployment.json
 * @returns {string} The contract address
 * @throws {Error} If deployment.json doesn't exist or contract not found
 */
function getContractAddress() {
  const deploymentFilePath = path.join(__dirname, "..", "deployment.json");

  if (!fs.existsSync(deploymentFilePath)) {
    throw new Error(
      "deployment.json not found. Please deploy the contract first using: npx hardhat run scripts/deploy.js --network <network-name>"
    );
  }

  const deployments = JSON.parse(fs.readFileSync(deploymentFilePath, "utf8"));
  const networkName = hre.network.name;

  if (!deployments[networkName]) {
    throw new Error(
      `No deployment found for network '${networkName}'. Please deploy the contract first.`
    );
  }

  return deployments[networkName].contractAddress;
}

/**
 * Display campaign information in a formatted way
 * @param {Object} campaign - The campaign object from the contract
 */
function displayCampaign(campaign) {
  console.log("\n📋 Campaign Details:");
  console.log("=".repeat(60));
  console.log(`ID:              ${campaign.id.toString()}`);
  console.log(`Title:           ${campaign.title}`);
  console.log(`Creator:         ${campaign.creator}`);
  console.log(`Funding Goal:    ${hre.ethers.formatEther(campaign.fundingGoal)} ETH`);
  console.log(`Amount Raised:   ${hre.ethers.formatEther(campaign.amountRaised)} ETH`);
  console.log(`Progress:        ${((campaign.amountRaised * 100n) / campaign.fundingGoal).toString()}%`);
  console.log(`Start Time:      ${new Date(Number(campaign.startTime) * 1000).toLocaleString()}`);
  console.log(`End Time:        ${new Date(Number(campaign.endTime) * 1000).toLocaleString()}`);
  console.log(`Active:          ${campaign.active ? "Yes" : "No"}`);
  console.log(`Claimed:         ${campaign.claimed ? "Yes" : "No"}`);
  console.log("=".repeat(60));
}

/**
 * Create a new crowdfunding campaign
 * @param {Object} crowdFund - The CrowdFund contract instance
 * @param {string} title - The campaign title
 * @param {string} fundingGoalEth - The funding goal in ETH
 * @param {number} durationDays - The campaign duration in days
 * @returns {Promise<bigint>} The campaign ID
 */
async function createCampaign(crowdFund, title, fundingGoalEth, durationDays) {
  console.log("\n🎯 Creating a new campaign...");
  console.log(`   Title: ${title}`);
  console.log(`   Funding Goal: ${fundingGoalEth} ETH`);
  console.log(`   Duration: ${durationDays} days`);

  // Convert ETH to wei
  const fundingGoal = hre.ethers.parseEther(fundingGoalEth);
  const duration = BigInt(durationDays * 24 * 60 * 60); // Convert days to seconds

  // Create the campaign
  const tx = await crowdFund.createCampaign(title, fundingGoal, duration);
  const receipt = await tx.wait();

  // Get the campaign ID from the event
  const event = receipt.logs.find(
    (log) => log.fragment && log.fragment.name === "CampaignCreated"
  );

  if (!event) {
    throw new Error("CampaignCreated event not found in transaction receipt");
  }

  const campaignId = event.args[0];

  console.log(`✅ Campaign created successfully!`);
  console.log(`   Campaign ID: ${campaignId.toString()}`);
  console.log(`   Transaction Hash: ${tx.hash}\n`);

  return campaignId;
}

/**
 * Fund an existing campaign
 * @param {Object} crowdFund - The CrowdFund contract instance
 * @param {bigint} campaignId - The campaign ID to fund
 * @param {string} amountEth - The amount to contribute in ETH
 * @returns {Promise<Object>} The transaction receipt
 */
async function fundCampaign(crowdFund, campaignId, amountEth) {
  console.log("\n💰 Funding campaign...");
  console.log(`   Campaign ID: ${campaignId.toString()}`);
  console.log(`   Amount: ${amountEth} ETH`);

  // Convert ETH to wei
  const amount = hre.ethers.parseEther(amountEth);

  // Fund the campaign
  const tx = await crowdFund.fundCampaign(campaignId, { value: amount });
  const receipt = await tx.wait();

  console.log(`✅ Campaign funded successfully!`);
  console.log(`   Transaction Hash: ${tx.hash}\n`);

  return receipt;
}

/**
 * Check the status of a campaign
 * @param {Object} crowdFund - The CrowdFund contract instance
 * @param {bigint} campaignId - The campaign ID to check
 */
async function checkCampaignStatus(crowdFund, campaignId) {
  console.log("\n🔍 Checking campaign status...");

  // Get campaign details
  const campaign = await crowdFund.getCampaign(campaignId);
  displayCampaign(campaign);

  // Check if goal is met
  const goalMet = await crowdFund.isGoalMet(campaignId);
  console.log(`\n📊 Funding Goal Met: ${goalMet ? "Yes" : "No"}`);

  // Check if campaign has ended
  const hasEnded = await crowdFund.hasEnded(campaignId);
  console.log(`⏰ Campaign Ended: ${hasEnded ? "Yes" : "No"}`);

  // Get all campaigns
  const allCampaigns = await crowdFund.getAllCampaigns();
  console.log(`\n📁 Total Campaigns: ${allCampaigns.length.toString()}`);
}

/**
 * Claim funds for a successful campaign
 * @param {Object} crowdFund - The CrowdFund contract instance
 * @param {bigint} campaignId - The campaign ID to claim funds for
 * @returns {Promise<Object>} The transaction receipt
 */
async function claimFunds(crowdFund, campaignId) {
  console.log("\n💵 Claiming funds for campaign...");
  console.log(`   Campaign ID: ${campaignId.toString()}`);

  // Claim the funds
  const tx = await crowdFund.claimFunds(campaignId);
  const receipt = await tx.wait();

  console.log(`✅ Funds claimed successfully!`);
  console.log(`   Transaction Hash: ${tx.hash}\n`);

  return receipt;
}

/**
 * Request a refund for a failed campaign
 * @param {Object} crowdFund - The CrowdFund contract instance
 * @param {bigint} campaignId - The campaign ID to request refund for
 * @returns {Promise<Object>} The transaction receipt
 */
async function requestRefund(crowdFund, campaignId) {
  console.log("\n🔄 Requesting refund for campaign...");
  console.log(`   Campaign ID: ${campaignId.toString()}`);

  // Request refund
  const tx = await crowdFund.refund(campaignId);
  const receipt = await tx.wait();

  console.log(`✅ Refund processed successfully!`);
  console.log(`   Transaction Hash: ${tx.hash}\n`);

  return receipt;
}

/**
 * Get a backer's contribution for a specific campaign
 * @param {Object} crowdFund - The CrowdFund contract instance
 * @param {bigint} campaignId - The campaign ID
 * @param {string} backerAddress - The backer's address
 */
async function getContribution(crowdFund, campaignId, backerAddress) {
  console.log("\n👤 Checking contribution...");
  console.log(`   Campaign ID: ${campaignId.toString()}`);
  console.log(`   Backer: ${backerAddress}`);

  const contribution = await crowdFund.getContribution(campaignId, backerAddress);
  console.log(`   Contribution: ${hre.ethers.formatEther(contribution)} ETH\n`);
}

/**
 * Main function to demonstrate contract interactions
 */
async function main() {
  console.log("\n🎮 CrowdFund Contract Interaction Demo");
  console.log("=".repeat(60));

  try {
    // Get network information
    const network = await hre.ethers.provider.getNetwork();
    const networkName = hre.network.name;
    console.log(`📡 Network: ${networkName}`);
    console.log(`🔗 Chain ID: ${network.chainId.toString()}\n`);

    // Get the contract address
    const contractAddress = getContractAddress();
    console.log(`📍 Contract Address: ${contractAddress}\n`);

    // Get signers
    const [creator, backer1, backer2] = await hre.ethers.getSigners();
    console.log("👥 Accounts:");
    console.log(`   Creator:  ${creator.address}`);
    console.log(`   Backer 1: ${backer1.address}`);
    console.log(`   Backer 2: ${backer2.address}\n`);

    // Connect to the deployed contract
    const CrowdFund = await hre.ethers.getContractFactory("CrowdFund");
    const crowdFund = CrowdFund.attach(contractAddress);

    // ========================================
    // STEP 1: Create a campaign
    // ========================================
    console.log("\n" + "=".repeat(60));
    console.log("STEP 1: Creating a Campaign");
    console.log("=".repeat(60));

    const campaignId = await createCampaign(
      crowdFund,
      CAMPAIGN_TITLE,
      FUNDING_GOAL_ETH,
      CAMPAIGN_DURATION_DAYS
    );

    // ========================================
    // STEP 2: Check campaign status
    // ========================================
    console.log("\n" + "=".repeat(60));
    console.log("STEP 2: Checking Campaign Status");
    console.log("=".repeat(60));

    await checkCampaignStatus(crowdFund, campaignId);

    // ========================================
    // STEP 3: Fund the campaign
    // ========================================
    console.log("\n" + "=".repeat(60));
    console.log("STEP 3: Funding the Campaign");
    console.log("=".repeat(60));

    // Backer 1 contributes
    console.log("\n--- Backer 1 contributing ---");
    await fundCampaign(crowdFund, campaignId, CONTRIBUTION_ETH);

    // Backer 2 contributes
    console.log("--- Backer 2 contributing ---");
    await fundCampaign(crowdFund, campaignId, CONTRIBUTION_ETH);

    // ========================================
    // STEP 4: Check updated campaign status
    // ========================================
    console.log("\n" + "=".repeat(60));
    console.log("STEP 4: Checking Updated Campaign Status");
    console.log("=".repeat(60));

    await checkCampaignStatus(crowdFund, campaignId);

    // ========================================
    // STEP 5: Check contributions
    // ========================================
    console.log("\n" + "=".repeat(60));
    console.log("STEP 5: Checking Contributions");
    console.log("=".repeat(60));

    await getContribution(crowdFund, campaignId, backer1.address);
    await getContribution(crowdFund, campaignId, backer2.address);

    // ========================================
    // STEP 6: Demonstrate claiming funds (when goal is met)
    // ========================================
    console.log("\n" + "=".repeat(60));
    console.log("STEP 6: Claiming Funds (Goal Met)");
    console.log("=".repeat(60));

    console.log("\n⏳ Note: In a real scenario, you would need to wait for the campaign to end.");
    console.log("   For demonstration purposes, we'll show the claimFunds function call.");
    console.log("   Uncomment the following lines to actually claim funds:\n");

    console.log("   // Fast forward time (only works in local Hardhat network)");
    console.log("   // await hre.ethers.provider.send('evm_increaseTime', [8 * 24 * 60 * 60]);");
    console.log("   // await hre.ethers.provider.send('evm_mine');");
    console.log("");
    console.log("   // Claim funds as creator");
    console.log("   // await claimFunds(crowdFund, campaignId);");

    // ========================================
    // STEP 7: Demonstrate refund (when goal is not met)
    // ========================================
    console.log("\n" + "=".repeat(60));
    console.log("STEP 7: Requesting Refund (Goal Not Met)");
    console.log("=".repeat(60));

    console.log("\n⏳ Note: To demonstrate refunds, create a campaign with a higher goal");
    console.log("   that won't be met, then call requestRefund after the campaign ends.");
    console.log("   Example:\n");

    console.log("   // Create a campaign with a high goal");
    console.log("   // const highGoalCampaignId = await createCampaign(crowdFund, 'High Goal Campaign', '10.0', 7);");
    console.log("");
    console.log("   // Fund partially");
    console.log("   // await fundCampaign(crowdFund, highGoalCampaignId, '0.5');");
    console.log("");
    console.log("   // Fast forward time");
    console.log("   // await hre.ethers.provider.send('evm_increaseTime', [8 * 24 * 60 * 60]);");
    console.log("   // await hre.ethers.provider.send('evm_mine');");
    console.log("");
    console.log("   // Request refund");
    console.log("   // await requestRefund(crowdFund, highGoalCampaignId);");

    // ========================================
    // Final status check
    // ========================================
    console.log("\n" + "=".repeat(60));
    console.log("FINAL STATUS");
    console.log("=".repeat(60));

    await checkCampaignStatus(crowdFund, campaignId);

    console.log("\n✨ Interaction demo completed successfully!\n");
    console.log("💡 Tips:");
    console.log("   - Use 'npx hardhat node' to start a local test network");
    console.log("   - Deploy with: npx hardhat run scripts/deploy.js --network localhost");
    console.log("   - Interact with: npx hardhat run scripts/interact.js --network localhost");
    console.log("   - Uncomment the time manipulation lines for full demo\n");

  } catch (error) {
    console.error("\n❌ Interaction failed!");
    console.error(`Error: ${error.message}\n`);

    // Provide helpful error messages
    if (error.message.includes("Campaign does not exist")) {
      console.error("💡 Hint: The campaign ID doesn't exist. Make sure you're using a valid campaign ID.");
    } else if (error.message.includes("Campaign has ended")) {
      console.error("💡 Hint: The campaign has already ended. You can no longer fund it.");
    } else if (error.message.includes("Funding goal not met")) {
      console.error("💡 Hint: The funding goal hasn't been met yet. You cannot claim funds.");
    } else if (error.message.includes("Funding goal was met")) {
      console.error("💡 Hint: The funding goal was met. You cannot request a refund.");
    }

    throw error;
  }
}

// Execute interaction demo
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

// Export functions for testing purposes
module.exports = {
  getContractAddress,
  createCampaign,
  fundCampaign,
  checkCampaignStatus,
  claimFunds,
  requestRefund,
  getContribution,
  displayCampaign,
};
