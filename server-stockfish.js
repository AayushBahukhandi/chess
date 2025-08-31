const express = require('express');
const cors = require('cors');
const StockfishPGNAnalyzer = require('./stockfish-pgn-analyzer.js');

const app = express();
const port = 3001; // Same port as the old Lichess server

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// Initialize Stockfish PGN Analyzer
const analyzer = new StockfishPGNAnalyzer();

// Routes

// Analyze PGN game
app.post('/api/stockfish/analyze-pgn', async (req, res) => {
    try {
        const { pgn, options = {} } = req.body;
        
        if (!pgn) {
            return res.status(400).json({ 
                success: false, 
                error: 'PGN is required' 
            });
        }

        console.log('📝 Received PGN analysis request');
        console.log(`Options: ${JSON.stringify(options)}`);
        
        const result = await analyzer.analyzeGame(pgn, options);
        
        res.json(result);
    } catch (error) {
        console.error('❌ Error in PGN analysis endpoint:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Analyze specific position
app.post('/api/stockfish/analyze-position', async (req, res) => {
    try {
        const { fen, options = {} } = req.body;
        
        if (!fen) {
            return res.status(400).json({ 
                success: false, 
                error: 'FEN is required' 
            });
        }

        console.log('🔍 Received position analysis request');
        console.log(`FEN: ${fen}`);
        console.log(`Options: ${JSON.stringify(options)}`);
        
        const result = await analyzer.analyzePosition(fen, options);
        
        res.json(result);
    } catch (error) {
        console.error('❌ Error in position analysis endpoint:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Get top moves for a position
app.get('/api/stockfish/top-moves', async (req, res) => {
    try {
        const { fen, depth = 15, numMoves = 5 } = req.query;
        
        if (!fen) {
            return res.status(400).json({ 
                success: false, 
                error: 'FEN is required' 
            });
        }

        console.log('🎯 Received top moves request');
        console.log(`FEN: ${fen}, Depth: ${depth}, Moves: ${numMoves}`);
        
        const result = await analyzer.analyzePosition(fen, { depth: parseInt(depth), numMoves: parseInt(numMoves) });
        
        res.json(result);
    } catch (error) {
        console.error('❌ Error in top moves endpoint:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Generate analysis report
app.post('/api/stockfish/generate-report', async (req, res) => {
    try {
        const { analysis } = req.body;
        
        if (!analysis) {
            return res.status(400).json({ 
                success: false, 
                error: 'Analysis data is required' 
            });
        }

        console.log('📊 Generating analysis report');
        
        const report = analyzer.generateReport(analysis);
        
        res.json({
            success: true,
            report: report
        });
    } catch (error) {
        console.error('❌ Error generating report:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Health check endpoint
app.get('/api/stockfish/health', async (req, res) => {
    try {
        // Try to initialize the analyzer to check if Stockfish is working
        await analyzer.initialize();
        
        res.json({ 
            success: true, 
            message: 'Stockfish API server is running',
            stockfish: 'ready',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            message: 'Stockfish API server is running but Stockfish engine is not available',
            stockfish: 'error',
            error: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('\n🛑 Shutting down Stockfish API server...');
    try {
        await analyzer.close();
        console.log('✅ Stockfish analyzer closed');
    } catch (error) {
        console.error('❌ Error closing analyzer:', error);
    }
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('\n🛑 Shutting down Stockfish API server...');
    try {
        await analyzer.close();
        console.log('✅ Stockfish analyzer closed');
    } catch (error) {
        console.error('❌ Error closing analyzer:', error);
    }
    process.exit(0);
});

// Start server
app.listen(port, () => {
    console.log(`🚀 Stockfish API server running at http://localhost:${port}`);
    console.log('Available endpoints:');
    console.log('  POST /api/stockfish/analyze-pgn - Analyze PGN game');
    console.log('  POST /api/stockfish/analyze-position - Analyze specific position');
    console.log('  GET  /api/stockfish/top-moves?fen=<fen>&depth=<depth>&numMoves=<num> - Get top moves');
    console.log('  POST /api/stockfish/generate-report - Generate analysis report');
    console.log('  GET  /api/stockfish/health - Health check');
    console.log('\n📝 Example PGN analysis request:');
    console.log('  curl -X POST http://localhost:3001/api/stockfish/analyze-pgn \\');
    console.log('    -H "Content-Type: application/json" \\');
    console.log('    -d \'{"pgn": "[Event \\"Game\\"]\\n1. e4 e5 2. Nf3 Nc6", "options": {"depth": 15, "numMoves": 3}}\'');
});

module.exports = app; 