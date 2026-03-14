// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title CrowdFund
 * @notice A crowdfunding smart contract that allows users to create campaigns and contribute funds
 * @dev Implements ReentrancyGuard for security against reentrancy attacks
 *      Uses Check-Effects-Interactions pattern for all state-changing operations
 */
contract CrowdFund is ReentrancyGuard {
    /**
     * @notice Struct representing a crowdfunding campaign
     * @dev Stores all campaign-related data
     */
    struct Campaign {
        uint256 id;
        string title;
        address creator;
        uint256 fundingGoal;
        uint256 amountRaised;
        uint256 startTime;
        uint256 endTime;
        bool claimed;
        bool active;
    }

    /**
     * @notice Mapping of campaign ID to Campaign struct
     */
    mapping(uint256 => Campaign) public campaigns;

    /**
     * @notice Mapping of campaign ID to backer address to contribution amount
     */
    mapping(uint256 => mapping(address => uint256)) public contributions;

    /**
     * @notice Total number of campaigns created
     */
    uint256 public campaignCount;

    /**
     * @notice Emitted when a new campaign is created
     * @param campaignId The unique identifier of the campaign
     * @param creator The address of the campaign creator
     * @param title The title of the campaign
     * @param fundingGoal The funding goal in wei
     * @param endTime The timestamp when the campaign ends
     */
    event CampaignCreated(
        uint256 indexed campaignId,
        address indexed creator,
        string title,
        uint256 fundingGoal,
        uint256 endTime
    );

    /**
     * @notice Emitted when a backer contributes to a campaign
     * @param campaignId The unique identifier of the campaign
     * @param backer The address of the backer
     * @param amount The amount contributed in wei
     */
    event Funded(
        uint256 indexed campaignId,
        address indexed backer,
        uint256 amount
    );

    /**
     * @notice Emitted when campaign creator claims the raised funds
     * @param campaignId The unique identifier of the campaign
     * @param creator The address of the campaign creator
     * @param amount The amount claimed in wei
     */
    event Claimed(
        uint256 indexed campaignId,
        address indexed creator,
        uint256 amount
    );

    /**
     * @notice Emitted when a backer refunds their contribution
     * @param campaignId The unique identifier of the campaign
     * @param backer The address of the backer
     * @param amount The amount refunded in wei
     */
    event Refunded(
        uint256 indexed campaignId,
        address indexed backer,
        uint256 amount
    );

    /**
     * @notice Creates a new crowdfunding campaign
     * @dev Validates input parameters and initializes campaign state
     * @param title The title of the campaign
     * @param fundingGoal The funding goal in wei
     * @param duration The duration of the campaign in seconds
     * @return campaignId The unique identifier of the newly created campaign
     */
    function createCampaign(
        string memory title,
        uint256 fundingGoal,
        uint256 duration
    ) public returns (uint256 campaignId) {
        // Input validation
        require(bytes(title).length > 0, "Title cannot be empty");
        require(fundingGoal > 0, "Funding goal must be greater than 0");
        require(duration > 0, "Duration must be greater than 0");
        require(duration <= 365 days, "Duration cannot exceed 365 days");

        // Check-Effects-Interactions: Update state first
        campaignId = campaignCount;
        uint256 startTime = block.timestamp;
        uint256 endTime = startTime + duration;

        campaigns[campaignId] = Campaign({
            id: campaignId,
            title: title,
            creator: msg.sender,
            fundingGoal: fundingGoal,
            amountRaised: 0,
            startTime: startTime,
            endTime: endTime,
            claimed: false,
            active: true
        });

        campaignCount++;

        // Emit event
        emit CampaignCreated(campaignId, msg.sender, title, fundingGoal, endTime);

        return campaignId;
    }

    /**
     * @notice Contributes funds to a campaign
     * @dev Validates campaign state and updates contributions using Check-Effects-Interactions
     * @param campaignId The unique identifier of the campaign
     */
    function fundCampaign(uint256 campaignId) public payable nonReentrant {
        // Input validation
        require(msg.value > 0, "Contribution amount must be greater than 0");
        require(campaignId < campaignCount, "Campaign does not exist");

        Campaign storage campaign = campaigns[campaignId];

        require(campaign.active, "Campaign is not active");
        require(!campaign.claimed, "Campaign has already been claimed");
        require(block.timestamp < campaign.endTime, "Campaign has ended");

        // Check-Effects-Interactions: Update state before external calls
        campaign.amountRaised += msg.value;
        contributions[campaignId][msg.sender] += msg.value;

        // Emit event
        emit Funded(campaignId, msg.sender, msg.value);
    }

    /**
     * @notice Claims the raised funds for a successful campaign
     * @dev Only the campaign creator can call this after the campaign ends and goal is met
     * @param campaignId The unique identifier of the campaign
     */
    function claimFunds(uint256 campaignId) public nonReentrant {
        // Input validation
        require(campaignId < campaignCount, "Campaign does not exist");

        Campaign storage campaign = campaigns[campaignId];

        require(msg.sender == campaign.creator, "Only creator can claim funds");
        require(campaign.active, "Campaign is not active");
        require(!campaign.claimed, "Funds already claimed");
        require(block.timestamp >= campaign.endTime, "Campaign has not ended");
        require(campaign.amountRaised >= campaign.fundingGoal, "Funding goal not met");

        // Check-Effects-Interactions: Update state before external calls
        campaign.claimed = true;
        campaign.active = false;

        uint256 amountToClaim = campaign.amountRaised;

        // External interaction: Transfer funds to creator
        (bool success, ) = payable(msg.sender).call{value: amountToClaim}("");
        require(success, "Transfer failed");

        // Emit event
        emit Claimed(campaignId, msg.sender, amountToClaim);
    }

    /**
     * @notice Refunds a backer's contribution for a failed campaign
     * @dev Can be called after campaign ends if funding goal was not met
     * @param campaignId The unique identifier of the campaign
     */
    function refund(uint256 campaignId) public nonReentrant {
        // Input validation
        require(campaignId < campaignCount, "Campaign does not exist");

        Campaign storage campaign = campaigns[campaignId];

        require(campaign.active, "Campaign is not active");
        require(block.timestamp >= campaign.endTime, "Campaign has not ended");
        require(campaign.amountRaised < campaign.fundingGoal, "Funding goal was met");

        uint256 contributionAmount = contributions[campaignId][msg.sender];
        require(contributionAmount > 0, "No contribution found");

        // Check-Effects-Interactions: Update state before external calls
        contributions[campaignId][msg.sender] = 0;
        campaign.amountRaised -= contributionAmount;

        // External interaction: Refund the backer
        (bool success, ) = payable(msg.sender).call{value: contributionAmount}("");
        require(success, "Refund transfer failed");

        // Emit event
        emit Refunded(campaignId, msg.sender, contributionAmount);
    }

    /**
     * @notice Retrieves campaign details
     * @param campaignId The unique identifier of the campaign
     * @return campaign The Campaign struct containing all campaign data
     */
    function getCampaign(uint256 campaignId) public view returns (Campaign memory campaign) {
        require(campaignId < campaignCount, "Campaign does not exist");
        return campaigns[campaignId];
    }

    /**
     * @notice Retrieves all campaigns
     * @dev Returns an array of all campaigns
     * @return allCampaigns Array of all Campaign structs
     */
    function getAllCampaigns() public view returns (Campaign[] memory allCampaigns) {
        allCampaigns = new Campaign[](campaignCount);
        for (uint256 i = 0; i < campaignCount; i++) {
            allCampaigns[i] = campaigns[i];
        }
        return allCampaigns;
    }

    /**
     * @notice Gets a backer's contribution amount for a specific campaign
     * @param campaignId The unique identifier of the campaign
     * @param backer The address of the backer
     * @return amount The amount contributed by the backer
     */
    function getContribution(
        uint256 campaignId,
        address backer
    ) public view returns (uint256 amount) {
        require(campaignId < campaignCount, "Campaign does not exist");
        return contributions[campaignId][backer];
    }

    /**
     * @notice Checks if a campaign has met its funding goal
     * @param campaignId The unique identifier of the campaign
     * @return success True if the funding goal has been met
     */
    function isGoalMet(uint256 campaignId) public view returns (bool success) {
        require(campaignId < campaignCount, "Campaign does not exist");
        return campaigns[campaignId].amountRaised >= campaigns[campaignId].fundingGoal;
    }

    /**
     * @notice Checks if a campaign has ended
     * @param campaignId The unique identifier of the campaign
     * @return ended True if the campaign has ended
     */
    function hasEnded(uint256 campaignId) public view returns (bool ended) {
        require(campaignId < campaignCount, "Campaign does not exist");
        return block.timestamp >= campaigns[campaignId].endTime;
    }
}
