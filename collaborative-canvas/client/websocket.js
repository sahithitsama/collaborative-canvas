// WebSocket client wrapper (socket.io)
class WSClient {
  constructor(app){
    this.app = app;
    this.socket = null;
    this.room = 'main';
  }

  connect(room){
    if(this.socket) this.socket.disconnect();
    this.room = room || 'main';
    this.socket = io({transports:['websocket']});
    this.socket.on('connect', ()=>{
      console.log('connected', this.socket.id);
      this.socket.emit('join', {room: this.room});
      this.app.localUserId = this.socket.id;
    });
    this.socket.on('history', (data)=>{
      this.app.setHistory(data.ops || []);
      document.getElementById('userList').innerText = data.userCount || 1;
    });
    this.socket.on('op', (op)=>{ this.app.applyRemoteOp(op); });
    this.socket.on('op-chunk', (op)=>{ this.app.applyRemoteOp(op); });
    this.socket.on('op-removed', ({id, removed})=>{ this.app.markRemoved(id, removed); });
    this.socket.on('cursor', ({userId, pos, meta})=>{
      if(userId === this.socket.id) return;
      this.app.updateCursor(userId, pos, meta);
    });
    this.socket.on('user-list', (count)=>{ document.getElementById('userList').innerText = count; });
    this.socket.on('disconnect', ()=>{ console.log('disconnected'); });
  }

  sendStroke(op){
    this.socket.emit('stroke', {room: this.room, op});
  }
  sendStrokeChunk(opChunk){
    this.socket.emit('stroke-chunk', {room: this.room, op: opChunk});
  }
  sendPointer(pos){
    this.socket.emit('pointer', {room: this.room, pos, meta:{color: document.getElementById('color').value}});
  }
  sendUndo(){
    this.socket.emit('undo', {room: this.room});
  }
  sendRedo(){
    this.socket.emit('redo', {room: this.room});
  }
}
window.WSClient = WSClient;
