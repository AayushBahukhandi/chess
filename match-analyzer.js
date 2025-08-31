const StockfishEnhanced = require('./stockfish-enhanced');

class MatchAnalyzer {
    constructor() {
        this.stockfish = new StockfishEnhanced();
        this.initialized = false;
        
        // Accuracy thresholds (similar to Lichess)
        this.accuracyThresholds = {
            excellent: 50,  // ±50 centipawns = book move
            good: 100,      // ±100 centipawns = accurate move
            average: 200,   // ±200 centipawns = good move
            poor: 300,      // ±300 centipawns = inaccurate move
            veryPoor: 500   // ±500 centipawns = mistake
        };
        
        // Move classification weights for accuracy calculation
        this.moveWeights = {
            book: 1.0,      // Full points for book moves
            accurate: 0.95, // 95% accuracy
            good: 0.85,     // 85% accuracy
            inaccurate: 0.6, // 60% accuracy
            mistake: 0.3,   // 30% accuracy
            blunder: 0.1    // 10% accuracy
        };
    }

    async initialize() {
        if (!this.initialized) {
            await this.stockfish.initialize();
            this.initialized = true;
        }
    }

    /**
     * Analyze an entire game for accuracy
     * @param {Array} moves - Array of moves in format ['e2e4', 'e7e5', ...]
     * @param {string} initialFen - Starting position FEN (default: standard chess)
     * @param {number} depth - Analysis depth for each position
     * @returns {Object} Complete game analysis
     */
    async analyzeGame(moves, initialFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depth = 15) {
        await this.initialize();
        
        const analysis = {
            moves: [],
            summary: {
                whiteAccuracy: 0,
                blackAccuracy: 0,
                averageAccuracy: 0,
                totalMoves: moves.length,
                whiteMoves: 0,
                blackMoves: 0,
                bestMoves: 0,
                mistakes: 0,
                blunders: 0,
                averageCentipawnLoss: 0
            },
            gamePhase: {
                opening: [],
                middlegame: [],
                endgame: []
            }
        };

        let currentFen = initialFen;
        let totalCentipawnLoss = 0;
        let moveNumber = 1;

        for (let i = 0; i < moves.length; i++) {
            const move = moves[i];
            const isWhiteMove = i % 2 === 0;
            
            // Analyze position before the move
            const positionAnalysis = await this.stockfish.analyzePosition(currentFen, depth);
            
            if (!positionAnalysis.success) {
                console.warn(`Failed to analyze position at move ${i + 1}`);
                continue;
            }

            // Analyze the specific played move
            const playedMoveAnalysis = await this.analyzeSpecificMove(currentFen, move, depth);
            
            // Calculate move accuracy
            const moveAccuracy = this.calculateMoveAccuracy(playedMoveAnalysis, positionAnalysis.moves[0]);
            
            // Determine game phase
            const gamePhase = this.determineGamePhase(currentFen, moveNumber);
            
            const moveAnalysis = {
                moveNumber: Math.ceil((i + 1) / 2),
                move: move,
                player: isWhiteMove ? 'white' : 'black',
                fen: currentFen,
                playedMove: playedMoveAnalysis,
                bestMove: positionAnalysis.moves[0],
                accuracy: moveAccuracy,
                centipawnLoss: playedMoveAnalysis ? 
                    (positionAnalysis.moves[0].score.value - playedMoveAnalysis.score.value) : 0,
                classification: playedMoveAnalysis ? playedMoveAnalysis.classification : 'unknown',
                gamePhase: gamePhase,
                evaluation: positionAnalysis.moves[0].score
            };

            analysis.moves.push(moveAnalysis);
            
            // Update summary statistics
            if (isWhiteMove) {
                analysis.summary.whiteMoves++;
                analysis.summary.whiteAccuracy += moveAccuracy;
            } else {
                analysis.summary.blackMoves++;
                analysis.summary.blackAccuracy += moveAccuracy;
            }

            if (playedMoveAnalysis && playedMoveAnalysis.classification === 'book') {
                analysis.summary.bestMoves++;
            }
            if (playedMoveAnalysis && playedMoveAnalysis.classification === 'mistake') {
                analysis.summary.mistakes++;
            }
            if (playedMoveAnalysis && playedMoveAnalysis.classification === 'blunder') {
                analysis.summary.blunders++;
            }

            totalCentipawnLoss += moveAnalysis.centipawnLoss;

            // Add to game phase arrays
            analysis.gamePhase[gamePhase].push(moveAnalysis);

            // Update FEN for next move
            currentFen = this.makeMoveOnFen(currentFen, move);
            moveNumber++;
        }

        // Calculate final summary statistics
        analysis.summary.whiteAccuracy = analysis.summary.whiteMoves > 0 ? 
            analysis.summary.whiteAccuracy / analysis.summary.whiteMoves : 0;
        analysis.summary.blackAccuracy = analysis.summary.blackMoves > 0 ? 
            analysis.summary.blackAccuracy / analysis.summary.blackMoves : 0;
        analysis.summary.averageAccuracy = (analysis.summary.whiteAccuracy + analysis.summary.blackAccuracy) / 2;
        analysis.summary.averageCentipawnLoss = moves.length > 0 ? totalCentipawnLoss / moves.length : 0;

        return analysis;
    }

