const { spawn } = require('child_process');
const path = require('path');
const config = require('./stockfish-config.js');

class StockfishEngine {
    constructor() {
        this.engine = null;
        this.isReady = false;
        this.pendingCommands = [];
        this.responses = [];
        this.currentCallback = null;
        this.stockfishPath = null;
        this.maxRetries = 3;
        this.retryCount = 0;
        this.isInitializing = false;
        this.isShuttingDown = false; // Add flag to track intentional shutdowns
    }

    async initialize() {
        if (this.isInitializing) {
            // Wait for existing initialization to complete
            while (this.isInitializing) {
                await new Promise(resolve => setTimeout(resolve, 100));
            }
            return;
        }

        this.isInitializing = true;
        
        try {
            await this.findStockfishPath();
            await this.startEngine();
            this.isInitializing = false;
        } catch (error) {
            this.isInitializing = false;
            throw error;
        }
    }

    async findStockfishPath() {
        // Try to find Stockfish in common locations
        const stockfishPaths = [
            'stockfish', // If installed globally
            './stockfish', // Local directory
            '/opt/homebrew/bin/stockfish', // macOS Homebrew (Apple Silicon)
            '/usr/local/bin/stockfish', // macOS Homebrew (Intel)
            '/usr/bin/stockfish', // Linux
            'C:\\Program Files\\Stockfish\\stockfish.exe', // Windows
        ];

        for (const path of stockfishPaths) {
            try {
                require('fs').accessSync(path, require('fs').constants.X_OK);
                this.stockfishPath = path;
                console.log(`✅ Found Stockfish at: ${path}`);
                return;
            } catch (e) {
                // Path doesn't exist or not executable
            }
        }

        throw new Error('Stockfish engine not found. Please install Stockfish first.');
    }

    async startEngine() {
        return new Promise((resolve, reject) => {
            try {
                console.log('🚀 Starting Stockfish engine...');
                this.engine = spawn(this.stockfishPath);
                
                this.engine.stdout.on('data', (data) => {
                    const lines = data.toString().split('\n');
                    for (const line of lines) {
                        const response = line.trim();
                        if (response) {
                            this.responses.push(response);
                            
                            if (response === 'readyok') {
                                this.isReady = true;
                                this.retryCount = 0; // Reset retry count on successful initialization
                                this.processPendingCommands();
                                console.log('✅ Stockfish engine ready');
                                resolve();
                            }
                        }
                    }
                });

                this.engine.stderr.on('data', (data) => {
                    console.error('Stockfish stderr:', data.toString());
                });

                this.engine.on('error', (error) => {
                    console.error('Stockfish error:', error);
                    this.handleEngineError(error);
                });

                this.engine.on('close', (code) => {
                    console.log(`Stockfish process exited with code ${code}`);
                    this.handleEngineClose(code);
                });

                this.engine.on('exit', (code) => {
                    console.log(`Stockfish process exited with code ${code}`);
                    this.handleEngineClose(code);
                });

                // Initialize the engine
                this.sendCommand('uci');
                this.sendCommand('isready');

                // Set a timeout for initialization
                setTimeout(() => {
                    if (!this.isReady) {
                        reject(new Error('Stockfish initialization timeout'));
                    }
                }, 10000);

            } catch (error) {
                reject(error);
            }
        });
    }

    handleEngineError(error) {
        console.error('❌ Stockfish engine error:', error.message);
        this.isReady = false;
        this.engine = null;
        
        // Try to restart the engine
        this.restartEngine();
    }

    handleEngineClose(code) {
        console.log(`🛑 Stockfish process closed with code ${code}`);
        this.isReady = false;
        this.engine = null;
        
        // Don't restart if we're intentionally shutting down
        if (!this.isShuttingDown) {
            this.restartEngine();
        }
    }

    async restartEngine() {
        if (this.retryCount >= this.maxRetries) {
            console.error('❌ Max retries reached, giving up on Stockfish engine');
            return;
        }

        this.retryCount++;
        console.log(`🔄 Attempting to restart Stockfish engine (attempt ${this.retryCount}/${this.maxRetries})`);
        
        try {
            await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second before restart
            await this.startEngine();
        } catch (error) {
            console.error(`❌ Failed to restart Stockfish engine (attempt ${this.retryCount}):`, error.message);
            if (this.retryCount < this.maxRetries) {
                // Try again
                setTimeout(() => this.restartEngine(), 2000);
            }
        }
    }

    sendCommand(command) {
        if (this.engine && this.engine.stdin && !this.engine.stdin.destroyed) {
            console.log(`📤 Sending command: ${command}`);
            this.engine.stdin.write(command + '\n');
        } else {
            console.error('❌ Cannot send command: engine not available or stdin destroyed');
            this.handleEngineError(new Error('Engine not available'));
        }
    }

    stopAnalysis() {
        if (this.engine && this.engine.stdin && !this.engine.stdin.destroyed) {
            console.log('🛑 Stopping analysis...');
            this.engine.stdin.write('stop\n');
        }
    }

