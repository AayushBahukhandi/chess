// Stockfish Engine Configuration
module.exports = {
    // Timeout settings (in milliseconds)
    timeouts: {
        default: 10000,           // 10 seconds for regular commands
        analysis: {
            depth5: 15000,        // 15 seconds for depth 5
            depth10: 30000,       // 30 seconds for depth 10
            depth15: 60000,       // 1 minute for depth 15
            depth20: 120000,      // 2 minutes for depth 20
            depth25: 300000,      // 5 minutes for depth 25
            depth30: 600000,      // 10 minutes for depth 30
            depth35: 900000,      // 15 minutes for depth 35
            depth40: 1800000,     // 30 minutes for depth 40
            max: 3600000          // Maximum 60 minutes (1 hour)
        }
    },
    
    // Analysis settings
    analysis: {
        defaultDepth: 15,
        maxDepth: 40,             // Increased max depth
        minDepth: 5,
        defaultNumMoves: 5,
        maxNumMoves: 10
    },
    
    // Fallback strategy
    fallback: {
        enabled: true,
        depthReduction: 5,        // Reduce depth by 5 each fallback
        minFallbackDepth: 5,      // Minimum depth to try
        maxFallbackAttempts: 3    // Maximum number of fallback attempts
    },
    
    // Engine settings
    engine: {
        maxRetries: 3,
        retryDelay: 1000,         // 1 second between retries
        initializationTimeout: 5000 // 5 seconds to initialize
    },
    
    // Performance settings
    performance: {
        enableAdaptiveTimeouts: true,
        enableFallbackStrategy: true,
        enableStopOnTimeout: false, // Disable stopping on timeout for deep analysis
        allowUnlimitedTime: true   // Allow unlimited time for very deep analysis
    }
}; 