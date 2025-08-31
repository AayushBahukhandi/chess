const express = require('express');
const cors = require('cors');
const StockfishEnhanced = require('./stockfish-enhanced');

const app = express();
const port = 8000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('.')); // Serve static files from current directory

// Serve index.html at root
app.get('/', (req, res) => {
    res.sendFile(__dirname + '/index.html');
});

// Initialize Stockfish
let stockfish = null;

async function initializeStockfish() {
    try {
        stockfish = new StockfishEnhanced();
        await stockfish.initialize();
        console.log('✅ Stockfish Enhanced initialized successfully');
    } catch (error) {
        console.error('❌ Failed to initialize Stockfish:', error.message);
    }
}

// Initialize on startup
initializeStockfish();

// API Routes

// Get analysis for a position
app.post('/api/analyze', async (req, res) => {
    try {
        const { fen, depth = 25, numMoves = 3 } = req.body;
        
        if (!fen) {
            return res.status(400).json({ error: 'FEN string is required' });
        }
        
        if (!stockfish) {
            return res.status(503).json({ error: 'Stockfish engine not available' });
        }
        
        console.log(`🔍 Analyzing position: ${fen}`);
        const result = await stockfish.analyzePosition(fen, depth, numMoves);
        
        res.json(result);
    } catch (error) {
        console.error('❌ Analysis error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Evaluate a specific move
app.post('/api/evaluate-move', async (req, res) => {
    try {
        const { fen, move, depth = 15, numMoves = 5 } = req.body;
        
        if (!fen || !move) {
            return res.status(400).json({ error: 'FEN string and move are required' });
        }
        
        if (!stockfish) {
            return res.status(503).json({ error: 'Stockfish engine not available' });
        }
        
        console.log(`🔍 Evaluating move ${move} in position: ${fen}`);
        
        // First get the analysis
        const result = await stockfish.analyzePosition(fen, depth, numMoves);
        
        if (!result.success) {
            return res.json({ error: 'Analysis failed' });
        }
        
        // Then evaluate the specific move
        const evaluation = stockfish.evaluateMove(result, move);
        
        res.json({
            success: true,
            analysis: result,
            evaluation: evaluation
        });
    } catch (error) {
        console.error('❌ Move evaluation error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Get best move (legacy compatibility)
app.post('/api/best-move', async (req, res) => {
    try {
        const { fen, depth = 15 } = req.body;
        
        if (!fen) {
            return res.status(400).json({ error: 'FEN string is required' });
        }
        
        if (!stockfish) {
            return res.status(503).json({ error: 'Stockfish engine not available' });
        }
        
        console.log(`🎯 Getting best move for: ${fen}`);
        const result = await stockfish.getBestMove(fen, depth);
        
        res.json(result);
    } catch (error) {
        console.error('❌ Best move error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        stockfish: stockfish ? 'available' : 'unavailable',
        timestamp: new Date().toISOString()
    });
});

// Start server
app.listen(port, () => {
    console.log(`🚀 Enhanced Chess Server running on http://localhost:${port}`);
    console.log('📊 Available endpoints:');
    console.log('  POST /api/analyze - Get top moves with classifications');
    console.log('  POST /api/evaluate-move - Evaluate a specific move');
    console.log('  POST /api/best-move - Get best move (legacy)');
    console.log('  GET  /api/health - Health check');
});

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('\n🛑 Shutting down server...');
    if (stockfish) {
        await stockfish.close();
    }
    process.exit(0);
}); 