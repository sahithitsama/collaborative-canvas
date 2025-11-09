const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const rooms = require('./rooms');
const state = require('./drawing-state');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors:{ origin:'*' } });

app.use(express.static(__dirname + '/../client'));

io.on('connection', (socket) => {
  console.log('conn', socket.id);
  socket.on('join', ({room})=>{
    room = room || 'main';
    socket.join(room);
    rooms.addUser(room, socket.id);
    // send history to this socket
    const ops = state.getRoomOps(room);
    io.to(socket.id).emit('history', {ops, userCount: rooms.count(room)});
    io.to(room).emit('user-list', rooms.count(room));
  });

  socket.on('stroke', ({room, op})=>{
    room = room || 'main';
    // full op finalize
    state.pushOp(room, op);
    io.to(room).emit('op', op);
  });

  socket.on('stroke-chunk', ({room, op})=>{
    room = room || 'main';
    // merge chunk into room state as partial op (upsert)
    state.upsertOp(room, op);
    io.to(room).emit('op-chunk', op);
  });

  socket.on('pointer', ({room, pos, meta})=>{
    room = room || 'main';
    socket.to(room).emit('cursor', {userId: socket.id, pos, meta});
  });

  socket.on('undo', ({room})=>{
    room = room || 'main';
    const res = state.undo(room, socket.id);
    if(res) io.to(room).emit('op-removed', res);
  });

  socket.on('redo', ({room})=>{
    room = room || 'main';
    const res = state.redo(room, socket.id);
    if(res) io.to(room).emit('op-removed', res);
  });

  socket.on('disconnecting', ()=>{
    const roomsJoined = Array.from(socket.rooms).filter(r=> r !== socket.id);
    for(const r of roomsJoined) rooms.removeUser(r, socket.id);
  });

  socket.on('disconnect', ()=>{
    console.log('dc', socket.id);
    // broadcast updated lists
    for(const r of Object.keys(rooms.list)){
      io.to(r).emit('user-list', rooms.count(r));
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, ()=> console.log('Server listening on', PORT));
