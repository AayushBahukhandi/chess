const { spawn } = require('child_process');
const path = require('path');

console.log('🚀 Starting Chess Application with all services...\n');

// Function to start a server
function startServer(name, command, args = [], port) {
    console.log(`📡 Starting ${name} on port ${port}...`);
    
    const child = spawn(command, args, {
        stdio: 'pipe',
        shell: true
    });

    child.stdout.on('data', (data) => {
        console.log(`[${name}] ${data.toString().trim()}`);
    });

    child.stderr.on('data', (data) => {
        console.error(`[${name}] ERROR: ${data.toString().trim()}`);
    });

    child.on('close', (code) => {
        console.log(`[${name}] Process exited with code ${code}`);
    });

    child.on('error', (error) => {
        console.error(`[${name}] Failed to start: ${error.message}`);
    });

    return child;
}

// Start all servers
const servers = [
    { name: 'Enhanced Server', command: 'node', args: ['server-enhanced.js'], port: 8000 },
    { name: 'Stockfish Server', command: 'node', args: ['server-stockfish.js'], port: 3001 },
    { name: 'Match Analysis Web', command: 'node', args: ['match-analysis-web.js'], port: 3002 }
];

const processes = servers.map(server => startServer(server.name, server.command, server.args, server.port));

// Start the main CLI chess app after a short delay
setTimeout(() => {
    console.log('\n🎮 Starting Chess CLI Application...');
    const cliProcess = startServer('Chess CLI', 'node', ['index.js'], 'CLI');
    processes.push(cliProcess);
}, 2000);

console.log('\n✅ All servers started!');
console.log('🌐 Access your application at:');
console.log('   Enhanced API: http://localhost:8000');
console.log('   Stockfish API: http://localhost:3001');
console.log('   Match Analysis Web: http://localhost:3002');
console.log('   Chess CLI: Running in terminal');
console.log('\n📝 Press Ctrl+C to stop all servers\n');

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down all servers...');
    processes.forEach(process => {
        if (process && !process.killed) {
            process.kill('SIGTERM');
        }
    });
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n🛑 Shutting down all servers...');
    processes.forEach(process => {
        if (process && !process.killed) {
            process.kill('SIGTERM');
        }
    });
    process.exit(0);
}); 