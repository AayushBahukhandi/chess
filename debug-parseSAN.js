const Chess = require('./chess.js');

function debugParseSAN() {
    const chess = new Chess();
    
    console.log('🧪 Debugging parseSAN function...');
    
    const testMoves = ['e4', 'e5', 'Nf3', 'Nc6'];
    
    testMoves.forEach(move => {
        console.log(`\n📝 Testing move: ${move}`);
        const parsed = chess.parseSAN(move);
        console.log(`Parsed result:`, parsed);
        
        if (parsed) {
            console.log(`From: row=${parsed.from.row}, col=${parsed.from.col}`);
            console.log(`To: row=${parsed.to.row}, col=${parsed.to.col}`);
            
            // Convert to coordinate notation
            const fromFile = String.fromCharCode(97 + parsed.from.col);
            const fromRank = 8 - parsed.from.row;
            const toFile = String.fromCharCode(97 + parsed.to.col);
            const toRank = 8 - parsed.to.row;
            
            const coordMove = fromFile + fromRank + toFile + toRank;
            console.log(`Coordinate move: ${coordMove}`);
            
            // Test if the move is legal
            const legal = chess.isMoveLegal(parsed.from, parsed.to);
            console.log(`Legal: ${legal}`);
            
            // Test making the move
            const success = chess.makeMove(coordMove);
            console.log(`Move success: ${success}`);
            
            if (success) {
                console.log('Board after move:');
                chess.displayBoard();
            }
            
            // Reset board
            chess.board = chess.initializeBoard();
            chess.currentPlayer = 'w';
        }
    });
}

debugParseSAN(); 