    /**
     * Analyze a specific move in a position
     */
    async analyzeSpecificMove(fen, move, depth) {
        try {
            // Get analysis with more moves to increase chance of finding the played move
            const analysis = await this.stockfish.analyzePosition(fen, depth, 20);
            
            if (analysis.success) {
                // Try to find the exact move
                const found = analysis.moves.find(m => m.move === move);
                if (found) {
                    return found;
                }
                
                // If not found in top moves, we need to evaluate it specifically
                // For now, we'll estimate based on the best move's evaluation
                const bestMove = analysis.moves[0];
                const estimatedScore = bestMove.score.value - 200; // Assume it's worse than best
                
                return {
                    move: move,
                    score: { 
                        value: estimatedScore, 
                        formatted: this.formatScore(estimatedScore) 
                    },
                    classification: this.getMoveClassification(bestMove.score.value - estimatedScore),
                    accuracy: 60 // Default accuracy for moves not in top analysis
                };
            }
        } catch (error) {
            console.warn(`Failed to analyze specific move ${move}:`, error);
        }
        
        // Fallback
        return {
            move: move,
            score: { value: 0, formatted: '0.0' },
            classification: 'unknown',
            accuracy: 50
        };
    }

    /**
     * Format score for display
     */
    formatScore(score) {
        if (Math.abs(score) < 100) {
            return score === 0 ? '0.0' : (score / 100).toFixed(1);
        } else {
            return score > 0 ? `+${(score / 100).toFixed(1)}` : `${(score / 100).toFixed(1)}`;
        }
    }

    /**
     * Get move classification based on centipawn difference
     */
    getMoveClassification(difference) {
        const absDiff = Math.abs(difference);
        
        if (absDiff <= 50) {
            return 'book';
        } else if (absDiff <= 100) {
            return 'accurate';
        } else if (absDiff <= 200) {
            return 'good';
        } else if (absDiff <= 300) {
            return 'inaccurate';
        } else if (absDiff <= 500) {
            return 'mistake';
        } else {
            return 'blunder';
        }
    }

    /**
     * Calculate move accuracy based on classification
     */
    calculateMoveAccuracy(playedMove, bestMove) {
        if (!playedMove) return 0;
        
        // If it's the best move, 100% accuracy
        if (playedMove.move === bestMove.move) {
            return 100;
        }

        // Use classification-based accuracy
        const classification = playedMove.classification;
        return this.moveWeights[classification] * 100;
    }

