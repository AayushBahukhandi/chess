const axios = require('axios');
const StockfishEngine = require('./stockfish-engine');

class StockfishHybrid {
    constructor(options = {}) {
        this.useLocalEngine = options.useLocalEngine !== false; // Default to true
        this.apiURL = options.apiURL || 'https://stockfish.online/api/s/v2.php';
        this.localEngine = null;
        this.engineInitialized = false;
    }

    async initialize() {
        if (this.useLocalEngine) {
            try {
                this.localEngine = new StockfishEngine();
                await this.localEngine.initialize();
                this.engineInitialized = true;
                console.log('✅ Local Stockfish engine initialized');
                return true;
            } catch (error) {
                console.log('⚠️  Local Stockfish engine failed, falling back to API');
                this.useLocalEngine = false;
                return false;
            }
        }
        return false;
    }

    async getTopMoves(fen, depth = 15, numMoves = 5) {
        if (this.engineInitialized && this.useLocalEngine) {
            return await this.getTopMovesLocal(fen, depth, numMoves);
        } else {
            return await this.getTopMovesAPI(fen, depth, numMoves);
        }
    }

    async getTopMovesLocal(fen, depth = 15, numMoves = 5) {
        try {
            return await this.localEngine.getTopMoves(fen, depth, numMoves);
        } catch (error) {
            console.log('⚠️  Local engine failed, trying API fallback');
            return await this.getTopMovesAPI(fen, depth, numMoves);
        }
    }

    async getTopMovesAPI(fen, depth = 15, numMoves = 5) {
        try {
            // Note: The API only returns the best move, so we'll simulate multiple moves
            const params = new URLSearchParams({
                fen: fen,
                depth: depth.toString()
            });

            const response = await axios.get(`${this.apiURL}?${params}`);
            
            if (response.data.success) {
                // Convert API response to match local engine format
                const bestMove = this.parseBestMove(response.data.bestmove);
                const continuation = this.parseContinuation(response.data.continuation);
                
                return {
                    success: true,
                    moves: [{
                        rank: 1,
                        depth: depth,
                        score: {
                            type: response.data.mate ? 'mate' : 'cp',
                            value: response.data.mate || response.data.evaluation * 100
                        },
                        moves: continuation,
                        bestmove: bestMove,
                        ponder: this.extractPonder(response.data.bestmove)
                    }],
                    note: 'API only provides best move - consider using local engine for multiple moves'
                };
            } else {
                return {
                    success: false,
                    error: response.data.error || 'Unknown error'
                };
            }
        } catch (error) {
            return {
                success: false,
                error: error.message || 'Network error'
            };
        }
    }

    // Parse the bestmove string to get the actual move
    parseBestMove(bestmoveString) {
        const match = bestmoveString.match(/bestmove\s+([a-h][1-8][a-h][1-8])/);
        if (match) {
            return match[1];
        }
        return null;
    }

    // Extract ponder move from bestmove string
    extractPonder(bestmoveString) {
        const match = bestmoveString.match(/ponder\s+([a-h][1-8][a-h][1-8])/);
        if (match) {
            return match[1];
        }
        return null;
    }

    // Parse continuation moves
    parseContinuation(continuationString) {
        const moves = continuationString.split(' ');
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

    // Format evaluation for display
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

    // Display analysis results
    displayTopMoves(result) {
        if (!result.success) {
            console.log(`❌ Error: ${result.error}`);
            return;
        }

        console.log('\n📊 Stockfish Analysis:');
        console.log('='.repeat(50));
        
        if (result.note) {
            console.log(`ℹ️  ${result.note}`);
        }
        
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
        if (this.localEngine) {
            await this.localEngine.close();
        }
    }
}

module.exports = StockfishHybrid; 