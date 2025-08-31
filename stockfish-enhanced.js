const StockfishHybrid = require('./stockfish-hybrid');

class StockfishEnhanced {
    constructor() {
        this.stockfish = new StockfishHybrid({ useLocalEngine: true });
        this.initialized = false;
        
        // Move classification thresholds (in centipawns)
        this.classifications = {
            book: 50,        // ±50 centipawns = book move
            accurate: 100,   // ±100 centipawns = accurate move
            good: 200,       // ±200 centipawns = good move
            inaccurate: 300, // ±300 centipawns = inaccurate move
            mistake: 500,    // ±500 centipawns = mistake
            blunder: 1000    // ±1000+ centipawns = blunder
        };
    }

    async initialize() {
        if (!this.initialized) {
            await this.stockfish.initialize();
            this.initialized = true;
        }
    }

    async analyzePosition(fen, depth = 15, numMoves = 5) {
        await this.initialize();
        
        const result = await this.stockfish.getTopMoves(fen, depth, numMoves);
        
        if (result.success) {
            return this.classifyMoves(result);
        }
        
        return result;
    }

    classifyMoves(result) {
        if (!result.success || result.moves.length === 0) {
            return result;
        }

        const bestMove = result.moves[0];
        const bestEvaluation = bestMove.score.value;
        
        // Classify each move
        result.moves.forEach((move, index) => {
            const evaluation = move.score.value;
            const difference = bestEvaluation - evaluation;
            
            move.classification = this.getMoveClassification(difference);
            move.evaluationDifference = difference;
        });

        return result;
    }

    getMoveClassification(difference) {
        const absDiff = Math.abs(difference);
        
        if (absDiff <= this.classifications.book) {
            return 'book';
        } else if (absDiff <= this.classifications.accurate) {
            return 'accurate';
        } else if (absDiff <= this.classifications.good) {
            return 'good';
        } else if (absDiff <= this.classifications.inaccurate) {
            return 'inaccurate';
        } else if (absDiff <= this.classifications.mistake) {
            return 'mistake';
        } else {
            return 'blunder';
        }
    }

    getClassificationEmoji(classification) {
        const emojis = {
            book: '📚',
            accurate: '✅',
            good: '👍',
            inaccurate: '⚠️',
            mistake: '❌',
            blunder: '💥'
        };
        return emojis[classification] || '❓';
    }

    getClassificationColor(classification) {
        const colors = {
            book: '\x1b[36m',      // Cyan
            accurate: '\x1b[32m',   // Green
            good: '\x1b[34m',       // Blue
            inaccurate: '\x1b[33m', // Yellow
            mistake: '\x1b[35m',    // Magenta
            blunder: '\x1b[31m'     // Red
        };
        return colors[classification] || '\x1b[37m'; // White
    }

    formatEvaluation(score) {
        return this.stockfish.formatEvaluation(score);
    }

    displayAnalysis(result) {
        if (!result.success) {
            console.log(`❌ Error: ${result.error}`);
            return;
        }

        console.log('\n📊 Stockfish Enhanced Analysis:');
        console.log('='.repeat(60));
        
        if (result.note) {
            console.log(`ℹ️  ${result.note}`);
        }
        
        result.moves.forEach((move, index) => {
            const firstMove = move.moves[0];
            const evalText = this.formatEvaluation(move.score);
            const emoji = this.getClassificationEmoji(move.classification);
            const color = this.getClassificationColor(move.classification);
            const resetColor = '\x1b[0m';
            
            console.log(`\n${index + 1}. ${firstMove.from} → ${firstMove.to}`);
            console.log(`   📈 Evaluation: ${evalText}`);
            console.log(`   ${emoji} ${color}${move.classification.toUpperCase()}${resetColor}`);
            
            if (index > 0) {
                const diffText = move.evaluationDifference > 0 ? 
                    `+${(move.evaluationDifference / 100).toFixed(2)}` : 
                    `${(move.evaluationDifference / 100).toFixed(2)}`;
                console.log(`   📊 Difference from best: ${diffText} pawns`);
            }
            
            console.log(`   🔍 Depth: ${move.depth}`);
            
            if (move.ponder) {
                console.log(`   🤔 Ponder: ${move.ponder.substring(0, 2)} → ${move.ponder.substring(2, 4)}`);
            }
            
            if (move.moves.length > 1) {
                console.log(`   🔄 Continuation: ${move.moves.slice(1, 4).map(m => `${m.from}→${m.to}`).join(' ')}`);
            }
        });
        
        console.log('='.repeat(60));
    }

    // Get the best move with classification
    getBestMove(result) {
        if (!result.success || result.moves.length === 0) {
            return null;
        }
        
        return {
            move: result.moves[0].moves[0],
            evaluation: result.moves[0].score,
            classification: result.moves[0].classification,
            ponder: result.moves[0].ponder
        };
    }

    // Check if a specific move is good/bad
    evaluateMove(result, moveString) {
        if (!result.success || result.moves.length === 0) {
            return null;
        }
        
        // Find the move in the results
        const move = result.moves.find(m => 
            m.moves[0].from + m.moves[0].to === moveString ||
            m.bestmove === moveString
        );
        
        if (!move) {
            return {
                found: false,
                message: 'Move not found in top moves'
            };
        }
        
        const bestMove = result.moves[0];
        const rank = result.moves.indexOf(move) + 1;
        
        return {
            found: true,
            rank: rank,
            evaluation: move.score,
            classification: move.classification,
            difference: bestMove.score.value - move.score.value,
            isBest: rank === 1,
            message: this.getMoveMessage(move, rank, bestMove.score.value - move.score.value)
        };
    }

    getMoveMessage(move, rank, difference) {
        const absDiff = Math.abs(difference);
        const diffPawns = (absDiff / 100).toFixed(2);
        
        if (rank === 1) {
            return `Best move! ${this.formatEvaluation(move.score)}`;
        }
        
        if (move.classification === 'book') {
            return `Book move (${diffPawns} pawns worse than best)`;
        } else if (move.classification === 'accurate') {
            return `Accurate move (${diffPawns} pawns worse than best)`;
        } else if (move.classification === 'good') {
            return `Good move (${diffPawns} pawns worse than best)`;
        } else if (move.classification === 'inaccurate') {
            return `Inaccurate move (${diffPawns} pawns worse than best)`;
        } else if (move.classification === 'mistake') {
            return `Mistake (${diffPawns} pawns worse than best)`;
        } else {
            return `Blunder (${diffPawns} pawns worse than best)`;
        }
    }

    // Legacy compatibility methods
    async getBestMove(fen, depth = 15) {
        const result = await this.analyzePosition(fen, depth, 1);
        if (result.success) {
            const bestMove = result.moves[0];
            return {
                success: true,
                evaluation: bestMove.score.value / 100,
                mate: bestMove.score.type === 'mate' ? bestMove.score.value : null,
                bestmove: `bestmove ${bestMove.bestmove}${bestMove.ponder ? ` ponder ${bestMove.ponder}` : ''}`,
                continuation: bestMove.moves.map(m => m.from + m.to).join(' '),
                classification: bestMove.classification
            };
        }
        return result;
    }

    async validateMove(fen, move) {
        await this.initialize();
        return await this.stockfish.localEngine?.validateMove(fen, move) || null;
    }

    async getLegalMoves(fen) {
        await this.initialize();
        return await this.stockfish.localEngine?.getLegalMoves(fen) || [];
    }

    async close() {
        await this.stockfish.close();
    }
}

module.exports = StockfishEnhanced; 