const StockfishPGNAnalyzer = require('./stockfish-pgn-analyzer.js');

async function testAayushGame() {
    const analyzer = new StockfishPGNAnalyzer();
    
    try {
        console.log('🧪 Testing Aayush\'s Chess.com Game Analysis...');
        
        // Initialize the analyzer
        await analyzer.initialize();
        console.log('✅ Stockfish initialized successfully');
        
        // Aayush's actual game PGN
        const aayushPGN = `[Event "Let's Play!"]
[Site "Chess.com"]
[Date "????.??.??"]
[Round "-"]
[White "Aayushpottter"]
[Black "avikimhi"]
[Result "1-0"]
[CurrentPosition "6k1/p5pp/4p3/8/P7/1rN3PP/3K1P2/1R6 b - - 4 35"]
[Timezone "UTC"]
[ECO "A06"]
[ECOUrl "https://www.chess.com/openings/Reti-Opening-1...d5"]
[WhiteElo "1686"]
[BlackElo "1648"]
[TimeControl "600"]
[Termination "Aayushpottter won - game abandoned"]
[EndDate "2025.07.29"]
[EndTime "15:48:55"]
[Link "https://www.chess.com/analysis/game/live/141248854548/analysis"]
[WhiteUrl "https://images.chesscomfiles.com/uploads/v1/user/469925872.54584ca0.50x50o.19a884789a8b.jpg"]
[WhiteCountry "69"]
[WhiteTitle ""]
[BlackUrl "https://images.chesscomfiles.com/uploads/v1/user/42609592.b118c9d9.50x50o.35ecced52a41.jpeg"]
[BlackCountry "75"]
[BlackTitle ""]

1. Nf3 d5 2. a3 Nf6 3. h3 e5 4. g3 Nc6 5. c3 Bd6 6. d3 O-O 7. Bg5 e4 8. dxe4
dxe4 9. Nh4 Re8 10. Be3 Ne5 11. Ng2 Nc4 12. Qd4 Nxb2 13. Bf4 Bxf4 14. Nxf4 Qxd4
15. cxd4 Rd8 16. Nc3 Rxd4 17. e3 Rd6 18. a4 Be6 19. Rb1 Nd3+ 20. Bxd3 exd3 21.
Nxe6 fxe6 22. Rxb7 c5 23. Kd2 c4 24. e4 Rd4 25. Re7 Nxe4+ 26. Ke3 Rad8 27. Nxe4
d2 28. Rd1 Rd3+ 29. Ke2 c3 30. Re8+ Rxe8 31. Kxd3 Rf8 32. Kxc3 Rf3+ 33. Kxd2 Ra3
34. Nc3 Rb3 35. Rb1 1-0`;
        
        console.log('📝 Analyzing Aayush\'s game...');
        console.log('Game: Aayushpottter vs avikimhi');
        console.log('Result: 1-0 (White wins)');
        
        // Test PGN parsing first
        const parsed = analyzer.parsePGN(aayushPGN);
        console.log('\n📋 Parsed Game Info:');
        console.log(`Event: ${parsed.headers.Event}`);
        console.log(`White: ${parsed.headers.White} (${parsed.headers.WhiteElo})`);
        console.log(`Black: ${parsed.headers.Black} (${parsed.headers.BlackElo})`);
        console.log(`Result: ${parsed.result}`);
        console.log(`Total Moves: ${parsed.moves.length}`);
        
        const result = await analyzer.analyzeGame(aayushPGN, {
            depth: 15,
            numMoves: 5,
            analyzeEveryMove: false,
            analyzeInterval: 5 // Analyze every 5th move for speed
        });
        
        if (result.success) {
            console.log('\n✅ Game analysis successful!');
            console.log('📊 Analysis Summary:');
            console.log(`   Total moves: ${result.data.game.moves.length}`);
            console.log(`   Positions analyzed: ${result.data.summary.analyzedPositions}`);
            console.log(`   Average evaluation: ${analyzer.formatEvaluation(result.data.summary.averageEvaluation)}`);
            console.log(`   Mistakes: ${result.data.summary.mistakes.length}`);
            console.log(`   Blunders: ${result.data.summary.blunders.length}`);
            
            // Show key moments
            if (result.data.summary.blunders.length > 0) {
                console.log('\n❌ Blunders found:');
                result.data.summary.blunders.forEach(blunder => {
                    console.log(`   Move ${blunder.moveNumber}: ${blunder.move}`);
                    console.log(`      Played: ${blunder.coordinateMove}, Expected: ${blunder.expectedMove}`);
                    console.log(`      Evaluation: ${analyzer.formatEvaluation(blunder.evaluation)}`);
                });
            }
            
            if (result.data.summary.mistakes.length > 0) {
                console.log('\n⚠️ Mistakes found:');
                result.data.summary.mistakes.forEach(mistake => {
                    console.log(`   Move ${mistake.moveNumber}: ${mistake.move}`);
                    console.log(`      Played: ${mistake.coordinateMove}, Expected: ${mistake.expectedMove}`);
                    console.log(`      Evaluation: ${analyzer.formatEvaluation(mistake.evaluation)}`);
                });
            }
            
            // Generate and display report
            const report = analyzer.generateReport(result);
            console.log('\n📋 Full Analysis Report:');
            console.log(report);
        } else {
            console.error('❌ Game analysis failed:', result.error);
        }
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    } finally {
        await analyzer.close();
        console.log('✅ Test completed');
    }
}

// Run the test
testAayushGame(); 