    /**
     * Determine game phase based on position
     */
    determineGamePhase(fen, moveNumber) {
        const position = fen.split(' ')[0];
        const pieceCount = this.countPieces(position);
        
        if (moveNumber <= 10) {
            return 'opening';
        } else if (pieceCount > 12) {
            return 'middlegame';
        } else {
            return 'endgame';
        }
    }

    /**
     * Count pieces on the board
     */
    countPieces(position) {
        let count = 0;
        for (let char of position) {
            if (char.match(/[rnbqkpRNBQKP]/)) {
                count++;
            }
        }
        return count;
    }

    /**
     * Make a move on a FEN position (simplified)
     */
    makeMoveOnFen(fen, move) {
        // This is a simplified implementation
        // In a real implementation, you'd need to properly update the FEN
        // For now, we'll use the Chess class to make the move
        const Chess = require('./chess');
        const chess = new Chess();
        chess.setCustomPosition(fen);
        chess.makeMove(move);
        return chess.generateFEN();
    }

    /**
     * Generate a detailed analysis report
     */
    generateReport(analysis) {
        const report = {
            title: 'Chess Game Analysis Report',
            summary: this.formatSummary(analysis.summary),
            phases: this.formatPhases(analysis.gamePhase),
            moves: this.formatMoves(analysis.moves),
            recommendations: this.generateRecommendations(analysis)
        };

        return report;
    }

    /**
     * Format summary statistics
     */
    formatSummary(summary) {
        return {
            overall: {
                averageAccuracy: `${summary.averageAccuracy.toFixed(1)}%`,
                totalMoves: summary.totalMoves,
                averageCentipawnLoss: summary.averageCentipawnLoss.toFixed(0)
            },
            white: {
                accuracy: `${summary.whiteAccuracy.toFixed(1)}%`,
                moves: summary.whiteMoves
            },
            black: {
                accuracy: `${summary.blackAccuracy.toFixed(1)}%`,
                moves: summary.blackMoves
            },
            quality: {
                bestMoves: summary.bestMoves,
                mistakes: summary.mistakes,
                blunders: summary.blunders
            }
        };
    }

    /**
     * Format game phases analysis
     */
    formatPhases(phases) {
        const result = {};
        
        for (const [phase, moves] of Object.entries(phases)) {
            if (moves.length === 0) continue;
            
            const whiteMoves = moves.filter(m => m.player === 'white');
            const blackMoves = moves.filter(m => m.player === 'black');
            
            const whiteAccuracy = whiteMoves.length > 0 ? 
                whiteMoves.reduce((sum, m) => sum + m.accuracy, 0) / whiteMoves.length : 0;
            const blackAccuracy = blackMoves.length > 0 ? 
                blackMoves.reduce((sum, m) => sum + m.accuracy, 0) / blackMoves.length : 0;
            
            result[phase] = {
                moves: moves.length,
                whiteAccuracy: `${whiteAccuracy.toFixed(1)}%`,
                blackAccuracy: `${blackAccuracy.toFixed(1)}%`,
                averageAccuracy: `${((whiteAccuracy + blackAccuracy) / 2).toFixed(1)}%`
            };
        }
        
        return result;
    }

    /**
     * Format moves analysis
     */
    formatMoves(moves) {
        return moves.map(move => ({
            moveNumber: move.moveNumber,
            move: move.move,
            player: move.player,
            accuracy: `${move.accuracy.toFixed(1)}%`,
            classification: move.classification,
            centipawnLoss: move.centipawnLoss.toFixed(0),
            gamePhase: move.gamePhase,
            evaluation: move.evaluation
        }));
    }

