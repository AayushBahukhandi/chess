const StockfishEngine = require('./stockfish-engine.js');

async function testDeepAnalysis() {
    console.log('🧪 Testing Deep Analysis with Unlimited Time...');
    
    const engine = new StockfishEngine();
    
    try {
        await engine.initialize();
        console.log('✅ Engine initialized successfully');
        
        // Test a complex position that requires deep analysis
        const complexFen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 3 3';
        
        console.log('🔍 Testing deep analysis at depth 30...');
        console.log('📋 Position:', complexFen);
        console.log('⏰ This may take several minutes for maximum accuracy...');
        
        const startTime = Date.now();
        const result = await engine.getTopMoves(complexFen, 30, 5);
        const totalTime = Math.floor((Date.now() - startTime) / 1000);
        
        if (result.success) {
            console.log(`✅ Deep analysis completed successfully in ${totalTime}s`);
            console.log(`📊 Found ${result.moves.length} top moves:`);
            
            result.moves.forEach((move, index) => {
                console.log(`  ${index + 1}. ${move.moves[0]} - ${move.score.formatted} (depth ${move.depth})`);
            });
            
            console.log(`🏆 Best move: ${result.moves[0].moves[0]} (${result.moves[0].score.formatted})`);
        } else {
            console.log('❌ Analysis failed:', result.error);
        }
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    } finally {
        await engine.close();
        console.log('✅ Deep analysis test completed');
    }
}

// Run the test
testDeepAnalysis(); 