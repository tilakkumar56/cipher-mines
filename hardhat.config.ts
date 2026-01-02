require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

module.exports = {
  solidity: "0.8.20",
  networks: {
    abstract: {
      url: "https://api.mainnet.abs.xyz",
      chainId: 2741,
      accounts: [process.env.PRIVATE_KEY]
    }
  }
};