const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 8000;

// MIME types for different file extensions
const mimeTypes = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
    // Parse the URL
    const parsedUrl = url.parse(req.url);
    let pathname = parsedUrl.pathname;
    
    // Default to index.html if root is requested
    if (pathname === '/') {
        pathname = '/index.html';
    }
    
    // Get the file path
    const filePath = path.join(__dirname, pathname);
    
    // Get file extension
    const extname = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[extname] || 'application/octet-stream';
    
    // Read the file
    fs.readFile(filePath, (err, data) => {
        if (err) {
            if (err.code === 'ENOENT') {
                // File not found
                res.writeHead(404, { 'Content-Type': 'text/html' });
                res.end(`
                    <html>
                        <head><title>404 - File Not Found</title></head>
                        <body>
                            <h1>404 - File Not Found</h1>
                            <p>The requested file ${pathname} was not found.</p>
                            <p><a href="/">Go to Chess App</a></p>
                        </body>
                    </html>
                `);
            } else {
                // Server error
                res.writeHead(500, { 'Content-Type': 'text/html' });
                res.end(`
                    <html>
                        <head><title>500 - Server Error</title></head>
                        <body>
                            <h1>500 - Server Error</h1>
                            <p>An error occurred while processing your request.</p>
                        </body>
                    </html>
                `);
            }
            return;
        }
        
        // Success - send the file
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(data);
    });
});

server.listen(PORT, () => {
    console.log(`🎯 Node.js HTTP Server running at:`);
    console.log(`   🌐 http://localhost:${PORT}`);
    console.log(`   📁 Serving files from: ${__dirname}`);
    console.log(`   ♔ Chess App: http://localhost:${PORT}/index.html`);
    console.log(`\n📋 Available files:`);
    
    // List available files
    fs.readdir(__dirname, (err, files) => {
        if (!err) {
            files.forEach(file => {
                if (file.endsWith('.html') || file.endsWith('.js') || file.endsWith('.css')) {
                    console.log(`   📄 ${file}`);
                }
            });
        }
    });
    
    console.log(`\n⏹️  Press Ctrl+C to stop the server`);
});

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down server...');
    server.close(() => {
        console.log('✅ Server stopped');
        process.exit(0);
    });
}); 