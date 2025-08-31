const StockfishEngine = require('./stockfish-engine.js');
const Chess = require('./chess.js');

class StockfishPGNAnalyzer {
    constructor() {
        this.stockfish = new StockfishEngine();
        this.isInitialized = false;
    }

    async initialize() {
        if (!this.isInitialized) {
            await this.stockfish.initialize();
            this.isInitialized = true;
        }
    }

    /**
     * Parse PGN string and extract moves
     * @param {string} pgn - PGN string
     * @returns {Object} - Parsed game data
     */
    parsePGN(pgn) {
        const game = {
            headers: {},
            moves: [],
            result: '*'
        };

        // Parse headers
        const headerRegex = /\[([^\]]+)\s+"([^"]*)"\]/g;
        let match;
        while ((match = headerRegex.exec(pgn)) !== null) {
            game.headers[match[1]] = match[2];
        }

        // Extract moves
        let cleanPGN = pgn.replace(/\[.*?\]/g, ''); // Remove headers
        cleanPGN = cleanPGN.replace(/\{.*?\}/g, ''); // Remove comments
        cleanPGN = cleanPGN.replace(/\(.*?\)/g, ''); // Remove variations
        
        // Extract move numbers and moves
        const moveRegex = /\d+\.\s*([^\s]+)(?:\s+([^\s]+))?/g;
        
        while ((match = moveRegex.exec(cleanPGN)) !== null) {
            if (match[1]) game.moves.push(match[1]);
            if (match[2]) game.moves.push(match[2]);
        }

        // Extract result
        const resultMatch = cleanPGN.match(/(1-0|0-1|1\/2-1\/2|\*)$/);
        if (resultMatch) {
            game.result = resultMatch[1];
        }

        return game;
    }

    /**
     * Convert SAN move to coordinate notation
     * @param {string} san - Standard Algebraic Notation move
     * @param {Chess} chess - Chess instance with current position
     * @returns {string|null} - Coordinate notation (e2e4) or null if invalid
     */
    sanToCoordinate(san, chess) {
        // Try to use the existing parseSAN function first
        const parsed = chess.parseSAN(san);
        if (parsed) {
            const fromFile = String.fromCharCode(97 + parsed.from.col);
            const fromRank = 8 - parsed.from.row;
            const toFile = String.fromCharCode(97 + parsed.to.col);
            const toRank = 8 - parsed.to.row;
            
            return fromFile + fromRank + toFile + toRank;
        }
        
        // Fallback for special cases
        if (san === 'O-O' || san === '0-0') {
            // Kingside castling
            return chess.currentPlayer === 'w' ? 'e1g1' : 'e8g8';
        }
        if (san === 'O-O-O' || san === '0-0-0') {
            // Queenside castling
            return chess.currentPlayer === 'w' ? 'e1c1' : 'e8c8';
        }
        
        return null;
    }

    /**
     * Parse pawn move to coordinate notation
     * @param {string} san - Pawn move in SAN
     * @param {Chess} chess - Chess instance
     * @returns {string|null} - Coordinate notation
     */
    parsePawnMove(san, chess) {
        const file = san.charCodeAt(0) - 97; // 'a' = 0
        const rank = parseInt(san[1]); // 1-8
        const isCapture = san.includes('x');
        
        if (isCapture) {
            // Handle captures like exd5
            const fromFile = san.charCodeAt(0) - 97;
            const toFile = san.charCodeAt(2) - 97;
            const toRank = parseInt(san[3]);
            
            // Determine from rank based on current player
            const fromRank = chess.currentPlayer === 'w' ? rank - 1 : rank + 1;
            
            const fromFileChar = String.fromCharCode(97 + fromFile);
            const fromRankChar = fromRank;
            const toFileChar = String.fromCharCode(97 + toFile);
            const toRankChar = toRank;
            
            return fromFileChar + fromRankChar + toFileChar + toRankChar;
        } else {
            // Handle simple pawn moves like e4
            // For white pawns, they start on rank 2 and move to rank 4
            // For black pawns, they start on rank 7 and move to rank 5
            const fromFile = file;
            const fromRank = chess.currentPlayer === 'w' ? 2 : 7;
            const toRank = rank;
            
            const fromFileChar = String.fromCharCode(97 + fromFile);
            const fromRankChar = fromRank;
            const toFileChar = String.fromCharCode(97 + file);
            const toRankChar = toRank;
            
            return fromFileChar + fromRankChar + toFileChar + toRankChar;
        }
    }

    /**
     * Parse piece move to coordinate notation
     * @param {string} san - Piece move in SAN
     * @param {Chess} chess - Chess instance
     * @returns {string|null} - Coordinate notation
     */
    parsePieceMove(san, chess) {
        const pieceType = san[0];
        const isCapture = san.includes('x');
        
        // Extract destination square
        let destIndex = san.length - 1;
        if (san.includes('=')) destIndex -= 2; // Account for promotion
        
        const toFile = san.charCodeAt(destIndex - 1) - 97;
        const toRank = parseInt(san[destIndex]); // 1-8
        
        // Find the piece that can make this move
        const piece = chess.currentPlayer === 'w' ? pieceType.toUpperCase() : pieceType.toLowerCase();
        
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                if (chess.board[row][col] === piece) {
                    const from = { row, col };
                    const to = { row: 8 - toRank, col: toFile };
                    
                    // Check if this piece can legally move to the destination
                    if (chess.isValidPieceMove(from, to, piece)) {
                        // Make temporary move to check if it's legal
                        const originalTarget = chess.board[to.row][to.col];
                        chess.board[to.row][to.col] = piece;
                        chess.board[from.row][from.col] = '';
                        
                        const isLegal = !chess.isKingInCheck(chess.currentPlayer);
                        
                        // Restore board
                        chess.board[from.row][from.col] = piece;
                        chess.board[to.row][to.col] = originalTarget;
                        
                        if (isLegal) {
                            const fromFileChar = String.fromCharCode(97 + col);
                            const fromRankChar = 8 - row;
                            const toFileChar = String.fromCharCode(97 + toFile);
                            const toRankChar = toRank;
                            
                            return fromFileChar + fromRankChar + toFileChar + toRankChar;
                        }
                    }
                }
            }
        }
        
        return null;
    }

    /**
     * Analyze a complete PGN game
     * @param {string} pgn - PGN string
     * @param {Object} options - Analysis options
     * @returns {Promise<Object>} - Complete analysis
     */
    async analyzeGame(pgn, options = {}) {
        try {
            await this.initialize();
            
            const {
                depth = 20,        // Increased default depth
                numMoves = 3,
                analyzeEveryMove = true,
                analyzeInterval = 1 // Analyze every Nth move
            } = options;

            console.log('📝 Starting PGN game analysis...');
            
            const game = this.parsePGN(pgn);
            const chess = new Chess();
            
            const analysis = {
                game: game,
                positions: [],
                summary: {
                    totalMoves: game.moves.length,
                    analyzedPositions: 0,
                    averageEvaluation: 0,
                    bestMoves: [],
                    mistakes: [],
                    blunders: []
                }
            };

            let cumulativeEvaluation = 0;
            let analyzedCount = 0;

            // Analyze initial position
            const initialFen = chess.generateFEN();
            const initialAnalysis = await this.stockfish.getTopMoves(initialFen, depth, numMoves);
            
            analysis.positions.push({
                moveNumber: 0,
                move: null,
                fen: initialFen,
                analysis: initialAnalysis,
                evaluation: this.getPositionEvaluation(initialAnalysis)
            });

            // Analyze each move
            for (let i = 0; i < game.moves.length; i++) {
                const move = game.moves[i];
                const moveNumber = Math.floor(i / 2) + 1;
                const isWhiteMove = i % 2 === 0;

                // Convert SAN to coordinate notation
                const coordinateMove = this.sanToCoordinate(move, chess);
                if (!coordinateMove) {
                    console.warn(`⚠️ Invalid move: ${move}`);
                    continue;
                }

                // Make the move
                if (!chess.makeMove(coordinateMove)) {
                    console.warn(`⚠️ Failed to make move: ${move} (${coordinateMove})`);
                    continue;
                }

                // Analyze position if needed
                if (analyzeEveryMove || (i + 1) % analyzeInterval === 0) {
                    const fen = chess.generateFEN();
                    const positionAnalysis = await this.stockfish.getTopMoves(fen, depth, numMoves);
                    const evaluation = this.getPositionEvaluation(positionAnalysis);
                    
                    analysis.positions.push({
                        moveNumber: moveNumber,
                        move: move,
                        coordinateMove: coordinateMove,
                        fen: fen,
                        analysis: positionAnalysis,
                        evaluation: evaluation,
                        isWhiteMove: isWhiteMove
                    });

                    cumulativeEvaluation += evaluation;
                    analyzedCount++;

                    // Track best moves and mistakes
                    if (positionAnalysis.success && positionAnalysis.moves.length > 0) {
                        const bestMove = positionAnalysis.moves[0];
                        const bestMoveCoord = bestMove.moves[0];
                        
                        if (bestMoveCoord) {
                            const expectedMove = bestMoveCoord.from + bestMoveCoord.to;
                            
                            if (expectedMove !== coordinateMove) {
                                const mistake = {
                                    moveNumber: moveNumber,
                                    move: move,
                                    coordinateMove: coordinateMove,
                                    expectedMove: expectedMove,
                                    evaluation: evaluation,
                                    bestMoveEvaluation: this.getPositionEvaluation({ moves: [bestMove] })
                                };
                                
                                // Classify as mistake or blunder based on evaluation difference
                                const evalDiff = Math.abs(evaluation - mistake.bestMoveEvaluation);
                                if (evalDiff > 200) { // More than 2 pawns
                                    analysis.summary.blunders.push(mistake);
                                } else if (evalDiff > 100) { // More than 1 pawn
                                    analysis.summary.mistakes.push(mistake);
                                }
                            }
                        }
                    }
                }
            }

            // Calculate summary statistics
            analysis.summary.analyzedPositions = analyzedCount;
            analysis.summary.averageEvaluation = analyzedCount > 0 ? cumulativeEvaluation / analyzedCount : 0;

            console.log(`✅ PGN analysis complete: ${game.moves.length} moves, ${analyzedCount} positions analyzed`);
            
            return {
                success: true,
                data: analysis
            };

        } catch (error) {
            console.error('❌ Error analyzing PGN game:', error);
            return {
                success: false,
                error: error.message,
                pgn: pgn
            };
        }
    }

    /**
     * Get position evaluation from Stockfish analysis
     * @param {Object} analysis - Stockfish analysis result
     * @returns {number} - Position evaluation in centipawns
     */
    getPositionEvaluation(analysis) {
        if (!analysis.success || !analysis.moves || analysis.moves.length === 0) {
            return 0;
        }

        const bestMove = analysis.moves[0];
        if (bestMove.score.type === 'mate') {
            // Convert mate score to a large centipawn value
            return bestMove.score.value > 0 ? 10000 : -10000;
        } else {
            return bestMove.score.value;
        }
    }

    /**
     * Analyze a specific position
     * @param {string} fen - FEN string
     * @param {Object} options - Analysis options
     * @returns {Promise<Object>} - Position analysis
     */
    async analyzePosition(fen, options = {}) {
        try {
            await this.initialize();
            
            const {
                depth = 20,        // Increased default depth
                numMoves = 5
            } = options;

            console.log(`🔍 Analyzing position: ${fen}`);
            
            const analysis = await this.stockfish.getTopMoves(fen, depth, numMoves);
            const evaluation = this.getPositionEvaluation(analysis);
            
            return {
                success: true,
                data: {
                    fen: fen,
                    analysis: analysis,
                    evaluation: evaluation,
                    formattedEvaluation: this.formatEvaluation(evaluation)
                }
            };

        } catch (error) {
            console.error('❌ Error analyzing position:', error);
            return {
                success: false,
                error: error.message,
                fen: fen
            };
        }
    }

    /**
     * Format evaluation for display
     * @param {number} evaluation - Evaluation in centipawns
     * @returns {string} - Formatted evaluation
     */
    formatEvaluation(evaluation) {
        if (Math.abs(evaluation) > 9000) {
            // Mate score
            const mateMoves = Math.abs(evaluation) - 9000;
            return evaluation > 0 ? `Mate in ${mateMoves}` : `Mate in ${mateMoves}`;
        } else {
            // Centipawn score
            const pawns = evaluation / 100;
            if (evaluation > 0) {
                return `+${pawns.toFixed(2)}`;
            } else if (evaluation < 0) {
                return `${pawns.toFixed(2)}`;
            } else {
                return '0.00';
            }
        }
    }

    /**
     * Generate analysis report
     * @param {Object} analysis - Game analysis result
     * @returns {string} - Formatted report
     */
    generateReport(analysis) {
        if (!analysis.success) {
            return `❌ Analysis failed: ${analysis.error}`;
        }

        const data = analysis.data;
        let report = `📊 Chess Game Analysis Report\n`;
        report += `================================\n\n`;
        
        // Game info
        report += `🎮 Game Information:\n`;
        report += `   Event: ${data.game.headers.Event || 'Unknown'}\n`;
        report += `   White: ${data.game.headers.White || 'Unknown'}\n`;
        report += `   Black: ${data.game.headers.Black || 'Unknown'}\n`;
        report += `   Result: ${data.game.result}\n`;
        report += `   Total Moves: ${data.game.moves.length}\n\n`;

        // Summary
        report += `📈 Analysis Summary:\n`;
        report += `   Positions Analyzed: ${data.summary.analyzedPositions}\n`;
        report += `   Average Evaluation: ${this.formatEvaluation(data.summary.averageEvaluation)}\n`;
        report += `   Mistakes: ${data.summary.mistakes.length}\n`;
        report += `   Blunders: ${data.summary.blunders.length}\n\n`;

        // Key moments
        if (data.summary.blunders.length > 0) {
            report += `❌ Blunders:\n`;
            data.summary.blunders.forEach(blunder => {
                report += `   Move ${blunder.moveNumber}: ${blunder.move} (${blunder.coordinateMove})\n`;
                report += `      Expected: ${blunder.expectedMove}\n`;
                report += `      Evaluation: ${this.formatEvaluation(blunder.evaluation)}\n`;
            });
            report += `\n`;
        }

        if (data.summary.mistakes.length > 0) {
            report += `⚠️ Mistakes:\n`;
            data.summary.mistakes.forEach(mistake => {
                report += `   Move ${mistake.moveNumber}: ${mistake.move} (${mistake.coordinateMove})\n`;
                report += `      Expected: ${mistake.expectedMove}\n`;
                report += `      Evaluation: ${this.formatEvaluation(mistake.evaluation)}\n`;
            });
            report += `\n`;
        }

        return report;
    }

    /**
     * Close the analyzer and clean up resources
     */
    async close() {
        if (this.isInitialized) {
            await this.stockfish.close();
            this.isInitialized = false;
        }
    }
}

module.exports = StockfishPGNAnalyzer; 