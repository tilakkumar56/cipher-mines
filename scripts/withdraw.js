const hre = require("hardhat");

async function main() {
  // Your deployed contract address
  const contractAddress = "0xAF12BAfa7D44B8BC04487B7942170aE31e69939d";
  
  const MinesGame = await hre.ethers.getContractFactory("MinesGame");
  const game = MinesGame.attach(contractAddress);

  // Check balance before
  const balance = await hre.ethers.provider.getBalance(contractAddress);
  console.log(`Contract Balance: ${hre.ethers.formatEther(balance)} ETH`);

  if (balance === 0n) {
    console.log("No funds to withdraw.");
    return;
  }

  // Withdraw
  console.log("Withdrawing funds...");
  const tx = await game.withdraw();
  await tx.wait();

  console.log("Success! Funds sent to your wallet.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});