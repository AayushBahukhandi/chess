// Test the improved UI calculations
function testAccuracyCalculations() {
    console.log('🧪 Testing UI Accuracy Calculations...');
    
    // Simulate Aayush's game data
    const mockAnalysis = {
        game: {
            moves: ['Nf3', 'd5', 'a3', 'Nf6', 'h3', 'e5', 'g3', 'Nc6', 'c3', 'Bd6', 'd3', 'O-O', 'Bg5', 'e4', 'dxe4', 'dxe4', 'Nh4', 'Re8', 'Be3', 'Ne5', 'Ng2', 'Nc4', 'Qd4', 'Nxb2', 'Bf4', 'Bxf4', 'Nxf4', 'Qxd4', 'cxd4', 'Rd8', 'Nc3', 'Rxd4', 'e3', 'Rd6', 'a4', 'Be6', 'Rb1', 'Nd3+', 'Bxd3', 'exd3', 'Nxe6', 'fxe6', 'Rxb7', 'c5', 'Kd2', 'c4', 'e4', 'Rd4', 'Re7', 'Nxe4+', 'Ke3', 'Rad8', 'Nxe4', 'd2', 'Rd1', 'Rd3+', 'Ke2', 'c3', 'Re8+', 'Rxe8', 'Kxd3', 'Rf8', 'Kxc3', 'Rf3+', 'Kxd2', 'Ra3', 'Nc3', 'Rb3', 'Rb1'],
            headers: {
                White: 'Aayushpottter',
                Black: 'avikimhi'
            }
        },
        summary: {
            mistakes: [
                { moveNumber: 5, coordinateMove: 'f8d6', expectedMove: 'd2d3', evaluation: -116 }
            ],
            blunders: [
                { moveNumber: 23, coordinateMove: 'e1d2', expectedMove: 'e5e4', evaluation: 208 }
            ]
        }
    };
    
    // Calculate accuracy
    const whiteMoves = mockAnalysis.summary.mistakes.filter(m => m.moveNumber % 2 === 1).length + 
                      mockAnalysis.summary.blunders.filter(b => b.moveNumber % 2 === 1).length;
    const blackMoves = mockAnalysis.summary.mistakes.filter(m => m.moveNumber % 2 === 0).length + 
                      mockAnalysis.summary.blunders.filter(b => b.moveNumber % 2 === 0).length;
    
    const totalWhiteMoves = Math.ceil(mockAnalysis.game.moves.length / 2);
    const totalBlackMoves = Math.floor(mockAnalysis.game.moves.length / 2);
    
    const whiteAccuracy = totalWhiteMoves > 0 ? Math.round(((totalWhiteMoves - whiteMoves) / totalWhiteMoves) * 100) : 100;
    const blackAccuracy = totalBlackMoves > 0 ? Math.round(((totalBlackMoves - blackMoves) / totalBlackMoves) * 100) : 100;
    
    console.log('📊 Accuracy Calculations:');
    console.log(`Total moves: ${mockAnalysis.game.moves.length}`);
    console.log(`White moves: ${totalWhiteMoves}, Mistakes: ${mockAnalysis.summary.mistakes.filter(m => m.moveNumber % 2 === 1).length}, Blunders: ${mockAnalysis.summary.blunders.filter(b => b.moveNumber % 2 === 1).length}`);
    console.log(`Black moves: ${totalBlackMoves}, Mistakes: ${mockAnalysis.summary.mistakes.filter(m => m.moveNumber % 2 === 0).length}, Blunders: ${mockAnalysis.summary.blunders.filter(b => b.moveNumber % 2 === 0).length}`);
    console.log(`White accuracy: ${whiteAccuracy}%`);
    console.log(`Black accuracy: ${blackAccuracy}%`);
    
    console.log('\n✅ UI calculations test completed!');
}

// Test the improved timeout handling
async function testTimeoutHandling() {
    console.log('\n🧪 Testing Improved Timeout Handling...');
    
    const StockfishEngine = require('./stockfish-engine.js');
    const engine = new StockfishEngine();
    
    try {
        await engine.initialize();
        console.log('✅ Engine initialized successfully');
        
        // Test a complex position that might timeout at high depth
        const complexFen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 3 3';
        
        console.log('🔍 Testing analysis with fallback depths...');
        const result = await engine.getTopMoves(complexFen, 25, 5);
        
        if (result.success) {
            console.log('✅ Analysis completed successfully with fallback strategy');
            console.log(`📊 Found ${result.moves.length} top moves`);
            console.log(`🏆 Best move: ${result.moves[0].moves[0]} (${result.moves[0].score.formatted})`);
        } else {
            console.log('❌ Analysis failed:', result.error);
        }
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    } finally {
        await engine.close();
        console.log('✅ Timeout handling test completed');
    }
}

// Run the tests
testAccuracyCalculations();
testTimeoutHandling(); 