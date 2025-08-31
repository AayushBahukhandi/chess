const express = require('express');
const cors = require('cors');
const MatchAnalyzer = require('./match-analyzer');
const Chess = require('./chess');

class MatchAnalysisWeb {
    constructor() {
        this.app = express();
        this.analyzer = new MatchAnalyzer();
        this.initialized = false;
        
        this.setupMiddleware();
        this.setupRoutes();
    }

    setupMiddleware() {
        this.app.use(cors());
        this.app.use(express.json());
        this.app.use(express.static('public'));
    }

    setupRoutes() {
        // Health check
        this.app.get('/health', (req, res) => {
            res.json({ status: 'ok', service: 'chess-match-analyzer' });
        });

        // Initialize the analyzer
        this.app.post('/initialize', async (req, res) => {
            try {
                if (!this.initialized) {
                    await this.analyzer.initialize();
                    this.initialized = true;
                }
                res.json({ success: true, message: 'Analyzer initialized' });
            } catch (error) {
                res.status(500).json({ success: false, error: error.message });
            }
        });

        // Analyze a complete game
        this.app.post('/analyze-game', async (req, res) => {
            try {
                const { moves, initialFen, depth } = req.body;
                
                if (!moves || !Array.isArray(moves)) {
                    return res.status(400).json({ 
                        success: false, 
                        error: 'Moves array is required' 
                    });
                }

                if (!this.initialized) {
                    await this.analyzer.initialize();
                    this.initialized = true;
                }

                const analysis = await this.analyzer.analyzeGame(
                    moves, 
                    initialFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
                    depth || 15
                );

                res.json({
                    success: true,
                    analysis: analysis,
                    report: this.analyzer.generateReport(analysis)
                });

            } catch (error) {
                res.status(500).json({ success: false, error: error.message });
            }
        });

        // Analyze a single position
        this.app.post('/analyze-position', async (req, res) => {
            try {
                const { fen, depth, numMoves } = req.body;
                
                if (!fen) {
                    return res.status(400).json({ 
                        success: false, 
                        error: 'FEN string is required' 
                    });
                }

                if (!this.initialized) {
                    await this.analyzer.initialize();
                    this.initialized = true;
                }

                const analysis = await this.analyzer.stockfish.analyzePosition(
                    fen, 
                    depth || 15, 
                    numMoves || 5
                );

                res.json({ success: true, analysis });

            } catch (error) {
                res.status(500).json({ success: false, error: error.message });
            }
        });

        // Get legal moves for a position
        this.app.post('/legal-moves', async (req, res) => {
            try {
                const { fen } = req.body;
                
                if (!fen) {
                    return res.status(400).json({ 
                        success: false, 
                        error: 'FEN string is required' 
                    });
                }

                const chess = new Chess();
                chess.setCustomPosition(fen);
                const legalMoves = chess.getLegalMoves();

                res.json({ success: true, legalMoves });

            } catch (error) {
                res.status(500).json({ success: false, error: error.message });
            }
        });

        // Validate a move
        this.app.post('/validate-move', async (req, res) => {
            try {
                const { fen, move } = req.body;
                
                if (!fen || !move) {
                    return res.status(400).json({ 
                        success: false, 
                        error: 'FEN string and move are required' 
                    });
                }

                const chess = new Chess();
                chess.setCustomPosition(fen);
                
                const parsed = chess.parseMove(move);
                if (!parsed) {
                    return res.json({ 
                        success: true, 
                        valid: false, 
                        error: 'Invalid move format' 
                    });
                }

                const isValid = chess.isMoveLegal(parsed.from, parsed.to);

                res.json({ 
                    success: true, 
                    valid: isValid,
                    parsed: parsed
                });

            } catch (error) {
                res.status(500).json({ success: false, error: error.message });
            }
        });

        // Get game statistics
        this.app.post('/game-stats', async (req, res) => {
            try {
                const { moves, initialFen } = req.body;
                
                if (!moves || !Array.isArray(moves)) {
                    return res.status(400).json({ 
                        success: false, 
                        error: 'Moves array is required' 
                    });
                }

                const analysis = await this.analyzer.analyzeGame(
                    moves, 
                    initialFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
                );

                const stats = {
                    totalMoves: analysis.summary.totalMoves,
                    whiteAccuracy: analysis.summary.whiteAccuracy,
                    blackAccuracy: analysis.summary.blackAccuracy,
                    averageAccuracy: analysis.summary.averageAccuracy,
                    bestMoves: analysis.summary.bestMoves,
                    mistakes: analysis.summary.mistakes,
                    blunders: analysis.summary.blunders,
                    averageCentipawnLoss: analysis.summary.averageCentipawnLoss,
                    phases: analysis.gamePhase
                };

                res.json({ success: true, stats });

            } catch (error) {
                res.status(500).json({ success: false, error: error.message });
            }
        });

        // Export analysis to file
        this.app.post('/export-analysis', async (req, res) => {
            try {
                const { analysis, filename } = req.body;
                
                if (!analysis) {
                    return res.status(400).json({ 
                        success: false, 
                        error: 'Analysis data is required' 
                    });
                }

                this.analyzer.exportAnalysis(analysis, filename || 'game-analysis.json');

                res.json({ 
                    success: true, 
                    message: `Analysis exported to ${filename || 'game-analysis.json'}` 
                });

            } catch (error) {
                res.status(500).json({ success: false, error: error.message });
            }
        });

        // Error handling middleware
        this.app.use((error, req, res, next) => {
            console.error('Error:', error);
            res.status(500).json({ 
                success: false, 
                error: 'Internal server error' 
            });
        });
    }

    start(port = 3001) {
        return new Promise((resolve) => {
            this.server = this.app.listen(port, () => {
                console.log(`🎯 Chess Match Analyzer running on port ${port}`);
                console.log(`📊 API endpoints:`);
                console.log(`   POST /analyze-game - Analyze complete game`);
                console.log(`   POST /analyze-position - Analyze single position`);
                console.log(`   POST /legal-moves - Get legal moves`);
                console.log(`   POST /validate-move - Validate a move`);
                console.log(`   POST /game-stats - Get game statistics`);
                console.log(`   POST /export-analysis - Export analysis to file`);
                console.log(`   GET  /health - Health check`);
                resolve();
            });
        });
    }

    stop() {
        if (this.server) {
            this.server.close();
        }
        if (this.analyzer) {
            this.analyzer.close();
        }
    }
}

module.exports = MatchAnalysisWeb; 