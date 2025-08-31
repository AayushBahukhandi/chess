const readline = require('readline');
const Chess = require('./chess');
const StockfishEnhanced = require('./stockfish-enhanced');

class ChessApp {
    constructor() {
        this.chess = new Chess();
        this.stockfish = new StockfishEnhanced();
        this.rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });
    }

    async start() {
        console.log('♔ Chess with Stockfish Analysis ♔');
        console.log('='.repeat(40));
        console.log('Commands:');
        console.log('  move                    - Get Stockfish analysis for current position');
        console.log('  move <move>             - Make a move (e4, Nf3, e2e4, etc.)');
        console.log('  eval <move>             - Evaluate a specific move (e4, Nf3, etc.)');
        console.log('  moves                   - Show all legal moves for current position');
        console.log('  fen <fen_string>        - Set custom position');
        console.log('  reset                   - Reset to starting position');
        console.log('  help                    - Show this help');
        console.log('  quit                    - Exit the application');
        console.log('='.repeat(40));

        this.chess.displayBoard();
        this.prompt();
    }

    prompt() {
        this.rl.question('\nEnter command: ', async (input) => {
            const command = input.trim().toLowerCase();
            
            try {
                await this.handleCommand(command);
            } catch (error) {
                console.log(`❌ Error: ${error.message}`);
            }
            
            this.prompt();
        });
    }

    async handleCommand(command) {
        const parts = command.split(' ');
        const cmd = parts[0];

        switch (cmd) {
            case 'move':
                if (parts.length === 1) {
                    await this.analyzePosition();
                } else if (parts.length === 2) {
                    await this.makeMove(parts[1]);
                } else {
                    console.log('❌ Invalid move format. Use: move <move> (e.g., move e4)');
                }
                break;

            case 'eval':
                if (parts.length === 2) {
                    await this.evaluateMove(parts[1]);
                } else {
                    console.log('❌ Please provide a move to evaluate. Use: eval <move> (e.g., eval e4)');
                }
                break;

            case 'moves':
                await this.showLegalMoves();
                break;

            case 'fen':
                if (parts.length >= 2) {
                    const fen = parts.slice(1).join(' ');
                    this.setCustomPosition(fen);
                } else {
                    console.log('❌ Please provide a FEN string');
                }
                break;

            case 'reset':
                this.chess = new Chess();
                this.chess.displayBoard();
                break;

            case 'help':
                this.showHelp();
                break;

            case 'quit':
            case 'exit':
                console.log('👋 Goodbye!');
                this.rl.close();
                process.exit(0);
                break;

            default:
                console.log('❌ Unknown command. Type "help" for available commands.');
        }
    }

    async analyzePosition() {
        console.log('\n🔄 Analyzing position...');
        
        const fen = this.chess.generateFEN();
        console.log(`📋 FEN: ${fen}`);
        
        const result = await this.stockfish.analyzePosition(fen, 15, 5);
        this.stockfish.displayAnalysis(result);
        
        // Show the board after analysis
        this.chess.displayBoard();
    }

    async evaluateMove(moveString) {
        console.log(`\n🔍 Evaluating move: ${moveString}`);
        
        const fen = this.chess.generateFEN();
        const result = await this.stockfish.analyzePosition(fen, 15, 5);
        
        if (!result.success) {
            console.log(`❌ Analysis failed: ${result.error}`);
            return;
        }
        
        // Parse the move to get coordinate format
        const parsed = this.chess.parseMove(moveString);
        if (!parsed) {
            console.log(`❌ Invalid move format: ${moveString}`);
            return;
        }
        
        const coordMove = parsed.from.col + parsed.from.row + parsed.to.col + parsed.to.row;
        const evaluation = this.stockfish.evaluateMove(result, coordMove);
        
        if (!evaluation.found) {
            console.log(`❌ Move ${moveString} not found in top 5 moves`);
            console.log('💡 Try running "move" to see all top moves');
            return;
        }
        
        const emoji = this.stockfish.getClassificationEmoji(evaluation.classification);
        const color = this.stockfish.getClassificationColor(evaluation.classification);
        const resetColor = '\x1b[0m';
        
        console.log('\n📊 Move Evaluation:');
        console.log('='.repeat(40));
        console.log(`Move: ${moveString}`);
        console.log(`Rank: ${evaluation.rank}/5`);
        console.log(`Evaluation: ${this.stockfish.formatEvaluation(evaluation.evaluation)}`);
        console.log(`${emoji} ${color}${evaluation.classification.toUpperCase()}${resetColor}`);
        console.log(`Message: ${evaluation.message}`);
        console.log('='.repeat(40));
    }

    async evaluateLastMove(moveString) {
        // Get the position before the move was made
        const previousFen = this.chess.moveHistory.length > 0 ? 
            this.chess.moveHistory[this.chess.moveHistory.length - 1].fenBefore : 
            'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
        
        const result = await this.stockfish.analyzePosition(previousFen, 15, 5);
        
        if (!result.success) {
            return;
        }
        
        // Parse the move to get coordinate format
        const parsed = this.chess.parseMove(moveString);
        if (!parsed) {
            return;
        }
        
        const coordMove = parsed.from.col + parsed.from.row + parsed.to.col + parsed.to.row;
        const evaluation = this.stockfish.evaluateMove(result, coordMove);
        
        if (evaluation.found) {
            const emoji = this.stockfish.getClassificationEmoji(evaluation.classification);
            const color = this.stockfish.getClassificationColor(evaluation.classification);
            const resetColor = '\x1b[0m';
            
            console.log(`\n${emoji} ${color}${evaluation.classification.toUpperCase()}${resetColor}: ${evaluation.message}`);
        }
    }

    async makeMove(move) {
        // First check with local validation
        const parsed = this.chess.parseMove(move);
        if (!parsed) {
            console.log(`❌ Invalid move format: ${move}`);
            console.log('   Supported formats: e4, Nf3, e2e4, etc.');
            return;
        }

        // Check basic conditions first
        const piece = this.chess.board[parsed.from.row][parsed.from.col];
        if (!piece) {
            console.log(`❌ No piece at source square: ${move.substring(0, 2)}`);
            return;
        }

        const pieceColor = this.chess.getPieceColor(piece);
        if (pieceColor !== this.chess.currentPlayer) {
            console.log(`❌ Wrong turn: ${pieceColor === 'w' ? 'White' : 'Black'} piece, but it's ${this.chess.currentPlayer === 'w' ? 'White' : 'Black'}'s turn`);
            return;
        }

        // Try Stockfish validation first
        console.log('🔍 Validating move with Stockfish...');
        const fen = this.chess.generateFEN();
        const stockfishValidation = await this.stockfish.validateMove(fen, move);
        
        if (stockfishValidation === null) {
            // Stockfish validation failed, fall back to local validation
            console.log('⚠️  Stockfish unavailable, using local validation...');
            if (!this.chess.isMoveLegal(parsed.from, parsed.to)) {
                console.log(`❌ Invalid move: ${move}`);
                this.showMoveErrorDetails(move, parsed);
                return;
            }
        } else if (!stockfishValidation) {
            // Stockfish says the move is illegal
            console.log(`❌ Stockfish validation failed: ${move} is not a legal move`);
            
            // Get legal moves from Stockfish
            const stockfishLegalMoves = await this.stockfish.getLegalMoves(fen);
            if (stockfishLegalMoves.length > 0) {
                console.log('📋 Legal moves according to Stockfish:');
                stockfishLegalMoves.slice(0, 10).forEach(m => console.log(`   ${m}`));
                if (stockfishLegalMoves.length > 10) {
                    console.log(`   ... and ${stockfishLegalMoves.length - 10} more`);
                }
            }
            return;
        }

        // Move is valid, execute it
        if (this.chess.makeMove(move)) {
            console.log(`✅ Move ${move} executed successfully`);
            
            // Evaluate the move that was just made
            await this.evaluateLastMove(move);
            
            this.chess.displayBoard();
        } else {
            console.log(`❌ Failed to execute move: ${move}`);
        }
    }

    showMoveErrorDetails(move, parsed) {
        const piece = this.chess.board[parsed.from.row][parsed.from.col];
        
        // Check if the move is blocked or illegal
        if (!this.chess.isValidPieceMove(parsed.from, parsed.to, piece)) {
            console.log('   Move violates piece movement rules');
            return;
        }
        
        // Check if the move would leave the king in check
        const originalTarget = this.chess.board[parsed.to.row][parsed.to.col];
        this.chess.board[parsed.to.row][parsed.to.col] = piece;
        this.chess.board[parsed.from.row][parsed.from.col] = '';
        
        if (this.chess.isKingInCheck(this.chess.getPieceColor(piece))) {
            console.log('   Move would leave king in check');
        }
        
        // Restore the board
        this.chess.board[parsed.from.row][parsed.from.col] = piece;
        this.chess.board[parsed.to.row][parsed.to.col] = originalTarget;
        
        // Show available legal moves for this piece
        console.log('   Available legal moves for this piece:');
        const legalMoves = this.chess.getLegalMoves();
        const pieceMoves = legalMoves.filter(m => m.startsWith(move.substring(0, 2)));
        if (pieceMoves.length > 0) {
            pieceMoves.slice(0, 10).forEach(m => console.log(`     ${m}`));
            if (pieceMoves.length > 10) {
                console.log(`     ... and ${pieceMoves.length - 10} more`);
            }
        } else {
            console.log('     No legal moves available for this piece');
        }
    }

    setCustomPosition(fen) {
        if (this.chess.setCustomPosition(fen)) {
            console.log('✅ Custom position set successfully');
            this.chess.displayBoard();
        } else {
            console.log('❌ Invalid FEN string');
        }
    }

    async showLegalMoves() {
        console.log(`\n📋 Legal moves for ${this.chess.currentPlayer === 'w' ? 'White' : 'Black'}:`);
        console.log('='.repeat(40));
        
        // Try to get moves from Stockfish first
        const fen = this.chess.generateFEN();
        const stockfishMoves = await this.stockfish.getLegalMoves(fen);
        
        let legalMoves;
        if (stockfishMoves.length > 0) {
            console.log('🎯 Using Stockfish validation');
            legalMoves = stockfishMoves;
        } else {
            console.log('⚠️  Stockfish unavailable, using local validation');
            legalMoves = this.chess.getLegalMoves();
        }
        
        if (legalMoves.length === 0) {
            console.log('❌ No legal moves available!');
            if (this.chess.isKingInCheck(this.chess.currentPlayer)) {
                console.log('♔ Checkmate!');
            } else {
                console.log('🤝 Stalemate!');
            }
        } else {
            // Group moves by piece type
            const movesByPiece = {};
            legalMoves.forEach(move => {
                const fromSquare = move.substring(0, 2);
                const piece = this.chess.board[8 - parseInt(fromSquare[1])][fromSquare.charCodeAt(0) - 97];
                const pieceType = piece.toLowerCase();
                const pieceName = {
                    'p': 'Pawn',
                    'r': 'Rook',
                    'n': 'Knight',
                    'b': 'Bishop',
                    'q': 'Queen',
                    'k': 'King'
                }[pieceType];
                
                if (!movesByPiece[pieceName]) {
                    movesByPiece[pieceName] = [];
                }
                movesByPiece[pieceName].push(move);
            });
            
            Object.entries(movesByPiece).forEach(([pieceName, moves]) => {
                console.log(`${pieceName}s: ${moves.join(', ')}`);
            });
        }
        
        console.log('='.repeat(40));
    }

    showHelp() {
        console.log('\n♔ Chess with Stockfish Analysis - Help ♔');
        console.log('='.repeat(50));
        console.log('Commands:');
        console.log('  move                    - Get Stockfish analysis for current position');
        console.log('  move <move>             - Make a move (see formats below)');
        console.log('  eval <move>             - Evaluate a specific move (e4, Nf3, etc.)');
        console.log('  moves                   - Show all legal moves for current position');
        console.log('  fen <fen_string>        - Set custom position');
        console.log('  reset                   - Reset to starting position');
        console.log('  help                    - Show this help');
        console.log('  quit                    - Exit the application');
        console.log('');
        console.log('Move Formats:');
        console.log('  Standard Algebraic Notation (SAN):');
        console.log('    e4, d5, Nf3, Bxe4, O-O, exd5');
        console.log('  Coordinate Notation:');
        console.log('    e2e4, d7d5, g1f3, f1xe4');
        console.log('');
        console.log('FEN Format:');
        console.log('  <position> <active_color> <castling> <en_passant> <halfmove> <fullmove>');
        console.log('  Example: rn1q1rk1/pp2b1pp/2p2n2/3p1pB1/3P4/1QP2N2/PP1N1PPP/R4RK1 b - - 1 11');
        console.log('='.repeat(50));
    }
}

// Handle process termination
process.on('SIGINT', () => {
    console.log('\n👋 Goodbye!');
    process.exit(0);
});

// Start the application
const app = new ChessApp();
app.start().catch(console.error);