    /**
     * Generate recommendations based on analysis
     */
    generateRecommendations(analysis) {
        const recommendations = [];
        
        // Overall performance
        if (analysis.summary.averageAccuracy >= 90) {
            recommendations.push("Excellent game! Both players showed strong play.");
        } else if (analysis.summary.averageAccuracy >= 80) {
            recommendations.push("Good game with solid play from both sides.");
        } else if (analysis.summary.averageAccuracy >= 70) {
            recommendations.push("Decent game with room for improvement.");
        } else {
            recommendations.push("Consider reviewing basic tactics and strategy.");
        }

        // Phase-specific recommendations
        const phases = analysis.gamePhase;
        if (phases.opening.length > 0) {
            const openingAccuracy = phases.opening.reduce((sum, m) => sum + m.accuracy, 0) / phases.opening.length;
            if (openingAccuracy < 70) {
                recommendations.push("Work on opening theory and principles.");
            }
        }

        if (phases.middlegame.length > 0) {
            const middlegameAccuracy = phases.middlegame.reduce((sum, m) => sum + m.accuracy, 0) / phases.middlegame.length;
            if (middlegameAccuracy < 70) {
                recommendations.push("Focus on tactical training and positional understanding.");
            }
        }

        if (phases.endgame.length > 0) {
            const endgameAccuracy = phases.endgame.reduce((sum, m) => sum + m.accuracy, 0) / phases.endgame.length;
            if (endgameAccuracy < 70) {
                recommendations.push("Study endgame theory and practice basic endgames.");
            }
        }

        // Blunder analysis
        if (analysis.summary.blunders > 0) {
            recommendations.push(`Avoid ${analysis.summary.blunders} blunder(s) - focus on tactical awareness.`);
        }

        return recommendations;
    }

    /**
     * Display analysis in console
     */
    displayAnalysis(analysis) {
        console.log('\n' + '='.repeat(60));
        console.log('🎯 CHESS GAME ANALYSIS REPORT');
        console.log('='.repeat(60));

        // Summary
        console.log('\n📊 SUMMARY:');
        console.log(`Overall Accuracy: ${analysis.summary.averageAccuracy.toFixed(1)}%`);
        console.log(`White Accuracy: ${analysis.summary.whiteAccuracy.toFixed(1)}%`);
        console.log(`Black Accuracy: ${analysis.summary.blackAccuracy.toFixed(1)}%`);
        console.log(`Total Moves: ${analysis.summary.totalMoves}`);
        console.log(`Best Moves: ${analysis.summary.bestMoves}`);
        console.log(`Mistakes: ${analysis.summary.mistakes}`);
        console.log(`Blunders: ${analysis.summary.blunders}`);

        // Game phases
        console.log('\n🎮 GAME PHASES:');
        for (const [phase, moves] of Object.entries(analysis.gamePhase)) {
            if (moves.length > 0) {
                const accuracy = moves.reduce((sum, m) => sum + m.accuracy, 0) / moves.length;
                console.log(`${phase.charAt(0).toUpperCase() + phase.slice(1)}: ${accuracy.toFixed(1)}% (${moves.length} moves)`);
            }
        }

        // Move-by-move analysis
        console.log('\n📝 MOVE ANALYSIS:');
        analysis.moves.forEach(move => {
            const emoji = this.stockfish.getClassificationEmoji(move.classification);
            console.log(`${move.moveNumber}. ${move.move} (${move.player}) - ${emoji} ${move.accuracy.toFixed(1)}%`);
        });

        // Recommendations
        console.log('\n💡 RECOMMENDATIONS:');
        const recommendations = this.generateRecommendations(analysis);
        recommendations.forEach(rec => console.log(`• ${rec}`));

        console.log('\n' + '='.repeat(60));
    }

    /**
     * Export analysis to JSON
     */
    exportAnalysis(analysis, filename = 'game-analysis.json') {
        const fs = require('fs');
        const data = JSON.stringify(analysis, null, 2);
        fs.writeFileSync(filename, data);
        console.log(`Analysis exported to ${filename}`);
    }

    /**
     * Close the engine
     */
    async close() {
        await this.stockfish.close();
    }
}

module.exports = MatchAnalyzer; 