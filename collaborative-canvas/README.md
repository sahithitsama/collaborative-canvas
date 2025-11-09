# Collaborative Canvas

Simple multi-user collaborative drawing demo (vanilla JS + Node.js + Socket.io)

## Quick start
1. unzip (if needed)
2. npm install
3. npm start
4. Open multiple browser windows to http://localhost:3000 and use the same room name to collaborate.

## Features
- Brush & eraser, color and width controls
- Real-time streaming of strokes (chunked)
- Cursor indicators for other users
- Global undo/redo (simple last-op undo across users)
- Room support (enter room name in the topbar)

## Known limitations
- In-memory storage (no persistence)
- Simple undo semantics (undos the last visible operation globally)
- Redraw strategy redraws entire history on changes (could be optimized)
- No authentication

## Time spent
~2 hours (demo-quality implementation)

