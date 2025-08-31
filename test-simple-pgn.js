const StockfishPGNAnalyzer = require('./stockfish-pgn-analyzer.js');

async function testSimplePGN() {
    const analyzer = new StockfishPGNAnalyzer();
    
    try {
        console.log('🧪 Testing Simple PGN...');
        
        // Initialize the analyzer
        await analyzer.initialize();
        console.log('✅ Stockfish initialized successfully');
        
        // Test simple PGN with just a few moves
        const simplePGN = `[Event "Simple Test"]
[White "Player 1"]
[Black "Player 2"]
[Result "*"]

1. e4 e5 2. Nf3 Nc6`;
        
        console.log('📝 Analyzing simple PGN...');
        console.log('PGN:', simplePGN);
        
        // Test PGN parsing first
        const parsed = analyzer.parsePGN(simplePGN);
        console.log('📋 Parsed PGN:', JSON.stringify(parsed, null, 2));
        
        const result = await analyzer.analyzeGame(simplePGN, {
            depth: 10,
            numMoves: 3,
            analyzeEveryMove: true
        });
        
        if (result.success) {
            console.log('✅ Simple PGN analysis successful!');
            console.log('📊 Analysis Summary:');
            console.log(`   Total moves: ${result.data.game.moves.length}`);
            console.log(`   Positions analyzed: ${result.data.summary.analyzedPositions}`);
            console.log(`   Average evaluation: ${analyzer.formatEvaluation(result.data.summary.averageEvaluation)}`);
        } else {
            console.error('❌ Simple PGN analysis failed:', result.error);
        }
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    } finally {
        await analyzer.close();
        console.log('✅ Test completed');
    }
}

// Run the test
testSimplePGN(); 