    async executeCommand(command, timeout = 10000) {
        return new Promise((resolve, reject) => {
            if (!this.isReady) {
                console.log('⏳ Engine not ready, queuing command:', command);
                this.pendingCommands.push({ command, resolve, reject });
                return;
            }

            // Adaptive timeout based on command type and depth
            let adaptiveTimeout = timeout;
            if (command.startsWith('go depth') && config.performance.enableAdaptiveTimeouts) {
                const depthMatch = command.match(/go depth (\d+)/);
                if (depthMatch) {
                    const depth = parseInt(depthMatch[1]);
                    
                    // Use configured timeout based on depth
                    if (depth <= 5) {
                        adaptiveTimeout = config.timeouts.analysis.depth5;
                    } else if (depth <= 10) {
                        adaptiveTimeout = config.timeouts.analysis.depth10;
                    } else if (depth <= 15) {
                        adaptiveTimeout = config.timeouts.analysis.depth15;
                    } else if (depth <= 20) {
                        adaptiveTimeout = config.timeouts.analysis.depth20;
                    } else if (depth <= 25) {
                        adaptiveTimeout = config.timeouts.analysis.depth25;
                    } else if (depth <= 30) {
                        adaptiveTimeout = config.timeouts.analysis.depth30;
                    } else if (depth <= 35) {
                        adaptiveTimeout = config.timeouts.analysis.depth35;
                    } else if (depth <= 40) {
                        adaptiveTimeout = config.timeouts.analysis.depth40;
                    } else {
                        adaptiveTimeout = config.timeouts.analysis.max;
                    }
                    
                    // For very deep analysis, allow unlimited time if configured
                    if (depth >= 30 && config.performance.allowUnlimitedTime) {
                        console.log(`🔍 Deep analysis mode: depth ${depth} - allowing unlimited time for maximum accuracy`);
                        adaptiveTimeout = 0; // 0 means no timeout
                    } else {
                        console.log(`⏱️ Using adaptive timeout: ${adaptiveTimeout}ms for depth ${depth}`);
                    }
                }
            }

            const timer = adaptiveTimeout > 0 ? setTimeout(() => {
                console.error(`⏰ Command timeout: ${command} (${adaptiveTimeout}ms)`);
                // Stop the analysis if it's a go command and stop on timeout is enabled
                if (command.startsWith('go') && config.performance.enableStopOnTimeout) {
                    this.stopAnalysis();
                }
                reject(new Error('Command timeout'));
            }, adaptiveTimeout) : null;

            this.responses = [];
            this.sendCommand(command);
            
            // For go commands, wait for bestmove
            if (command.startsWith('go')) {
                let progressInterval = null;
                const startTime = Date.now();
                
                // Start progress indicator for long analysis
                if (adaptiveTimeout > 30000 || adaptiveTimeout === 0) { // 30+ seconds or unlimited
                    progressInterval = setInterval(() => {
                        const elapsed = Math.floor((Date.now() - startTime) / 1000);
                        console.log(`⏳ Analysis in progress... (${elapsed}s elapsed)`);
                    }, 10000); // Update every 10 seconds
                }
                
                const checkForBestmove = () => {
                    const bestmoveIndex = this.responses.findIndex(r => r.startsWith('bestmove'));
                    if (bestmoveIndex !== -1) {
                        if (timer) clearTimeout(timer);
                        if (progressInterval) clearInterval(progressInterval);
                        const totalTime = Math.floor((Date.now() - startTime) / 1000);
                        console.log(`✅ Analysis completed in ${totalTime}s`);
                        resolve([...this.responses]);
                    } else {
                        setTimeout(checkForBestmove, 10);
                    }
                };
                setTimeout(checkForBestmove, 10);
            } else {
                // For other commands, resolve immediately
                setTimeout(() => {
                    if (timer) clearTimeout(timer);
                    resolve([...this.responses]);
                }, 100);
            }
        });
    }

    processPendingCommands() {
        while (this.pendingCommands.length > 0) {
            const { command, resolve, reject } = this.pendingCommands.shift();
            this.executeCommand(command).then(resolve).catch(reject);
        }
    }

    async getTopMoves(fen, depth = 15, numMoves = 5) {
        try {
            // Ensure engine is ready
            if (!this.isReady) {
                await this.initialize();
            }

            // Set position
            await this.executeCommand(`position fen ${fen}`);
            
            // Set multipv to get multiple top moves
            await this.executeCommand(`setoption name MultiPV value ${numMoves}`);
            
            // Try analysis with fallback depths
            const depthsToTry = [];
            if (config.performance.enableFallbackStrategy) {
                depthsToTry.push(depth);
                for (let i = 1; i < config.fallback.maxFallbackAttempts; i++) {
                    const fallbackDepth = Math.max(
                        config.fallback.minFallbackDepth, 
                        depth - (i * config.fallback.depthReduction)
                    );
                    if (fallbackDepth < depth) {
                        depthsToTry.push(fallbackDepth);
                    }
                }
            } else {
                depthsToTry.push(depth);
            }
            
            for (let i = 0; i < depthsToTry.length; i++) {
                const currentDepth = depthsToTry[i];
                try {
                    console.log(`🔍 Attempting analysis at depth ${currentDepth}...`);
                    
                    // Start analysis
                    const responses = await this.executeCommand(`go depth ${currentDepth}`);
                    
                    // Parse the responses to extract top moves
                    const result = this.parseTopMoves(responses);
                    
                    if (result.success && result.moves.length > 0) {
                        console.log(`✅ Analysis successful at depth ${currentDepth}`);
                        return result;
                    }
                } catch (error) {
                    console.warn(`⚠️ Analysis failed at depth ${currentDepth}: ${error.message}`);
                    if (i === depthsToTry.length - 1) {
                        // Last attempt failed, throw the error
                        throw error;
                    }
                    // Continue to next depth
                }
            }
            
            return { success: false, error: 'All depth attempts failed' };
            
        } catch (error) {
            console.error('Error getting top moves:', error);
            return { success: false, error: error.message };
        }
    }

