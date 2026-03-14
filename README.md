# CrowdFund - Decentralized Crowdfunding Smart Contract

A secure, decentralized crowdfunding platform built on Ethereum using Solidity and Hardhat. This smart contract enables users to create fundraising campaigns, contribute funds, claim successful campaigns, and receive refunds for unsuccessful ones.

## 🌟 Features

- **Campaign Creation**: Create crowdfunding campaigns with custom titles, funding goals, and durations
- **Secure Funding**: Contribute ETH to campaigns with built-in validation and security checks
- **Fund Claims**: Campaign creators can claim raised funds after meeting the funding goal
- **Refund Mechanism**: Automatic refund system for campaigns that don't meet their funding goals
- **Real-time Tracking**: View campaign status, contributions, and funding progress
- **Security First**: Implements industry-standard security patterns including ReentrancyGuard and Check-Effects-Interactions

## 🛠 Tech Stack

- **Solidity** ^0.8.20 - Smart contract programming language
- **Hardhat** ^3.1.12 - Ethereum development environment
- **OpenZeppelin Contracts** ^5.6.1 - Secure smart contract library
- **ethers.js** - Ethereum JavaScript library for contract interaction
- **hardhat-gas-reporter** - Gas usage analysis tool
- **solidity-coverage** - Smart contract test coverage tool

## 📋 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v16 or higher) - [Download here](https://nodejs.org/)
- **npm** or **yarn** - Package manager
- **Git** - Version control system

## 🚀 Installation

1. **Clone the repository** (or navigate to your project directory):
   ```bash
   cd /Users/timothym./Documents/crowdfund
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set up environment variables**:
   ```bash
   cp .env.example .env
   ```

4. **Configure your `.env` file** with your actual values:
   ```env
   PRIVATE_KEY=your_private_key_here
   ALCHEMY_API_KEY=your_alchemy_api_key_here
   INFURA_API_KEY=your_infura_api_key_here
   ETHERSCAN_API_KEY=your_etherscan_api_key_here
   COINMARKETCAP_API_KEY=your_coinmarketcap_api_key_here
   SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/your_alchemy_api_key_here
   REPORT_GAS=false
   ```

   ⚠️ **Important**: Never commit your `.env` file! It's included in `.gitignore`.

## 📁 Project Structure

```
crowdfund/
├── contracts/
│   └── CrowdFund.sol          # Main smart contract
├── scripts/
│   ├── deploy.js               # Deployment script
│   └── interact.js             # Contract interaction script
├── test/
│   └── CrowdFund.test.js       # Comprehensive test suite
├── .env.example                # Environment variables template
├── .gitignore                  # Git ignore rules
├── hardhat.config.js           # Hardhat configuration
├── package.json                # Project dependencies
├── package-lock.json           # Dependency lock file
├── README.md                   # This file
└── SECURITY.md                 # Security documentation
```

### Directory Overview

- **`contracts/`**: Contains all Solidity smart contracts
- **`scripts/`**: Deployment and interaction scripts
- **`test/`**: Comprehensive test suite for all contract functions
- **`.env.example`**: Template for environment variables (safe to commit)
- **`hardhat.config.js`**: Hardhat framework configuration

## 🧪 Running Tests

The project includes a comprehensive test suite covering all contract functionality:

```bash
# Run all tests
npx hardhat test

# Run tests with gas reporting
REPORT_GAS=true npx hardhat test

# Run tests with coverage report
npx hardhat coverage
```

### Test Coverage

The test suite includes:
- Campaign creation with various parameters
- Funding campaigns with validation
- Fund claiming by campaign creators
- Refund mechanism for failed campaigns
- Edge cases and error conditions
- Security scenarios

## 🔨 Compiling Contracts

Compile the smart contracts to generate artifacts:

```bash
# Compile contracts
npx hardhat compile

