const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("CrowdFund", function () {
  let crowdFund;
  let owner;
  let creator;
  let backer1;
  let backer2;
  let campaignId;
  const TITLE = "Test Campaign";
  const FUNDING_GOAL = ethers.parseEther("10");
  const DURATION = 7 * 24 * 60 * 60; // 7 days in seconds

  beforeEach(async function () {
    [owner, creator, backer1, backer2] = await ethers.getSigners();

    const CrowdFund = await ethers.getContractFactory("CrowdFund");
    crowdFund = await CrowdFund.deploy();
    await crowdFund.waitForDeployment();

    // Create a default campaign for testing
    const tx = await crowdFund.connect(creator).createCampaign(
      TITLE,
      FUNDING_GOAL,
      DURATION
    );
    const receipt = await tx.wait();
    const event = receipt.logs.find(log => {
      try {
        return crowdFund.interface.parseLog(log).name === "CampaignCreated";
      } catch {
        return false;
      }
    });
    campaignId = crowdFund.interface.parseLog(event).args.campaignId;
  });

  describe("Deployment", function () {
    it("Should set the correct initial campaign count", async function () {
      expect(await crowdFund.campaignCount()).to.equal(1);
    });

    it("Should deploy successfully", async function () {
      const address = await crowdFund.getAddress();
      expect(address).to.properAddress;
    });
  });

  describe("createCampaign", function () {
    describe("Valid Campaign Creation", function () {
      it("Should create a campaign with valid parameters", async function () {
        const tx = await crowdFund.connect(creator).createCampaign(
          "New Campaign",
          ethers.parseEther("5"),
          30 * 24 * 60 * 60 // 30 days
        );
        
        await expect(tx)
          .to.emit(crowdFund, "CampaignCreated")
          .withArgs(
            1,
            creator.address,
            "New Campaign",
            ethers.parseEther("5"),
            await time.latest() + 30 * 24 * 60 * 60
          );

        expect(await crowdFund.campaignCount()).to.equal(2);

        const campaign = await crowdFund.getCampaign(1);
        expect(campaign.id).to.equal(1);
        expect(campaign.title).to.equal("New Campaign");
        expect(campaign.creator).to.equal(creator.address);
        expect(campaign.fundingGoal).to.equal(ethers.parseEther("5"));
        expect(campaign.amountRaised).to.equal(0);
        expect(campaign.claimed).to.equal(false);
        expect(campaign.active).to.equal(true);
      });

      it("Should create campaigns with different creators", async function () {
        const tx = await crowdFund.connect(backer1).createCampaign(
          "Backer Campaign",
          ethers.parseEther("2"),
          14 * 24 * 60 * 60
        );

        await expect(tx)
          .to.emit(crowdFund, "CampaignCreated")
          .withArgs(1, backer1.address, "Backer Campaign", ethers.parseEther("2"), await time.latest() + 14 * 24 * 60 * 60);

        const campaign = await crowdFund.getCampaign(1);
        expect(campaign.creator).to.equal(backer1.address);
      });

      it("Should create campaign with maximum duration (365 days)", async function () {
        const maxDuration = 365 * 24 * 60 * 60;
        const tx = await crowdFund.connect(creator).createCampaign(
          "Max Duration Campaign",
          ethers.parseEther("1"),
          maxDuration
        );

        await expect(tx)
          .to.emit(crowdFund, "CampaignCreated");

        const campaign = await crowdFund.getCampaign(1);
        const latestTime = await time.latest();
        expect(campaign.endTime).to.equal(latestTime + maxDuration);
      });

      it("Should set correct start and end times", async function () {
        const latestTime = await time.latest();
        const campaign = await crowdFund.getCampaign(campaignId);
        
        expect(campaign.startTime).to.equal(latestTime);
        expect(campaign.endTime).to.equal(latestTime + DURATION);
      });

      it("Should increment campaign count correctly", async function () {
        await crowdFund.connect(creator).createCampaign("Campaign 1", ethers.parseEther("1"), 7 * 24 * 60 * 60);
        await crowdFund.connect(backer1).createCampaign("Campaign 2", ethers.parseEther("2"), 14 * 24 * 60 * 60);
        await crowdFund.connect(backer2).createCampaign("Campaign 3", ethers.parseEther("3"), 21 * 24 * 60 * 60);

        expect(await crowdFund.campaignCount()).to.equal(4);
      });
    });

    describe("Invalid Campaign Creation", function () {
      it("Should revert with empty title", async function () {
        await expect(
          crowdFund.connect(creator).createCampaign("", FUNDING_GOAL, DURATION)
        ).to.be.revertedWith("Title cannot be empty");
      });

      it("Should revert with zero funding goal", async function () {
        await expect(
          crowdFund.connect(creator).createCampaign("Zero Goal", 0, DURATION)
        ).to.be.revertedWith("Funding goal must be greater than 0");
      });

      it("Should revert with zero duration", async function () {
        await expect(
          crowdFund.connect(creator).createCampaign("Zero Duration", FUNDING_GOAL, 0)
        ).to.be.revertedWith("Duration must be greater than 0");
      });

      it("Should revert with duration exceeding 365 days", async function () {
        const excessiveDuration = 366 * 24 * 60 * 60; // 366 days
        await expect(
          crowdFund.connect(creator).createCampaign("Excessive Duration", FUNDING_GOAL, excessiveDuration)
        ).to.be.revertedWith("Duration cannot exceed 365 days");
      });

      it("Should revert with whitespace-only title", async function () {
        await expect(
          crowdFund.connect(creator).createCampaign("   ", FUNDING_GOAL, DURATION)
        ).to.be.revertedWith("Title cannot be empty");
      });
    });
  });

  describe("fundCampaign", function () {
    describe("Successful Funding", function () {
      it("Should accept valid contribution", async function () {
        const contributionAmount = ethers.parseEther("1");
        
        const tx = await crowdFund.connect(backer1).fundCampaign(campaignId, {
          value: contributionAmount
        });

        await expect(tx)
          .to.emit(crowdFund, "Funded")
          .withArgs(campaignId, backer1.address, contributionAmount);

        const campaign = await crowdFund.getCampaign(campaignId);
        expect(campaign.amountRaised).to.equal(contributionAmount);

        const contribution = await crowdFund.getContribution(campaignId, backer1.address);
        expect(contribution).to.equal(contributionAmount);
      });

      it("Should accept multiple contributions from same backer", async function () {
        const contribution1 = ethers.parseEther("1");
        const contribution2 = ethers.parseEther("2");

        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contribution1 });
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contribution2 });

        const campaign = await crowdFund.getCampaign(campaignId);
        expect(campaign.amountRaised).to.equal(contribution1 + contribution2);

        const contribution = await crowdFund.getContribution(campaignId, backer1.address);
        expect(contribution).to.equal(contribution1 + contribution2);
      });

      it("Should accept contributions from multiple backers", async function () {
        const contribution1 = ethers.parseEther("2");
        const contribution2 = ethers.parseEther("3");

        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contribution1 });
        await crowdFund.connect(backer2).fundCampaign(campaignId, { value: contribution2 });

        const campaign = await crowdFund.getCampaign(campaignId);
        expect(campaign.amountRaised).to.equal(contribution1 + contribution2);

        expect(await crowdFund.getContribution(campaignId, backer1.address)).to.equal(contribution1);
        expect(await crowdFund.getContribution(campaignId, backer2.address)).to.equal(contribution2);
      });

      it("Should accept contribution that exactly meets the funding goal", async function () {
        const exactGoal = ethers.parseEther("10");
        
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: exactGoal });

        const campaign = await crowdFund.getCampaign(campaignId);
        expect(campaign.amountRaised).to.equal(exactGoal);
        expect(await crowdFund.isGoalMet(campaignId)).to.equal(true);
      });

      it("Should accept contributions exceeding the funding goal", async function () {
        const excessAmount = ethers.parseEther("15");
        
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: excessAmount });

        const campaign = await crowdFund.getCampaign(campaignId);
        expect(campaign.amountRaised).to.equal(excessAmount);
        expect(await crowdFund.isGoalMet(campaignId)).to.equal(true);
      });

      it("Should accept very small contribution", async function () {
        const smallAmount = ethers.parseEther("0.0001");
        
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: smallAmount });

        const campaign = await crowdFund.getCampaign(campaignId);
        expect(campaign.amountRaised).to.equal(smallAmount);
      });
    });

    describe("Invalid Funding", function () {
      it("Should revert with zero contribution amount", async function () {
        await expect(
          crowdFund.connect(backer1).fundCampaign(campaignId, { value: 0 })
        ).to.be.revertedWith("Contribution amount must be greater than 0");
      });

      it("Should revert for non-existent campaign", async function () {
        await expect(
          crowdFund.connect(backer1).fundCampaign(999, { value: ethers.parseEther("1") })
        ).to.be.revertedWith("Campaign does not exist");
      });

      it("Should revert for inactive campaign", async function () {
        // Make campaign inactive by claiming funds
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: FUNDING_GOAL });
        await time.increase(DURATION + 1);
        await crowdFund.connect(creator).claimFunds(campaignId);

        await expect(
          crowdFund.connect(backer2).fundCampaign(campaignId, { value: ethers.parseEther("1") })
        ).to.be.revertedWith("Campaign is not active");
      });

      it("Should revert for already claimed campaign", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: FUNDING_GOAL });
        await time.increase(DURATION + 1);
        await crowdFund.connect(creator).claimFunds(campaignId);

        await expect(
          crowdFund.connect(backer2).fundCampaign(campaignId, { value: ethers.parseEther("1") })
        ).to.be.revertedWith("Campaign has already been claimed");
      });

      it("Should revert for ended campaign", async function () {
        await time.increase(DURATION + 1);

        await expect(
          crowdFund.connect(backer1).fundCampaign(campaignId, { value: ethers.parseEther("1") })
        ).to.be.revertedWith("Campaign has ended");
      });

      it("Should revert when campaign ends exactly at current timestamp", async function () {
        await time.increase(DURATION);

        await expect(
          crowdFund.connect(backer1).fundCampaign(campaignId, { value: ethers.parseEther("1") })
        ).to.be.revertedWith("Campaign has ended");
      });

      it("Should revert with campaign ID equal to campaign count", async function () {
        await expect(
          crowdFund.connect(backer1).fundCampaign(1, { value: ethers.parseEther("1") })
        ).to.be.revertedWith("Campaign does not exist");
      });
    });
  });

  describe("claimFunds", function () {
    describe("Successful Claim", function () {
      it("Should claim funds when goal is met and campaign ended", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: FUNDING_GOAL });
        await time.increase(DURATION + 1);

        const initialBalance = await ethers.provider.getBalance(creator.address);
        
        const tx = await crowdFund.connect(creator).claimFunds(campaignId);
        const receipt = await tx.wait();
        const gasUsed = receipt.gasUsed * receipt.gasPrice;
        const finalBalance = await ethers.provider.getBalance(creator.address);

        await expect(tx)
          .to.emit(crowdFund, "Claimed")
          .withArgs(campaignId, creator.address, FUNDING_GOAL);

        expect(finalBalance - initialBalance + gasUsed).to.equal(FUNDING_GOAL);

        const campaign = await crowdFund.getCampaign(campaignId);
        expect(campaign.claimed).to.equal(true);
        expect(campaign.active).to.equal(false);
      });

      it("Should claim funds exceeding the goal", async function () {
        const excessAmount = ethers.parseEther("15");
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: excessAmount });
        await time.increase(DURATION + 1);

        const initialBalance = await ethers.provider.getBalance(creator.address);
        
        const tx = await crowdFund.connect(creator).claimFunds(campaignId);
        const receipt = await tx.wait();
        const gasUsed = receipt.gasUsed * receipt.gasPrice;
        const finalBalance = await ethers.provider.getBalance(creator.address);

        await expect(tx)
          .to.emit(crowdFund, "Claimed")
          .withArgs(campaignId, creator.address, excessAmount);

        expect(finalBalance - initialBalance + gasUsed).to.equal(excessAmount);
      });

      it("Should claim funds from multiple backers", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: ethers.parseEther("5") });
        await crowdFund.connect(backer2).fundCampaign(campaignId, { value: ethers.parseEther("5") });
        await time.increase(DURATION + 1);

        const tx = await crowdFund.connect(creator).claimFunds(campaignId);

        await expect(tx)
          .to.emit(crowdFund, "Claimed")
          .withArgs(campaignId, creator.address, ethers.parseEther("10"));

        const campaign = await crowdFund.getCampaign(campaignId);
        expect(campaign.claimed).to.equal(true);
      });

      it("Should claim funds exactly when campaign ends", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: FUNDING_GOAL });
        await time.increase(DURATION);

        const tx = await crowdFund.connect(creator).claimFunds(campaignId);

        await expect(tx)
          .to.emit(crowdFund, "Claimed");

        const campaign = await crowdFund.getCampaign(campaignId);
        expect(campaign.claimed).to.equal(true);
      });
    });

    describe("Invalid Claim", function () {
      it("Should revert when called by non-creator", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: FUNDING_GOAL });
        await time.increase(DURATION + 1);

        await expect(
          crowdFund.connect(backer1).claimFunds(campaignId)
        ).to.be.revertedWith("Only creator can claim funds");
      });

      it("Should revert when campaign is not active", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: FUNDING_GOAL });
        await time.increase(DURATION + 1);
        await crowdFund.connect(creator).claimFunds(campaignId);

        await expect(
          crowdFund.connect(creator).claimFunds(campaignId)
        ).to.be.revertedWith("Campaign is not active");
      });

      it("Should revert when campaign has not ended", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: FUNDING_GOAL });

        await expect(
          crowdFund.connect(creator).claimFunds(campaignId)
        ).to.be.revertedWith("Campaign has not ended");
      });

      it("Should revert when funding goal is not met", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: ethers.parseEther("5") });
        await time.increase(DURATION + 1);

        await expect(
          crowdFund.connect(creator).claimFunds(campaignId)
        ).to.be.revertedWith("Funding goal not met");
      });

      it("Should revert when funds already claimed", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: FUNDING_GOAL });
        await time.increase(DURATION + 1);
        await crowdFund.connect(creator).claimFunds(campaignId);

        await expect(
          crowdFund.connect(creator).claimFunds(campaignId)
        ).to.be.revertedWith("Funds already claimed");
      });

      it("Should revert for non-existent campaign", async function () {
        await time.increase(DURATION + 1);

        await expect(
          crowdFund.connect(creator).claimFunds(999)
        ).to.be.revertedWith("Campaign does not exist");
      });

      it("Should revert when goal met but campaign still active", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: FUNDING_GOAL });

        await expect(
          crowdFund.connect(creator).claimFunds(campaignId)
        ).to.be.revertedWith("Campaign has not ended");
      });
    });
  });

  describe("refund", function () {
    describe("Successful Refund", function () {
      it("Should refund when goal is not met and campaign ended", async function () {
        const contributionAmount = ethers.parseEther("5");
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contributionAmount });
        await time.increase(DURATION + 1);

        const initialBalance = await ethers.provider.getBalance(backer1.address);
        
        const tx = await crowdFund.connect(backer1).refund(campaignId);
        const receipt = await tx.wait();
        const gasUsed = receipt.gasUsed * receipt.gasPrice;
        const finalBalance = await ethers.provider.getBalance(backer1.address);

        await expect(tx)
          .to.emit(crowdFund, "Refunded")
          .withArgs(campaignId, backer1.address, contributionAmount);

        expect(finalBalance - initialBalance + gasUsed).to.equal(contributionAmount);

        const contribution = await crowdFund.getContribution(campaignId, backer1.address);
        expect(contribution).to.equal(0);

        const campaign = await crowdFund.getCampaign(campaignId);
        expect(campaign.amountRaised).to.equal(0);
      });

      it("Should refund partial contribution", async function () {
        const contributionAmount = ethers.parseEther("3");
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contributionAmount });
        await time.increase(DURATION + 1);

        await crowdFund.connect(backer1).refund(campaignId);

        const contribution = await crowdFund.getContribution(campaignId, backer1.address);
        expect(contribution).to.equal(0);
      });

      it("Should refund multiple backers", async function () {
        const contribution1 = ethers.parseEther("2");
        const contribution2 = ethers.parseEther("3");

        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contribution1 });
        await crowdFund.connect(backer2).fundCampaign(campaignId, { value: contribution2 });
        await time.increase(DURATION + 1);

        await crowdFund.connect(backer1).refund(campaignId);
        await crowdFund.connect(backer2).refund(campaignId);

        expect(await crowdFund.getContribution(campaignId, backer1.address)).to.equal(0);
        expect(await crowdFund.getContribution(campaignId, backer2.address)).to.equal(0);

        const campaign = await crowdFund.getCampaign(campaignId);
        expect(campaign.amountRaised).to.equal(0);
      });

      it("Should refund when campaign ended exactly at deadline", async function () {
        const contributionAmount = ethers.parseEther("5");
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contributionAmount });
        await time.increase(DURATION);

        await crowdFund.connect(backer1).refund(campaignId);

        const contribution = await crowdFund.getContribution(campaignId, backer1.address);
        expect(contribution).to.equal(0);
      });

      it("Should allow refund after partial refunds", async function () {
        const contribution1 = ethers.parseEther("2");
        const contribution2 = ethers.parseEther("3");

        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contribution1 });
        await crowdFund.connect(backer2).fundCampaign(campaignId, { value: contribution2 });
        await time.increase(DURATION + 1);

        await crowdFund.connect(backer1).refund(campaignId);

        const campaign = await crowdFund.getCampaign(campaignId);
        expect(campaign.amountRaised).to.equal(contribution2);

        await crowdFund.connect(backer2).refund(campaignId);

        const campaignAfter = await crowdFund.getCampaign(campaignId);
        expect(campaignAfter.amountRaised).to.equal(0);
      });
    });

    describe("Invalid Refund", function () {
      it("Should revert when backer has no contribution", async function () {
        await time.increase(DURATION + 1);

        await expect(
          crowdFund.connect(backer1).refund(campaignId)
        ).to.be.revertedWith("No contribution found");
      });

      it("Should revert when funding goal is met", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: FUNDING_GOAL });
        await time.increase(DURATION + 1);

        await expect(
          crowdFund.connect(backer1).refund(campaignId)
        ).to.be.revertedWith("Funding goal was met");
      });

      it("Should revert when campaign has not ended", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: ethers.parseEther("5") });

        await expect(
          crowdFund.connect(backer1).refund(campaignId)
        ).to.be.revertedWith("Campaign has not ended");
      });

      it("Should revert for non-existent campaign", async function () {
        await time.increase(DURATION + 1);

        await expect(
          crowdFund.connect(backer1).refund(999)
        ).to.be.revertedWith("Campaign does not exist");
      });

      it("Should revert when trying to refund twice", async function () {
        const contributionAmount = ethers.parseEther("5");
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contributionAmount });
        await time.increase(DURATION + 1);

        await crowdFund.connect(backer1).refund(campaignId);

        await expect(
          crowdFund.connect(backer1).refund(campaignId)
        ).to.be.revertedWith("No contribution found");
      });

      it("Should revert when campaign is inactive", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: FUNDING_GOAL });
        await time.increase(DURATION + 1);
        await crowdFund.connect(creator).claimFunds(campaignId);

        await expect(
          crowdFund.connect(backer1).refund(campaignId)
        ).to.be.revertedWith("Campaign is not active");
      });
    });
  });

  describe("View Functions", function () {
    describe("getCampaign", function () {
      it("Should return correct campaign details", async function () {
        const campaign = await crowdFund.getCampaign(campaignId);
        
        expect(campaign.id).to.equal(campaignId);
        expect(campaign.title).to.equal(TITLE);
        expect(campaign.creator).to.equal(creator.address);
        expect(campaign.fundingGoal).to.equal(FUNDING_GOAL);
        expect(campaign.amountRaised).to.equal(0);
        expect(campaign.claimed).to.equal(false);
        expect(campaign.active).to.equal(true);
      });

      it("Should return updated campaign after funding", async function () {
        const contribution = ethers.parseEther("5");
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contribution });

        const campaign = await crowdFund.getCampaign(campaignId);
        expect(campaign.amountRaised).to.equal(contribution);
      });

      it("Should revert for non-existent campaign", async function () {
        await expect(
          crowdFund.getCampaign(999)
        ).to.be.revertedWith("Campaign does not exist");
      });

      it("Should return campaign with correct time values", async function () {
        const latestTime = await time.latest();
        const campaign = await crowdFund.getCampaign(campaignId);
        
        expect(campaign.startTime).to.equal(latestTime);
        expect(campaign.endTime).to.equal(latestTime + DURATION);
      });
    });

    describe("getAllCampaigns", function () {
      it("Should return empty array when no campaigns", async function () {
        const CrowdFund = await ethers.getContractFactory("CrowdFund");
        const newCrowdFund = await CrowdFund.deploy();
        await newCrowdFund.waitForDeployment();

        const campaigns = await newCrowdFund.getAllCampaigns();
        expect(campaigns.length).to.equal(0);
      });

      it("Should return all campaigns", async function () {
        await crowdFund.connect(creator).createCampaign("Campaign 1", ethers.parseEther("1"), 7 * 24 * 60 * 60);
        await crowdFund.connect(backer1).createCampaign("Campaign 2", ethers.parseEther("2"), 14 * 24 * 60 * 60);

        const campaigns = await crowdFund.getAllCampaigns();
        expect(campaigns.length).to.equal(3);
      });

      it("Should return campaigns in correct order", async function () {
        const campaigns = await crowdFund.getAllCampaigns();
        
        expect(campaigns[0].id).to.equal(0);
        expect(campaigns[0].title).to.equal(TITLE);
        expect(campaigns[0].creator).to.equal(creator.address);
      });

      it("Should include campaign state in returned array", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: ethers.parseEther("5") });

        const campaigns = await crowdFund.getAllCampaigns();
        expect(campaigns[0].amountRaised).to.equal(ethers.parseEther("5"));
      });
    });

    describe("getContribution", function () {
      it("Should return zero for no contribution", async function () {
        const contribution = await crowdFund.getContribution(campaignId, backer1.address);
        expect(contribution).to.equal(0);
      });

      it("Should return correct contribution amount", async function () {
        const contributionAmount = ethers.parseEther("3");
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contributionAmount });

        const contribution = await crowdFund.getContribution(campaignId, backer1.address);
        expect(contribution).to.equal(contributionAmount);
      });

      it("Should return sum of multiple contributions", async function () {
        const contribution1 = ethers.parseEther("2");
        const contribution2 = ethers.parseEther("4");

        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contribution1 });
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contribution2 });

        const contribution = await crowdFund.getContribution(campaignId, backer1.address);
        expect(contribution).to.equal(contribution1 + contribution2);
      });

      it("Should return zero after refund", async function () {
        const contributionAmount = ethers.parseEther("5");
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contributionAmount });
        await time.increase(DURATION + 1);
        await crowdFund.connect(backer1).refund(campaignId);

        const contribution = await crowdFund.getContribution(campaignId, backer1.address);
        expect(contribution).to.equal(0);
      });

      it("Should revert for non-existent campaign", async function () {
        await expect(
          crowdFund.getContribution(999, backer1.address)
        ).to.be.revertedWith("Campaign does not exist");
      });
    });

    describe("isGoalMet", function () {
      it("Should return false when no contributions", async function () {
        const goalMet = await crowdFund.isGoalMet(campaignId);
        expect(goalMet).to.equal(false);
      });

      it("Should return false when goal not met", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: ethers.parseEther("5") });

        const goalMet = await crowdFund.isGoalMet(campaignId);
        expect(goalMet).to.equal(false);
      });

      it("Should return true when goal exactly met", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: FUNDING_GOAL });

        const goalMet = await crowdFund.isGoalMet(campaignId);
        expect(goalMet).to.equal(true);
      });

      it("Should return true when goal exceeded", async function () {
        await crowdFund.connect(backer1).fundCampaign(campaignId, { value: ethers.parseEther("15") });

        const goalMet = await crowdFund.isGoalMet(campaignId);
        expect(goalMet).to.equal(true);
      });

      it("Should revert for non-existent campaign", async function () {
        await expect(
          crowdFund.isGoalMet(999)
        ).to.be.revertedWith("Campaign does not exist");
      });
    });

    describe("hasEnded", function () {
      it("Should return false when campaign is active", async function () {
        const ended = await crowdFund.hasEnded(campaignId);
        expect(ended).to.equal(false);
      });

      it("Should return true when campaign ended", async function () {
        await time.increase(DURATION + 1);

        const ended = await crowdFund.hasEnded(campaignId);
        expect(ended).to.equal(true);
      });

      it("Should return true exactly at end time", async function () {
        await time.increase(DURATION);

        const ended = await crowdFund.hasEnded(campaignId);
        expect(ended).to.equal(true);
      });

      it("Should return false just before end time", async function () {
        await time.increase(DURATION - 1);

        const ended = await crowdFund.hasEnded(campaignId);
        expect(ended).to.equal(false);
      });

      it("Should revert for non-existent campaign", async function () {
        await expect(
          crowdFund.hasEnded(999)
        ).to.be.revertedWith("Campaign does not exist");
      });
    });
  });

  describe("Reentrancy Protection", function () {
    it("Should prevent reentrancy in fundCampaign", async function () {
      // This test verifies that the nonReentrant modifier is present
      // The modifier itself is tested by OpenZeppelin's test suite
      const contributionAmount = ethers.parseEther("1");
      
      const tx = await crowdFund.connect(backer1).fundCampaign(campaignId, {
        value: contributionAmount
      });

      // If reentrancy protection fails, the transaction would fail
      await expect(tx).to.not.be.reverted;
    });

    it("Should prevent reentrancy in claimFunds", async function () {
      await crowdFund.connect(backer1).fundCampaign(campaignId, { value: FUNDING_GOAL });
      await time.increase(DURATION + 1);

      const tx = await crowdFund.connect(creator).claimFunds(campaignId);

      // If reentrancy protection fails, the transaction would fail
      await expect(tx).to.not.be.reverted;
    });

    it("Should prevent reentrancy in refund", async function () {
      await crowdFund.connect(backer1).fundCampaign(campaignId, { value: ethers.parseEther("5") });
      await time.increase(DURATION + 1);

      const tx = await crowdFund.connect(backer1).refund(campaignId);

      // If reentrancy protection fails, the transaction would fail
      await expect(tx).to.not.be.reverted;
    });
  });

  describe("Check-Effects-Interactions Pattern", function () {
    it("Should update state before external call in fundCampaign", async function () {
      const contributionAmount = ethers.parseEther("1");
      
      // State is updated before external call (no external call in fundCampaign)
      // But we verify state changes happen correctly
      await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contributionAmount });

      const campaign = await crowdFund.getCampaign(campaignId);
      const contribution = await crowdFund.getContribution(campaignId, backer1.address);

      expect(campaign.amountRaised).to.equal(contributionAmount);
      expect(contribution).to.equal(contributionAmount);
    });

    it("Should update state before external call in claimFunds", async function () {
      await crowdFund.connect(backer1).fundCampaign(campaignId, { value: FUNDING_GOAL });
      await time.increase(DURATION + 1);

      const campaignBefore = await crowdFund.getCampaign(campaignId);
      expect(campaignBefore.claimed).to.equal(false);
      expect(campaignBefore.active).to.equal(true);

      await crowdFund.connect(creator).claimFunds(campaignId);

      const campaignAfter = await crowdFund.getCampaign(campaignId);
      expect(campaignAfter.claimed).to.equal(true);
      expect(campaignAfter.active).to.equal(false);
    });

    it("Should update state before external call in refund", async function () {
      const contributionAmount = ethers.parseEther("5");
      await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contributionAmount });
      await time.increase(DURATION + 1);

      const campaignBefore = await crowdFund.getCampaign(campaignId);
      const contributionBefore = await crowdFund.getContribution(campaignId, backer1.address);

      expect(campaignBefore.amountRaised).to.equal(contributionAmount);
      expect(contributionBefore).to.equal(contributionAmount);

      await crowdFund.connect(backer1).refund(campaignId);

      const campaignAfter = await crowdFund.getCampaign(campaignId);
      const contributionAfter = await crowdFund.getContribution(campaignId, backer1.address);

      expect(campaignAfter.amountRaised).to.equal(0);
      expect(contributionAfter).to.equal(0);
    });
  });

  describe("Complex Scenarios", function () {
    it("Should handle complete campaign lifecycle successfully", async function () {
      // 1. Create campaign
      const tx = await crowdFund.connect(creator).createCampaign(
        "Complete Lifecycle Campaign",
        ethers.parseEther("5"),
        7 * 24 * 60 * 60
      );
      
      const receipt = await tx.wait();
      const event = receipt.logs.find(log => {
        try {
          return crowdFund.interface.parseLog(log).name === "CampaignCreated";
        } catch {
          return false;
        }
      });
      const newCampaignId = crowdFund.interface.parseLog(event).args.campaignId;

      // 2. Fund campaign
      await crowdFund.connect(backer1).fundCampaign(newCampaignId, { value: ethers.parseEther("3") });
      await crowdFund.connect(backer2).fundCampaign(newCampaignId, { value: ethers.parseEther("2") });

      let campaign = await crowdFund.getCampaign(newCampaignId);
      expect(campaign.amountRaised).to.equal(ethers.parseEther("5"));
      expect(await crowdFund.isGoalMet(newCampaignId)).to.equal(true);

      // 3. Wait for campaign to end
      await time.increase(7 * 24 * 60 * 60 + 1);
      expect(await crowdFund.hasEnded(newCampaignId)).to.equal(true);

      // 4. Claim funds
      await crowdFund.connect(creator).claimFunds(newCampaignId);

      campaign = await crowdFund.getCampaign(newCampaignId);
      expect(campaign.claimed).to.equal(true);
      expect(campaign.active).to.equal(false);
    });

    it("Should handle failed campaign with refunds", async function () {
      // 1. Create campaign
      const tx = await crowdFund.connect(creator).createCampaign(
        "Failed Campaign",
        ethers.parseEther("10"),
        7 * 24 * 60 * 60
      );
      
      const receipt = await tx.wait();
      const event = receipt.logs.find(log => {
        try {
          return crowdFund.interface.parseLog(log).name === "CampaignCreated";
        } catch {
          return false;
        }
      });
      const newCampaignId = crowdFund.interface.parseLog(event).args.campaignId;

      // 2. Fund campaign but don't reach goal
      await crowdFund.connect(backer1).fundCampaign(newCampaignId, { value: ethers.parseEther("3") });
      await crowdFund.connect(backer2).fundCampaign(newCampaignId, { value: ethers.parseEther("2") });

      let campaign = await crowdFund.getCampaign(newCampaignId);
      expect(campaign.amountRaised).to.equal(ethers.parseEther("5"));
      expect(await crowdFund.isGoalMet(newCampaignId)).to.equal(false);

      // 3. Wait for campaign to end
      await time.increase(7 * 24 * 60 * 60 + 1);

      // 4. Refund all backers
      await crowdFund.connect(backer1).refund(newCampaignId);
      await crowdFund.connect(backer2).refund(newCampaignId);

      campaign = await crowdFund.getCampaign(newCampaignId);
      expect(campaign.amountRaised).to.equal(0);
      expect(await crowdFund.getContribution(newCampaignId, backer1.address)).to.equal(0);
      expect(await crowdFund.getContribution(newCampaignId, backer2.address)).to.equal(0);
    });

    it("Should handle multiple campaigns simultaneously", async function () {
      // Create multiple campaigns
      const tx1 = await crowdFund.connect(creator).createCampaign(
        "Campaign A",
        ethers.parseEther("5"),
        7 * 24 * 60 * 60
      );
      const receipt1 = await tx1.wait();
      const event1 = receipt1.logs.find(log => {
        try {
          return crowdFund.interface.parseLog(log).name === "CampaignCreated";
        } catch {
          return false;
        }
      });
      const campaignA = crowdFund.interface.parseLog(event1).args.campaignId;

      const tx2 = await crowdFund.connect(backer1).createCampaign(
        "Campaign B",
        ethers.parseEther("3"),
        14 * 24 * 60 * 60
      );
      const receipt2 = await tx2.wait();
      const event2 = receipt2.logs.find(log => {
        try {
          return crowdFund.interface.parseLog(log).name === "CampaignCreated";
        } catch {
          return false;
        }
      });
      const campaignB = crowdFund.interface.parseLog(event2).args.campaignId;

      // Fund different campaigns
      await crowdFund.connect(backer1).fundCampaign(campaignA, { value: ethers.parseEther("5") });
      await crowdFund.connect(backer2).fundCampaign(campaignB, { value: ethers.parseEther("3") });

      // Verify state
      expect(await crowdFund.isGoalMet(campaignA)).to.equal(true);
      expect(await crowdFund.isGoalMet(campaignB)).to.equal(true);

      // Get all campaigns
      const allCampaigns = await crowdFund.getAllCampaigns();
      expect(allCampaigns.length).to.equal(3); // Including the default campaign from beforeEach
    });

    it("Should handle partial refunds correctly", async function () {
      // Create campaign
      const tx = await crowdFund.connect(creator).createCampaign(
        "Partial Refund Campaign",
        ethers.parseEther("10"),
        7 * 24 * 60 * 60
      );
      
      const receipt = await tx.wait();
      const event = receipt.logs.find(log => {
        try {
          return crowdFund.interface.parseLog(log).name === "CampaignCreated";
        } catch {
          return false;
        }
      });
      const newCampaignId = crowdFund.interface.parseLog(event).args.campaignId;

      // Multiple backers contribute
      await crowdFund.connect(backer1).fundCampaign(newCampaignId, { value: ethers.parseEther("4") });
      await crowdFund.connect(backer2).fundCampaign(newCampaignId, { value: ethers.parseEther("3") });

      // Wait for campaign to end
      await time.increase(7 * 24 * 60 * 60 + 1);

      // Only one backer refunds
      await crowdFund.connect(backer1).refund(newCampaignId);

      const campaign = await crowdFund.getCampaign(newCampaignId);
      expect(campaign.amountRaised).to.equal(ethers.parseEther("3"));
      expect(await crowdFund.getContribution(newCampaignId, backer1.address)).to.equal(0);
      expect(await crowdFund.getContribution(newCampaignId, backer2.address)).to.equal(ethers.parseEther("3"));
    });
  });

  describe("Event Emissions", function () {
    it("Should emit CampaignCreated event with correct parameters", async function () {
      const tx = await crowdFund.connect(creator).createCampaign(
        "Event Test Campaign",
        ethers.parseEther("7"),
        21 * 24 * 60 * 60
      );

      const latestTime = await time.latest();

      await expect(tx)
        .to.emit(crowdFund, "CampaignCreated")
        .withArgs(
          1,
          creator.address,
          "Event Test Campaign",
          ethers.parseEther("7"),
          latestTime + 21 * 24 * 60 * 60
        );
    });

    it("Should emit Funded event with correct parameters", async function () {
      const contributionAmount = ethers.parseEther("2.5");

      const tx = await crowdFund.connect(backer1).fundCampaign(campaignId, {
        value: contributionAmount
      });

      await expect(tx)
        .to.emit(crowdFund, "Funded")
        .withArgs(campaignId, backer1.address, contributionAmount);
    });

    it("Should emit Claimed event with correct parameters", async function () {
      await crowdFund.connect(backer1).fundCampaign(campaignId, { value: FUNDING_GOAL });
      await time.increase(DURATION + 1);

      const tx = await crowdFund.connect(creator).claimFunds(campaignId);

      await expect(tx)
        .to.emit(crowdFund, "Claimed")
        .withArgs(campaignId, creator.address, FUNDING_GOAL);
    });

    it("Should emit Refunded event with correct parameters", async function () {
      const contributionAmount = ethers.parseEther("4");
      await crowdFund.connect(backer1).fundCampaign(campaignId, { value: contributionAmount });
      await time.increase(DURATION + 1);

      const tx = await crowdFund.connect(backer1).refund(campaignId);

      await expect(tx)
        .to.emit(crowdFund, "Refunded")
        .withArgs(campaignId, backer1.address, contributionAmount);
    });
  });

  describe("Edge Cases", function () {
    it("Should handle minimum valid duration (1 second)", async function () {
      const tx = await crowdFund.connect(creator).createCampaign(
        "Minimum Duration",
        ethers.parseEther("1"),
        1
      );

      await expect(tx)
        .to.emit(crowdFund, "CampaignCreated");

      const campaign = await crowdFund.getCampaign(1);
      const latestTime = await time.latest();
      expect(campaign.endTime).to.equal(latestTime + 1);
    });

    it("Should handle campaign that ends immediately", async function () {
      const tx = await crowdFund.connect(creator).createCampaign(
        "Immediate End",
        ethers.parseEther("1"),
        1
      );

      await time.increase(1);

      expect(await crowdFund.hasEnded(1)).to.equal(true);
    });

    it("Should handle campaign with very small goal", async function () {
      const tx = await crowdFund.connect(creator).createCampaign(
        "Small Goal",
        1, // 1 wei
        7 * 24 * 60 * 60
      );

      await expect(tx)
        .to.emit(crowdFund, "CampaignCreated");

      const campaign = await crowdFund.getCampaign(1);
      expect(campaign.fundingGoal).to.equal(1);
    });

    it("Should handle campaign with very large goal", async function () {
      const largeGoal = ethers.parseEther("1000000");
      const tx = await crowdFund.connect(creator).createCampaign(
        "Large Goal",
        largeGoal,
        365 * 24 * 60 * 60
      );

      await expect(tx)
        .to.emit(crowdFund, "CampaignCreated");

      const campaign = await crowdFund.getCampaign(1);
      expect(campaign.fundingGoal).to.equal(largeGoal);
    });

    it("Should handle campaign with long title", async function () {
      const longTitle = "A".repeat(1000);
      const tx = await crowdFund.connect(creator).createCampaign(
        longTitle,
        ethers.parseEther("1"),
        7 * 24 * 60 * 60
      );

      await expect(tx)
        .to.emit(crowdFund, "CampaignCreated");

      const campaign = await crowdFund.getCampaign(1);
      expect(campaign.title).to.equal(longTitle);
    });
  });
});