    parseTopMoves(responses) {
        const moves = [];
        const moveMap = new Map();
        
        for (const response of responses) {
            // Parse multipv info with more flexible regex
            const multipvMatch = response.match(/info.*depth (\d+).*multipv (\d+).*score (cp|mate) (-?\d+).*pv (.+)/);
            
            if (multipvMatch) {
                const [, depth, pv, scoreType, scoreValue, pvMoves] = multipvMatch;
                const rank = parseInt(pv);
                
                const move = {
                    rank: rank,
                    depth: parseInt(depth),
                    score: {
                        type: scoreType,
                        value: parseInt(scoreValue)
                    },
                    moves: this.parsePvMoves(pvMoves)
                };
                
                moveMap.set(rank, move);
            }
            
            // Parse bestmove
            const bestmoveMatch = response.match(/bestmove ([a-h][1-8][a-h][1-8])(?: ponder ([a-h][1-8][a-h][1-8]))?/);
            if (bestmoveMatch) {
                // Add bestmove to the first move if available
                if (moveMap.size > 0) {
                    const firstMove = moveMap.get(1);
                    if (firstMove) {
                        firstMove.bestmove = bestmoveMatch[1];
                        firstMove.ponder = bestmoveMatch[2] || null;
                    }
                }
            }
        }
        
        // Convert map to sorted array
        const sortedMoves = Array.from(moveMap.values()).sort((a, b) => a.rank - b.rank);
        
        return {
            success: true,
            moves: sortedMoves
        };
    }

    parsePvMoves(pvString) {
        const moves = pvString.split(' ');
        return moves.map(move => {
            if (move.length === 4) {
                return {
                    from: move.substring(0, 2),
                    to: move.substring(2, 4)
                };
            }
            return null;
        }).filter(move => move !== null);
    }

    formatEvaluation(score) {
        if (score.type === 'mate') {
            if (score.value > 0) {
                return `Mate in ${score.value}`;
            } else {
                return `Mate in ${Math.abs(score.value)}`;
            }
        } else {
            const pawns = score.value / 100;
            if (score.value > 0) {
                return `+${pawns.toFixed(2)}`;
            } else if (score.value < 0) {
                return `${pawns.toFixed(2)}`;
            } else {
                return '0.00';
            }
        }
    }

    displayTopMoves(result) {
        if (!result.success) {
            console.log(`❌ Error: ${result.error}`);
            return;
        }

        console.log('\n📊 Stockfish Top Moves Analysis:');
        console.log('='.repeat(50));
        
        result.moves.forEach((move, index) => {
            console.log(`\n${index + 1}. ${move.moves[0]?.from || 'N/A'} → ${move.moves[0]?.to || 'N/A'}`);
            console.log(`   📈 Evaluation: ${this.formatEvaluation(move.score)}`);
            console.log(`   🔍 Depth: ${move.depth}`);
            
            if (move.ponder) {
                console.log(`   🤔 Ponder: ${move.ponder.substring(0, 2)} → ${move.ponder.substring(2, 4)}`);
            }
            
            if (move.moves.length > 1) {
                console.log(`   🔄 Continuation: ${move.moves.slice(1, 4).map(m => `${m.from}→${m.to}`).join(' ')}`);
            }
        });
        
        console.log('='.repeat(50));
    }

    async close() {
        console.log('🛑 Closing Stockfish engine...');
        this.isShuttingDown = true; // Set flag to prevent restarts
        
        try {
            if (this.engine) {
                // Send quit command
                this.sendCommand('quit');
                
                // Wait a bit for graceful shutdown
                await new Promise(resolve => setTimeout(resolve, 500));
                
                // Force kill if still running
                if (this.engine && !this.engine.killed) {
                    this.engine.kill('SIGTERM');
                    
                    // Wait a bit more
                    await new Promise(resolve => setTimeout(resolve, 500));
                    
                    // Force kill if still running
                    if (this.engine && !this.engine.killed) {
                        this.engine.kill('SIGKILL');
                    }
                }
            }
        } catch (error) {
            console.error('❌ Error during engine shutdown:', error.message);
        } finally {
            this.isReady = false;
            this.engine = null;
            this.responses = [];
            this.pendingCommands = [];
            this.currentCallback = null;
            console.log('✅ Stockfish engine closed');
        }
    }
}

module.exports = StockfishEngine; 