# Clean and recompile
npx hardhat clean
npx hardhat compile
```

Compiled artifacts will be stored in the `artifacts/` directory.

## 🚢 Deployment

### Deploy to Local Network

1. **Start a local Hardhat network**:
   ```bash
   npx hardhat node
   ```

2. **Deploy the contract** (in a new terminal):
   ```bash
   npx hardhat run scripts/deploy.js --network localhost
   ```

### Deploy to Sepolia Testnet

Deploy to the Sepolia testnet:

```bash
npx hardhat run scripts/deploy.js --network sepolia
```

The deployment script will:
- Deploy the CrowdFund contract
- Display the contract address
- Provide transaction hash for verification

### Verify Contract on Etherscan

After deployment, verify your contract on Etherscan:

```bash
npx hardhat verify --network sepolia <CONTRACT_ADDRESS>
```

## 💻 Interacting with the Contract

Use the interaction script to perform various operations:

```bash
# Run interaction script
npx hardhat run scripts/interact.js --network localhost
```

### Available Operations

The interaction script provides the following functions:

1. **Create a Campaign**:
   ```javascript
   await createCampaign(contract, "My Project", ethers.parseEther("1.0"), 86400);
   ```

2. **Fund a Campaign**:
   ```javascript
   await fundCampaign(contract, 0, ethers.parseEther("0.5"));
   ```

3. **Claim Funds** (campaign creator only):
   ```javascript
   await claimFunds(contract, 0);
   ```

4. **Request Refund** (backer only):
   ```javascript
   await refund(contract, 0);
   ```

5. **View Campaign Details**:
   ```javascript
   await getCampaign(contract, 0);
   ```

6. **Get All Campaigns**:
   ```javascript
   await getAllCampaigns(contract);
   ```

### Contract Functions

#### Public Functions

- **`createCampaign(title, fundingGoal, duration)`**: Creates a new crowdfunding campaign
  - `title`: Campaign title (string)
  - `fundingGoal`: Target amount in wei (uint256)
  - `duration`: Campaign duration in seconds (uint256)
  - Returns: Campaign ID (uint256)

- **`fundCampaign(campaignId)`**: Contribute funds to a campaign
  - `campaignId`: ID of the campaign to fund (uint256)
  - Must send ETH with the transaction

- **`claimFunds(campaignId)`**: Claim raised funds (campaign creator only)
  - `campaignId`: ID of the campaign (uint256)

- **`refund(campaignId)`**: Refund contribution (backer only)
  - `campaignId`: ID of the campaign (uint256)

#### View Functions

- **`getCampaign(campaignId)`**: Get campaign details
- **`getAllCampaigns()`**: Get all campaigns
- **`getContribution(campaignId, backer)`**: Get backer's contribution amount
- **`isGoalMet(campaignId)`**: Check if funding goal is met
- **`hasEnded(campaignId)`**: Check if campaign has ended

## 🔒 Security Features

This contract implements multiple security best practices:

### 1. ReentrancyGuard Protection
- Uses OpenZeppelin's `ReentrancyGuard` modifier
- Prevents reentrancy attacks on all state-changing functions
- Applied to `fundCampaign()`, `claimFunds()`, and `refund()`

### 2. Check-Effects-Interactions Pattern
- All state changes occur before external calls
- Prevents reentrancy and ensures consistent state
- Implemented in all critical functions

### 3. Input Validation
- Comprehensive parameter validation on all functions
- Prevents invalid states and edge cases
- Clear error messages for debugging

### 4. Access Control
- Only campaign creators can claim funds
- Only backers can request refunds
- Proper ownership checks throughout

### 5. Time-Based Controls
- Campaigns have fixed durations (max 365 days)
- Fund claims only allowed after campaign ends
- Refunds only available after campaign ends

### 6. Safe Ether Transfers
- Uses low-level `call()` for ETH transfers
- Proper return value checking
- Prevents stuck funds on failed transfers

## 📊 Gas Optimization

The contract includes several gas optimization features:

- **Solidity 0.8.27** with compiler optimizations enabled
- **200 runs** optimization setting for optimal gas usage
- Efficient data structures (mappings over arrays where possible)
- Minimal storage operations

View gas usage:
```bash
REPORT_GAS=true npx hardhat test
```

## 🧪 Test Coverage

Generate a test coverage report:
```bash
npx hardhat coverage
```

This will create a detailed HTML report in the `coverage/` directory showing:
- Line coverage percentage
- Function coverage
- Branch coverage

## 📝 License

This project is licensed under the **MIT License**.

## 🤝 Contributing

This is a HackQuest learning track project. Contributions are welcome!

## 📚 Resources

- [Hardhat Documentation](https://hardhat.org/docs)
- [OpenZeppelin Contracts](https://docs.openzeppelin.com/contracts)
- [Solidity Documentation](https://docs.soliditylang.org/)
- [Ethereum Development](https://ethereum.org/en/developers/)

## 🐛 Troubleshooting

### Common Issues

1. **"Private key is too short"**: Ensure your private key is 64 hex characters (without 0x prefix)
2. **"Insufficient funds"**: Make sure your wallet has enough ETH for gas fees
3. **"Network error"**: Check your RPC URL and API keys in `.env`
4. **"Contract verification failed"**: Ensure constructor arguments match exactly

### Getting Help

- Check the test files for usage examples
- Review the contract comments for detailed function documentation
- Refer to Hardhat and OpenZeppelin documentation

## 🎯 Next Steps

- Deploy to a testnet and verify functionality
- Add frontend integration for better UX
- Implement additional features (milestone-based funding, voting, etc.)
- Conduct a professional security audit
- Deploy to mainnet after thorough testing

---

**Built with ❤️ for HackQuest**
