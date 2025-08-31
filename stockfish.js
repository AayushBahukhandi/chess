const axios = require('axios');

class StockfishAPI {
    constructor() {
        this.baseURL = 'https://stockfish.online/api/s/v2.php';
    }

    async getBestMove(fen, depth = 15) {
        try {
            const params = new URLSearchParams({
                fen: fen,
                depth: depth.toString()
            });

            const response = await axios.get(`${this.baseURL}?${params}`);
            
            if (response.data.success) {
                return {
                    success: true,
                    evaluation: response.data.evaluation,
                    mate: response.data.mate,
                    bestmove: response.data.bestmove,
                    continuation: response.data.continuation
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
        // Format: "bestmove b7b6 ponder a1e1"
        const match = bestmoveString.match(/bestmove\s+([a-h][1-8][a-h][1-8])/);
        if (match) {
            return match[1];
        }
        return null;
    }

    // Parse continuation moves
    parseContinuation(continuationString) {
        // Format: "b7b6 a1e1 f6e4 g5e7 d8e7 c3c4 e7d6 c4d5 e4d2 f3d2 c6d5"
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

    // Validate if a move is legal using Stockfish
    async validateMove(fen, move) {
        try {
            // Get all legal moves from Stockfish
            const params = new URLSearchParams({
                fen: fen,
                depth: 1
            });

            const response = await axios.get(`${this.baseURL}?${params}`);
            
            if (response.data.success && response.data.continuation) {
                // Parse all legal moves from the continuation
                const legalMoves = this.parseContinuation(response.data.continuation);
                const moveString = move.substring(0, 2) + move.substring(2, 4);
                
                // Check if the move is in the legal moves list
                return legalMoves.some(legalMove => 
                    legalMove.from + legalMove.to === moveString
                );
            }
            
            return false;
        } catch (error) {
            console.log(`⚠️  Stockfish validation failed: ${error.message}`);
            return null; // Return null to indicate validation couldn't be performed
        }
    }

    // Get all legal moves from Stockfish
    async getLegalMoves(fen) {
        try {
            const params = new URLSearchParams({
                fen: fen,
                depth: 1
            });

            const response = await axios.get(`${this.baseURL}?${params}`);
            
            if (response.data.success && response.data.continuation) {
                const legalMoves = this.parseContinuation(response.data.continuation);
                return legalMoves.map(move => move.from + move.to);
            }
            
            return [];
        } catch (error) {
            console.log(`⚠️  Failed to get legal moves from Stockfish: ${error.message}`);
            return [];
        }
    }

    // Format evaluation for display
    formatEvaluation(evaluation) {
        if (evaluation === null) return 'N/A';
        
        const absEval = Math.abs(evaluation);
        const pawns = absEval / 100;
        
        if (evaluation > 0) {
            return `+${pawns.toFixed(2)} (White advantage)`;
        } else if (evaluation < 0) {
            return `-${pawns.toFixed(2)} (Black advantage)`;
        } else {
            return '0.00 (Equal position)';
        }
    }

    // Display analysis results in a nice format
    displayAnalysis(result) {
        if (!result.success) {
            console.log(`❌ Error: ${result.error}`);
            return;
        }

        console.log('\n📊 Stockfish Analysis:');
        console.log('='.repeat(40));
        
        // Evaluation
        console.log(`📈 Evaluation: ${this.formatEvaluation(result.evaluation)}`);
        
        // Mate sequence
        if (result.mate !== null) {
            console.log(`♔ Mate in ${Math.abs(result.mate)} moves`);
        }
        
        // Best move
        const bestMove = this.parseBestMove(result.bestmove);
        if (bestMove) {
            console.log(`🎯 Best move: ${bestMove.substring(0, 2)} → ${bestMove.substring(2, 4)}`);
        }
        
        // Continuation
        if (result.continuation) {
            const continuation = this.parseContinuation(result.continuation);
            console.log('\n🔄 Continuation:');
            continuation.slice(0, 6).forEach((move, index) => {
                console.log(`   ${index + 1}. ${move.from} → ${move.to}`);
            });
        }
        
        console.log('='.repeat(40));
    }
}

module.exports = StockfishAPI; 