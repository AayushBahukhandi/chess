class Chess {
    constructor() {
        this.board = this.initializeBoard();
        this.currentPlayer = 'w'; // 'w' for white, 'b' for black
        this.moveCount = 1;
        this.halfMoveClock = 0;
        this.castlingRights = 'KQkq';
        this.enPassantTarget = '-';
        this.moveHistory = [];
    }

    initializeBoard() {
        // Initialize empty board
        const board = Array(8).fill(null).map(() => Array(8).fill(''));
        
        // Set up initial piece positions
        const initialSetup = [
            ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'],
            ['p', 'p', 'p', 'p', 'p', 'p', 'p', 'p'],
            ['', '', '', '', '', '', '', ''],
            ['', '', '', '', '', '', '', ''],
            ['', '', '', '', '', '', '', ''],
            ['', '', '', '', '', '', '', ''],
            ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P'],
            ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R']
        ];
        
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                board[row][col] = initialSetup[row][col];
            }
        }
        
        return board;
    }

    // Get piece color
    getPieceColor(piece) {
        if (!piece) return null;
        return piece === piece.toUpperCase() ? 'w' : 'b';
    }

    // Check if a square is within board bounds
    isWithinBounds(row, col) {
        return row >= 0 && row < 8 && col >= 0 && col < 8;
    }

    // Find king position
    findKing(color) {
        const kingPiece = color === 'w' ? 'K' : 'k';
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                if (this.board[row][col] === kingPiece) {
                    return { row, col };
                }
            }
        }
        return null;
    }

    // Check if a square is under attack
    isSquareUnderAttack(row, col, attackingColor) {
        const directions = [
            // Rook and Queen moves (horizontal/vertical)
            [-1, 0], [1, 0], [0, -1], [0, 1],
            // Bishop and Queen moves (diagonal)
            [-1, -1], [-1, 1], [1, -1], [1, 1],
            // Knight moves
            [-2, -1], [-2, 1], [-1, -2], [-1, 2],
            [1, -2], [1, 2], [2, -1], [2, 1],
            // Pawn attacks
            ...(attackingColor === 'w' ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]])
        ];

        for (let [dRow, dCol] of directions) {
            let newRow = row + dRow;
            let newCol = col + dCol;
            
            if (!this.isWithinBounds(newRow, newCol)) continue;
            
            const piece = this.board[newRow][newCol];
            if (!piece) continue;
            
            const pieceColor = this.getPieceColor(piece);
            if (pieceColor !== attackingColor) continue;
            
            const pieceType = piece.toLowerCase();
            
            // Check if this piece can attack the square
            if (this.canPieceAttackSquare(newRow, newCol, row, col, pieceType, attackingColor)) {
                return true;
            }
        }
        
        return false;
    }

    // Check if a piece can attack a specific square
    canPieceAttackSquare(fromRow, fromCol, toRow, toCol, pieceType, color) {
        const dRow = toRow - fromRow;
        const dCol = toCol - fromCol;
        
        switch (pieceType) {
            case 'p': // Pawn
                if (color === 'w') {
                    return (dRow === -1 && Math.abs(dCol) === 1);
                } else {
                    return (dRow === 1 && Math.abs(dCol) === 1);
                }
                
            case 'r': // Rook
                return (dRow === 0 || dCol === 0) && !this.hasObstacleBetween(fromRow, fromCol, toRow, toCol);
                
            case 'n': // Knight
                return (Math.abs(dRow) === 2 && Math.abs(dCol) === 1) || 
                       (Math.abs(dRow) === 1 && Math.abs(dCol) === 2);
                
            case 'b': // Bishop
                return (Math.abs(dRow) === Math.abs(dCol)) && !this.hasObstacleBetween(fromRow, fromCol, toRow, toCol);
                
            case 'q': // Queen
                return ((dRow === 0 || dCol === 0) || (Math.abs(dRow) === Math.abs(dCol))) && 
                       !this.hasObstacleBetween(fromRow, fromCol, toRow, toCol);
                
            case 'k': // King
                return Math.abs(dRow) <= 1 && Math.abs(dCol) <= 1;
        }
        
        return false;
    }

    // Check if there's an obstacle between two squares
    hasObstacleBetween(fromRow, fromCol, toRow, toCol) {
        const dRow = toRow - fromRow;
        const dCol = toCol - fromCol;
        
        const stepRow = dRow === 0 ? 0 : dRow / Math.abs(dRow);
        const stepCol = dCol === 0 ? 0 : dCol / Math.abs(dCol);
        
        let currentRow = fromRow + stepRow;
        let currentCol = fromCol + stepCol;
        
        while (currentRow !== toRow || currentCol !== toCol) {
            if (this.board[currentRow][currentCol] !== '') {
                return true;
            }
            currentRow += stepRow;
            currentCol += stepCol;
        }
        
        return false;
    }

    // Check if king is in check
    isKingInCheck(color) {
        const kingPos = this.findKing(color);
        if (!kingPos) return false;
        
        return this.isSquareUnderAttack(kingPos.row, kingPos.col, color === 'w' ? 'b' : 'w');
    }

    // Check if a move is legal
    isMoveLegal(from, to) {
        const piece = this.board[from.row][from.col];
        if (!piece) return false;
        
        const pieceColor = this.getPieceColor(piece);
        if (pieceColor !== this.currentPlayer) return false;
        
        const targetPiece = this.board[to.row][to.col];
        if (targetPiece && this.getPieceColor(targetPiece) === pieceColor) return false;
        
        // Check if the move follows piece movement rules
        if (!this.isValidPieceMove(from, to, piece)) return false;
        
        // Make the move temporarily
        const originalTarget = this.board[to.row][to.col];
        this.board[to.row][to.col] = piece;
        this.board[from.row][from.col] = '';
        
        // Check if this leaves the king in check
        const leavesKingInCheck = this.isKingInCheck(pieceColor);
        
        // Undo the move
        this.board[from.row][from.col] = piece;
        this.board[to.row][to.col] = originalTarget;
        
        return !leavesKingInCheck;
    }

    // Check if a piece move is valid according to chess rules
    isValidPieceMove(from, to, piece) {
        const pieceType = piece.toLowerCase();
        const dRow = to.row - from.row;
        const dCol = to.col - from.col;
        const pieceColor = this.getPieceColor(piece);
        
        switch (pieceType) {
            case 'p': // Pawn
                return this.isValidPawnMove(from, to, pieceColor);
                
            case 'r': // Rook
                return (dRow === 0 || dCol === 0) && !this.hasObstacleBetween(from.row, from.col, to.row, to.col);
                
            case 'n': // Knight
                return (Math.abs(dRow) === 2 && Math.abs(dCol) === 1) || 
                       (Math.abs(dRow) === 1 && Math.abs(dCol) === 2);
                
            case 'b': // Bishop
                return (Math.abs(dRow) === Math.abs(dCol)) && !this.hasObstacleBetween(from.row, from.col, to.row, to.col);
                
            case 'q': // Queen
                return ((dRow === 0 || dCol === 0) || (Math.abs(dRow) === Math.abs(dCol))) && 
                       !this.hasObstacleBetween(from.row, from.col, to.row, to.col);
                
            case 'k': // King
                return Math.abs(dRow) <= 1 && Math.abs(dCol) <= 1;
        }
        
        return false;
    }

    // Check if pawn move is valid
    isValidPawnMove(from, to, color) {
        const dRow = to.row - from.row;
        const dCol = to.col - from.col;
        const targetPiece = this.board[to.row][to.col];
        
        if (color === 'w') {
            // White pawns move up (negative row direction)
            if (dRow > 0) return false;
            
            // Forward move
            if (dCol === 0) {
                if (targetPiece !== '') return false;
                if (dRow === -1) return true;
                if (dRow === -2 && from.row === 6 && this.board[5][from.col] === '') return true;
                return false;
            }
            
            // Capture move
            if (Math.abs(dCol) === 1 && dRow === -1) {
                return targetPiece !== '' && this.getPieceColor(targetPiece) === 'b';
            }
        } else {
            // Black pawns move down (positive row direction)
            if (dRow < 0) return false;
            
            // Forward move
            if (dCol === 0) {
                if (targetPiece !== '') return false;
                if (dRow === 1) return true;
                if (dRow === 2 && from.row === 1 && this.board[2][from.col] === '') return true;
                return false;
            }
            
            // Capture move
            if (Math.abs(dCol) === 1 && dRow === 1) {
                return targetPiece !== '' && this.getPieceColor(targetPiece) === 'w';
            }
        }
        
        return false;
    }

    // Parse standard algebraic notation (SAN) to board coordinates
    parseSAN(san) {
        // Handle castling
        if (san === 'O-O' || san === '0-0') {
            return this.parseCastling('kingside');
        }
        if (san === 'O-O-O' || san === '0-0-0') {
            return this.parseCastling('queenside');
        }
        
        // Handle pawn moves (e4, exd5, e8=Q)
        if (/^[a-h][1-8](=[QRBN])?$/.test(san)) {
            return this.parsePawnMove(san);
        }
        
        // Handle piece moves (Nf3, Nxf3, Nbd7, N1f3)
        if (/^[KQRBN][a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?$/.test(san)) {
            return this.parsePieceMove(san);
        }
        
        return null;
    }

    // Parse castling moves
    parseCastling(side) {
        const row = this.currentPlayer === 'w' ? 7 : 0;
        const kingCol = 4;
        
        if (side === 'kingside') {
            return {
                from: { row, col: kingCol },
                to: { row, col: 6 }
            };
        } else {
            return {
                from: { row, col: kingCol },
                to: { row, col: 2 }
            };
        }
    }

    // Parse pawn moves
    parsePawnMove(san) {
        const file = san.charCodeAt(0) - 97;
        const rank = 8 - parseInt(san[1]);
        const isCapture = san.includes('x');
        
        if (isCapture) {
            // Handle captures like exd5
            const fromFile = san.charCodeAt(0) - 97;
            const toFile = san.charCodeAt(2) - 97;
            const toRank = 8 - parseInt(san[3]);
            
            // Determine from rank based on current player
            const fromRank = this.currentPlayer === 'w' ? rank + 1 : rank - 1;
            
            return {
                from: { row: fromRank, col: fromFile },
                to: { row: toRank, col: toFile }
            };
        } else {
            // Handle simple pawn moves like e4
            const fromFile = file;
            // For white pawns: e4 means from e2 (row 6) to e4 (row 4)
            // For black pawns: e5 means from e7 (row 1) to e5 (row 3)
            const fromRank = this.currentPlayer === 'w' ? 6 : 1;
            const toRank = rank;
            
            return {
                from: { row: fromRank, col: fromFile },
                to: { row: toRank, col: file }
            };
        }
    }

    // Parse piece moves
    parsePieceMove(san) {
        const pieceType = san[0];
        const isCapture = san.includes('x');
        
        // Extract destination square
        let destIndex = san.length - 1;
        if (san.includes('=')) destIndex -= 2; // Account for promotion
        
        const toFile = san.charCodeAt(destIndex - 1) - 97;
        const toRank = 8 - parseInt(san[destIndex]);
        
        // Find the piece that can make this move
        const piece = this.currentPlayer === 'w' ? pieceType.toUpperCase() : pieceType.toLowerCase();
        
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                if (this.board[row][col] === piece) {
                    const from = { row, col };
                    const to = { row: toRank, col: toFile };
                    
                    // Check if this piece can legally move to the destination
                    if (this.isValidPieceMove(from, to, piece)) {
                        // Make temporary move to check if it's legal
                        const originalTarget = this.board[to.row][to.col];
                        this.board[to.row][to.col] = piece;
                        this.board[from.row][from.col] = '';
                        
                        const isLegal = !this.isKingInCheck(this.currentPlayer);
                        
                        // Restore board
                        this.board[from.row][from.col] = piece;
                        this.board[to.row][to.col] = originalTarget;
                        
                        if (isLegal) {
                            return { from, to };
                        }
                    }
                }
            }
        }
        
        return null;
    }

    // Enhanced move parsing that supports both formats
    parseMove(move) {
        // Try standard algebraic notation first
        const sanResult = this.parseSAN(move);
        if (sanResult) {
            return sanResult;
        }
        
        // Fall back to coordinate notation (e2e4)
        if (move.length < 4) return null;
        
        const fromFile = move.charCodeAt(0) - 97; // 'a' = 0, 'b' = 1, etc.
        const fromRank = 8 - parseInt(move[1]);
        const toFile = move.charCodeAt(2) - 97;
        const toRank = 8 - parseInt(move[3]);
        
        if (fromFile < 0 || fromFile > 7 || fromRank < 0 || fromRank > 7 ||
            toFile < 0 || toFile > 7 || toRank < 0 || toRank > 7) {
            return null;
        }
        
        return { from: { row: fromRank, col: fromFile }, to: { row: toRank, col: toFile } };
    }

    // Make a move on the board
    makeMove(move) {
        const parsed = this.parseMove(move);
        if (!parsed) return false;
        
        const { from, to } = parsed;
        
        if (!this.isMoveLegal(from, to)) return false;
        
        const piece = this.board[from.row][from.col];
        const capturedPiece = this.board[to.row][to.col];
        
        // Store FEN before the move
        const fenBefore = this.generateFEN();
        
        // Make the move
        this.board[to.row][to.col] = piece;
        this.board[from.row][from.col] = '';
        
        // Update game state
        this.currentPlayer = this.currentPlayer === 'w' ? 'b' : 'w';
        if (this.currentPlayer === 'w') this.moveCount++;
        
        // Update half-move clock
        if (capturedPiece || piece.toLowerCase() === 'p') {
            this.halfMoveClock = 0;
        } else {
            this.halfMoveClock++;
        }
        
        // Store move in history
        this.moveHistory.push({
            move: move,
            piece: piece,
            captured: capturedPiece,
            from: from,
            to: to,
            fenBefore: fenBefore
        });
        
        return true;
    }

    // Generate FEN string
    generateFEN() {
        let fen = '';
        
        // Board position
        for (let row = 0; row < 8; row++) {
            let emptyCount = 0;
            for (let col = 0; col < 8; col++) {
                const piece = this.board[row][col];
                if (piece === '') {
                    emptyCount++;
                } else {
                    if (emptyCount > 0) {
                        fen += emptyCount;
                        emptyCount = 0;
                    }
                    fen += piece;
                }
            }
            if (emptyCount > 0) {
                fen += emptyCount;
            }
            if (row < 7) fen += '/';
        }
        
        // Active color
        fen += ' ' + this.currentPlayer;
        
        // Castling availability
        fen += ' ' + this.castlingRights;
        
        // En passant target square
        fen += ' ' + this.enPassantTarget;
        
        // Halfmove clock
        fen += ' ' + this.halfMoveClock;
        
        // Fullmove number
        fen += ' ' + this.moveCount;
        
        return fen;
    }

    // Display the board
    displayBoard() {
        console.log('\n  a b c d e f g h');
        console.log('  ---------------');
        
        for (let row = 0; row < 8; row++) {
            let line = (8 - row) + ' ';
            for (let col = 0; col < 8; col++) {
                const piece = this.board[row][col];
                if (piece === '') {
                    line += '. ';
                } else {
                    line += piece + ' ';
                }
            }
            line += (8 - row);
            console.log(line);
        }
        
        console.log('  ---------------');
        console.log('  a b c d e f g h');
        console.log(`Current player: ${this.currentPlayer === 'w' ? 'White' : 'Black'}`);
        
        // Check status
        if (this.isKingInCheck(this.currentPlayer)) {
            console.log(`⚠️  ${this.currentPlayer === 'w' ? 'White' : 'Black'} is in CHECK!`);
        }
        
        console.log(`FEN: ${this.generateFEN()}\n`);
    }

    // Set a custom position (for testing)
    setCustomPosition(fen) {
        const parts = fen.split(' ');
        if (parts.length < 6) return false;
        
        const position = parts[0];
        const ranks = position.split('/');
        
        if (ranks.length !== 8) return false;
        
        // Clear the board
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                this.board[row][col] = '';
            }
        }
        
        // Parse the position
        for (let row = 0; row < 8; row++) {
            let col = 0;
            for (let char of ranks[row]) {
                if (char >= '1' && char <= '8') {
                    const count = parseInt(char);
                    for (let i = 0; i < count; i++) {
                        this.board[row][col] = '';
                        col++;
                    }
                } else {
                    this.board[row][col] = char;
                    col++;
                }
            }
        }
        
        // Set game state
        this.currentPlayer = parts[1];
        this.castlingRights = parts[2];
        this.enPassantTarget = parts[3];
        this.halfMoveClock = parseInt(parts[4]) || 0;
        this.moveCount = parseInt(parts[5]) || 1;
        this.moveHistory = [];
        
        return true;
    }

    // Get all legal moves for a position
    getLegalMoves() {
        const legalMoves = [];
        
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const piece = this.board[row][col];
                if (piece && this.getPieceColor(piece) === this.currentPlayer) {
                    for (let toRow = 0; toRow < 8; toRow++) {
                        for (let toCol = 0; toCol < 8; toCol++) {
                            const from = { row, col };
                            const to = { row: toRow, col: toCol };
                            
                            if (this.isMoveLegal(from, to)) {
                                const fromSquare = String.fromCharCode(97 + col) + (8 - row);
                                const toSquare = String.fromCharCode(97 + toCol) + (8 - toRow);
                                legalMoves.push(fromSquare + toSquare);
                            }
                        }
                    }
                }
            }
        }
        
        return legalMoves;
    }
}

module.exports = Chess; 