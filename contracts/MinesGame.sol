// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract MinesGame {
    address public owner;
    uint256 public constant MIN_BET = 0.0001 ether;
    uint256 public constant MAX_BET = 1 ether;

    event GameResult(address indexed player, uint256 betAmount, uint256 payout, bool won, uint8[] mines);

    constructor() payable {
        owner = msg.sender;
    }

    function play(uint8 minesCount, uint8[] calldata pickedTiles) external payable {
        require(msg.value >= MIN_BET && msg.value <= MAX_BET, "Invalid bet");
        require(minesCount >= 1 && minesCount <= 24, "Invalid mines");
        require(pickedTiles.length >= 1 && pickedTiles.length <= (25 - minesCount), "Invalid tiles");

        uint256 payout = 0;
        bool won = true;
        
        uint256 seed = uint256(keccak256(abi.encodePacked(
            block.timestamp, 
            block.prevrandao, 
            msg.sender,
            blockhash(block.number - 1)
        )));

        uint8[] memory grid = new uint8[](25);
        uint8[] memory mines = new uint8[](minesCount);
        
        for (uint8 i = 0; i < 25; i++) {
            grid[i] = i;
        }

        for (uint8 i = 0; i < minesCount; i++) {
            uint256 index = i + (seed % (25 - i));
            seed >>= 4;
            
            uint8 temp = grid[index];
            grid[index] = grid[i];
            grid[i] = temp;
            mines[i] = temp;
        }

        for (uint256 i = 0; i < pickedTiles.length; i++) {
            for (uint256 j = 0; j < minesCount; j++) {
                if (pickedTiles[i] == mines[j]) {
                    won = false;
                    break;
                }
            }
            if (!won) break;
        }

        if (won) {
            uint256 multiplier = 10000;
            for (uint256 k = 0; k < pickedTiles.length; k++) {
                multiplier = (multiplier * (25 - k)) / (25 - minesCount - k);
            }
            payout = (msg.value * multiplier) / 10000;
            uint256 fee = payout / 100; 
            payout -= fee;

            require(address(this).balance >= payout, "Insufficient contract balance");
            payable(msg.sender).transfer(payout);
        }

        emit GameResult(msg.sender, msg.value, payout, won, mines);
    }

    function fund() external payable {}

    function withdraw() external {
        require(msg.sender == owner, "Only owner");
        payable(owner).transfer(address(this).balance);
    }
}