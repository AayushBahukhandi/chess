const StockfishPGNAnalyzer = require('./stockfish-pgn-analyzer.js');

async function testStockfishPGN() {
    const analyzer = new StockfishPGNAnalyzer();
    
    try {
        console.log('🧪 Testing Stockfish PGN Analyzer...');
        
        // Initialize the analyzer
        await analyzer.initialize();
        console.log('✅ Stockfish initialized successfully');
        
        // Test PGN
        const testPGN = `[Event "Test Game"]
[White "Test Player 1"]
[Black "Test Player 2"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Na5 10. Bc2 c5 11. d4 Qc7 12. Nbd2 cxd4 13. cxd4 Nc6 14. Nf1 Bb7 15. Bd3 Rfe8 16. Ng3 Bf8 17. a4 b4 18. Bg5 h6 19. Bh4 g5 20. Bg3 Nh5 21. Nxe5 dxe5 22. Qxh5 Qd6 23. Qf3 Qxd4 24. Bxe5 1-0`;
        
        console.log('📝 Analyzing test PGN...');
        console.log('PGN:', testPGN);
        
        const result = await analyzer.analyzeGame(testPGN, {
            depth: 10,
            numMoves: 3,
            analyzeEveryMove: false,
            analyzeInterval: 5 // Analyze every 5th move
        });
        
        if (result.success) {
            console.log('✅ PGN analysis successful!');
            console.log('📊 Analysis Summary:');
            console.log(`   Total moves: ${result.data.game.moves.length}`);
            console.log(`   Positions analyzed: ${result.data.summary.analyzedPositions}`);
            console.log(`   Average evaluation: ${analyzer.formatEvaluation(result.data.summary.averageEvaluation)}`);
            console.log(`   Mistakes: ${result.data.summary.mistakes.length}`);
            console.log(`   Blunders: ${result.data.summary.blunders.length}`);
            
            // Generate and display report
            const report = analyzer.generateReport(result);
            console.log('\n📋 Analysis Report:');
            console.log(report);
        } else {
            console.error('❌ PGN analysis failed:', result.error);
        }
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    } finally {
        await analyzer.close();
        console.log('✅ Test completed');
    }
}

// Run the test
testStockfishPGN(); 