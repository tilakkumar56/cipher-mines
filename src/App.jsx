import React, { useState, useEffect } from "react";
import { ethers } from "ethers";
import { motion, AnimatePresence } from "framer-motion";
import { Wallet, Bomb, Gem, Coins, RotateCcw, Volume2, VolumeX, ShieldCheck } from "lucide-react";

// --- CONFIG ---
const CONTRACT_ADDRESS = "0xAF12BAfa7D44B8BC04487B7942170aE31e69939d";
const CONTRACT_ABI = [
  "function play(uint8 minesCount, uint8[] calldata pickedTiles) external payable",
  "event GameResult(address indexed player, uint256 betAmount, uint256 payout, bool won, uint8[] mines)"
];

// --- SOUNDS (Optional) ---
const playSound = (type) => {
  // const audio = new Audio(`/sounds/${type}.mp3`);
  // audio.play().catch(() => {});
};

function App() {
  // Blockchain State
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [contract, setContract] = useState(null);
  const [address, setAddress] = useState("");
  const [balance, setBalance] = useState("0.00");

  // Game State
  const [minesCount, setMinesCount] = useState(3);
  const [betAmount, setBetAmount] = useState("0.001");
  const [selectedTiles, setSelectedTiles] = useState([]);
  const [gameState, setGameState] = useState("IDLE"); // IDLE, PLAYING, WON, LOST
  const [revealedMines, setRevealedMines] = useState([]);
  const [payoutResult, setPayoutResult] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Initialize
  useEffect(() => {
    if (window.ethereum) {
      const newProvider = new ethers.BrowserProvider(window.ethereum);
      setProvider(newProvider);
    }
  }, []);

  // Connect Wallet
  async function connectWallet() {
    if (!provider) return;
    try {
      const newSigner = await provider.getSigner();
      const newContract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, newSigner);
      const userAddress = await newSigner.getAddress();
      const bal = await provider.getBalance(userAddress);
      
      setSigner(newSigner);
      setContract(newContract);
      setAddress(userAddress);
      setBalance(ethers.formatEther(bal));

      // Switch to Abstract
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: "0xAB5" }],
      });
    } catch (e) {
      console.error(e);
      // Add chain if missing logic here (same as before)
    }
  }

  // Calculate Multiplier (Frontend Estimation)
  const calculateMultiplier = () => {
    let multiplier = 1.0;
    const totalTiles = 25;
    const safeTiles = 25 - minesCount;
    
    // Simple recursive logic to match contract math roughly for UI
    for (let i = 0; i < selectedTiles.length; i++) {
        multiplier = multiplier * (totalTiles - i) / (totalTiles - minesCount - i);
    }
    return multiplier;
  }

  // Handle Tile Interaction
  const handleTileClick = (index) => {
    if (gameState === "PLAYING") return; // Locked while processing tx
    
    if (selectedTiles.includes(index)) {
      setSelectedTiles(selectedTiles.filter((i) => i !== index));
      if (soundEnabled) playSound('click');
    } else {
      if (selectedTiles.length >= (25 - minesCount)) return; // Max safe tiles reached
      setSelectedTiles([...selectedTiles, index]);
      if (soundEnabled) playSound('click');
    }
  };

  // Main Game Logic
  async function playGame() {
    if (!contract || selectedTiles.length === 0) return;
    if (parseFloat(betAmount) < 0.0001) return alert("Min bet is 0.0001 ETH");

    setGameState("PLAYING");
    setRevealedMines([]);
    setPayoutResult(null);
    if (soundEnabled) playSound('bet');

    try {
      const tx = await contract.play(
        minesCount, 
        selectedTiles, 
        { value: ethers.parseEther(betAmount) }
      );
      
      const receipt = await tx.wait();
      
      // Update Balance
      const newBal = await provider.getBalance(address);
      setBalance(ethers.formatEther(newBal));

      const event = receipt.logs
        .map(log => {
          try { return contract.interface.parseLog(log); } catch (e) { return null; }
        })
        .find(parsed => parsed && parsed.name === "GameResult");

      if (event) {
        const { payout, won, mines } = event.args;
        setRevealedMines(mines.map(m => Number(m)));
        
        if (won) {
          setGameState("WON");
          setPayoutResult(ethers.formatEther(payout));
          if (soundEnabled) playSound('win');
        } else {
          setGameState("LOST");
          if (soundEnabled) playSound('explosion');
        }
      }
    } catch (error) {
      console.error(error);
      setGameState("IDLE");
      alert(error.reason || "Transaction failed");
    }
  }

  const resetGame = () => {
    setSelectedTiles([]);
    setRevealedMines([]);
    setGameState("IDLE");
    setPayoutResult(null);
  };

  // --- UI COMPONENTS ---
  
  return (
    <div className="min-h-screen bg-background text-gray-100 flex flex-col md:flex-row font-sans selection:bg-primary selection:text-black">
      
      {/* SIDEBAR CONTROL PANEL */}
      <div className="w-full md:w-80 bg-surface border-r border-gray-800 p-6 flex flex-col gap-6 z-10 shadow-2xl">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center font-bold text-black">A</div>
          <h1 className="text-2xl font-bold tracking-tight">Cipher<span className="text-primary">Mines</span></h1>
        </div>

        {/* Wallet Section */}
        {!signer ? (
          <button 
            onClick={connectWallet}
            className="w-full py-3 bg-primary hover:bg-cyan-300 text-black font-bold rounded-xl transition-all shadow-[0_0_20px_rgba(34,211,238,0.2)]"
          >
            Connect Wallet
          </button>
        ) : (
          <div className="bg-background p-4 rounded-xl border border-gray-800">
            <div className="flex items-center justify-between text-sm text-secondary mb-1">
              <span>Wallet</span>
              <span className="flex items-center gap-1"><ShieldCheck size={14} className="text-green-500"/> Connected</span>
            </div>
            <div className="font-mono text-lg font-bold truncate">{balance.substring(0, 7)} ETH</div>
          </div>
        )}

        {/* Controls */}
        <div className="space-y-4">
          <div>
            <label className="text-xs font-bold text-secondary uppercase tracking-wider mb-2 block">Bet Amount</label>
            <div className="relative group">
              <input 
                type="number" 
                value={betAmount} 
                onChange={(e) => setBetAmount(e.target.value)}
                className="w-full bg-background border border-gray-700 rounded-lg py-3 px-4 pl-10 focus:border-primary focus:outline-none transition-colors font-mono"
              />
              <Coins size={16} className="absolute left-3 top-3.5 text-gray-500 group-focus-within:text-primary transition-colors" />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-secondary uppercase tracking-wider mb-2 block">Mines (1-24)</label>
            <div className="relative">
              <input 
                type="range" 
                min="1" 
                max="24" 
                value={minesCount} 
                onChange={(e) => setMinesCount(Number(e.target.value))}
                className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-primary"
              />
              <div className="flex justify-between mt-2">
                 <span className="bg-background px-3 py-1 rounded border border-gray-700 font-mono text-sm">{minesCount} Mines</span>
                 <span className="text-sm text-secondary pt-1">{25 - minesCount} Gems</span>
              </div>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="bg-background/50 p-4 rounded-lg space-y-2 border border-gray-800/50">
            <div className="flex justify-between text-sm">
              <span className="text-secondary">Next Multiplier</span>
              <span className="text-primary font-bold">x{(calculateMultiplier()).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-secondary">Potential Profit</span>
              <span className="text-green-400 font-bold font-mono">
                {selectedTiles.length > 0 ? (betAmount * calculateMultiplier()).toFixed(5) : "0.00000"} ETH
              </span>
            </div>
          </div>

          <button 
            onClick={gameState === "WON" || gameState === "LOST" ? resetGame : playGame}
            disabled={!signer || (gameState === "PLAYING") || (gameState === "IDLE" && selectedTiles.length === 0)}
            className={`w-full py-4 rounded-xl font-bold text-lg uppercase tracking-wide transition-all shadow-lg
              ${gameState === "PLAYING" ? "bg-gray-600 cursor-wait" : 
                gameState === "WON" ? "bg-green-500 hover:bg-green-400 text-black shadow-green-500/20" :
                gameState === "LOST" ? "bg-gray-700 hover:bg-gray-600 text-white" :
                selectedTiles.length === 0 ? "bg-gray-800 text-gray-500 cursor-not-allowed" :
                "bg-primary hover:bg-cyan-300 text-black shadow-cyan-500/20"
              }`}
          >
            {gameState === "PLAYING" ? "Opening..." : 
             gameState === "WON" || gameState === "LOST" ? "Clear & Play Again" : 
             "Bet & Reveal"}
          </button>
        </div>
        
        <div className="mt-auto flex justify-between text-gray-500">
          <button onClick={() => setSoundEnabled(!soundEnabled)} className="hover:text-white transition">
            {soundEnabled ? <Volume2 size={20}/> : <VolumeX size={20}/>}
          </button>
          <span className="text-xs pt-1">v1.0.0 Abstract Mainnet</span>
        </div>
      </div>

      {/* MAIN GAME AREA */}
      <div className="flex-1 p-4 md:p-10 flex flex-col items-center justify-center relative overflow-hidden">
        
        {/* Background Ambient Glow */}
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl"></div>
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl"></div>
        </div>

        {/* Game Grid */}
        <div className="relative z-10 w-full max-w-[500px] aspect-square">
          <div className="grid grid-cols-5 gap-3 h-full">
            {Array.from({ length: 25 }).map((_, i) => (
              <Tile 
                key={i} 
                index={i} 
                selected={selectedTiles.includes(i)}
                revealed={revealedMines.includes(i) || (gameState === "LOST" && revealedMines.includes(i))}
                isMine={revealedMines.includes(i)}
                gameOver={gameState === "LOST" || gameState === "WON"}
                onClick={() => handleTileClick(i)}
              />
            ))}
          </div>

          {/* Result Overlay */}
          <AnimatePresence>
            {gameState === "WON" && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 backdrop-blur-sm rounded-2xl"
              >
                <div className="bg-surface border border-green-500/50 p-8 rounded-2xl text-center shadow-[0_0_50px_rgba(16,185,129,0.3)]">
                  <div className="text-6xl mb-2">💎</div>
                  <h2 className="text-3xl font-bold text-white mb-1">YOU WON!</h2>
                  <p className="text-green-400 font-mono text-xl mb-6">+{payoutResult} ETH</p>
                  <button onClick={resetGame} className="bg-green-500 text-black font-bold py-2 px-6 rounded-lg hover:bg-green-400 transition">Play Again</button>
                </div>
              </motion.div>
            )}
            {gameState === "LOST" && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 backdrop-blur-sm rounded-2xl"
              >
                <div className="bg-surface border border-red-500/50 p-8 rounded-2xl text-center shadow-[0_0_50px_rgba(239,68,68,0.3)]">
                   <div className="text-6xl mb-2">💥</div>
                  <h2 className="text-3xl font-bold text-white mb-1">BUSTED</h2>
                  <p className="text-secondary mb-6">Better luck next time</p>
                  <button onClick={resetGame} className="bg-gray-700 text-white font-bold py-2 px-6 rounded-lg hover:bg-gray-600 transition">Try Again</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

// Sub-component for individual tiles to keep main code clean
function Tile({ index, selected, revealed, isMine, gameOver, onClick }) {
  return (
    <motion.button
      whileHover={{ scale: 0.95 }}
      whileTap={{ scale: 0.9 }}
      onClick={onClick}
      disabled={gameOver && !selected} // Disable interactions if game over, unless showing result
      className={`relative w-full h-full rounded-xl flex items-center justify-center text-3xl font-bold shadow-lg transition-all
        ${revealed 
          ? isMine ? "bg-red-500 shadow-red-500/50" : "bg-surface" 
          : selected 
            ? "bg-surface border-2 border-primary shadow-[0_0_15px_rgba(34,211,238,0.3)]" 
            : "bg-surface hover:bg-gray-700"
        }
      `}
    >
      <div className="absolute inset-0 flex items-center justify-center">
        {revealed && isMine && <Bomb size={32} className="text-white drop-shadow-md animate-bounce" />}
        {selected && !revealed && <div className="w-3 h-3 bg-primary rounded-full shadow-[0_0_10px_#22d3ee]"></div>}
        {/* If game is won, we can reveal the safe gems. For now, we only show what was picked. */}
        {gameOver && selected && !isMine && <Gem size={32} className="text-green-400 drop-shadow-[0_0_10px_rgba(74,222,128,0.8)]" />}
      </div>
    </motion.button>
  );
}

export default App;