const Chess = require('./chess.js');

function debugMoves() {
    const chess = new Chess();
    
    console.log('🧪 Debugging move conversion...');
    
    // Test e4 move
    console.log('\n📝 Testing e4 move:');
    console.log('Current board state:');
    chess.displayBoard();
    
    const e4Move = 'e2e4';
    console.log(`\nTrying move: ${e4Move}`);
    const result = chess.makeMove(e4Move);
    console.log(`Move result: ${result}`);
    
    if (result) {
        console.log('Board after e4:');
        chess.displayBoard();
    }
    
    // Reset and test with different format
    chess.board = chess.initializeBoard();
    chess.currentPlayer = 'w';
    
    console.log('\n📝 Testing e4 move with different format:');
    const e4Move2 = 'e3e4';
    console.log(`Trying move: ${e4Move2}`);
    const result2 = chess.makeMove(e4Move2);
    console.log(`Move result: ${result2}`);
    
    if (result2) {
        console.log('Board after e4:');
        chess.displayBoard();
    }
    
    // Test what the chess.js expects
    console.log('\n📝 Testing what chess.js expects:');
    const testMoves = ['e2e4', 'e3e4', 'e1e4', 'e4e4'];
    
    testMoves.forEach(move => {
        chess.board = chess.initializeBoard();
        chess.currentPlayer = 'w';
        const parsed = chess.parseMove(move);
        console.log(`Move: ${move}, Parsed:`, parsed);
        if (parsed) {
            const legal = chess.isMoveLegal(parsed.from, parsed.to);
            console.log(`  Legal: ${legal}`);
        }
    });
}

debugMoves(); 