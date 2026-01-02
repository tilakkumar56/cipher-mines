const hre = require("hardhat");

async function main() {
  const betAmount = hre.ethers.parseEther("0.001");
  const MinesGame = await hre.ethers.getContractFactory("MinesGame");
  const game = await MinesGame.deploy({ value: betAmount });

  await game.waitForDeployment();

  console.log("Contract deployed to:", await game.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});