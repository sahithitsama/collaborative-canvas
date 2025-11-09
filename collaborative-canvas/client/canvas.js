// Canvas drawing logic (vanilla JS)
class CanvasApp {
  constructor(drawCanvas, cursorCanvas) {
    this.canvas = drawCanvas;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: false });
    this.cursorCanvas = cursorCanvas;
    this.cc = this.cursorCanvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', ()=>this.resize());
    this.isDrawing = false;
    this.currentStroke = null;
    this.localUserId = null;
    this.ops = []; // operation history from server
    this.undone = new Set();
    this.tool = 'brush';
    this.color = '#000';
    this.width = 4;
    this.pointer = {x:0,y:0};
    this.cursorMap = {}; // other users' cursors
    this.bindEvents();
  }

  resize(){
    const r = this.canvas.getBoundingClientRect();
    const w = Math.floor(window.innerWidth);
    const h = Math.floor(window.innerHeight - document.getElementById('topbar').offsetHeight);
    [this.canvas.width, this.canvas.height] = [w,h];
    [this.cursorCanvas.width, this.cursorCanvas.height] = [w,h];
    this.redraw();
  }

  bindEvents(){
    const canvas = this.canvas;
    const getPos = (e) => {
      const rect = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return {x: clientX - rect.left, y: clientY - rect.top};
    };

    const start = (e) => {
      e.preventDefault();
      this.isDrawing = true;
      const p = getPos(e);
      this.currentStroke = {
        id: 'op_' + Date.now() + '_' + Math.random().toString(36).slice(2,9),
        userId: this.localUserId,
        tool: this.tool,
        color: this.color,
        width: this.width,
        points: [p],
        timestamp: Date.now()
      };
      // local immediate draw
      this.drawSegmentOnCtx(this.currentStroke, false);
      this._batchSendStart();
    };
    const move = (e) => {
      const p = getPos(e);
      this.pointer = p;
      if(this.isDrawing && this.currentStroke){
        this.currentStroke.points.push(p);
        // incremental draw
        this.drawSegmentOnCtx(this.currentStroke, true);
      }
      // broadcast pointer to others
      if(window.wsClient) window.wsClient.sendPointer(p);
      this.drawCursors();
    };
    const end = (e) => {
      if(!this.isDrawing) return;
      this.isDrawing = false;
      if(this.currentStroke){
        // finalize and send
        if(window.wsClient) window.wsClient.sendStroke(this.currentStroke);
        this.currentStroke = null;
      }
      this._batchSendStop();
    };

    // mouse
    canvas.addEventListener('mousedown', start);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
    // touch
    canvas.addEventListener('touchstart', start, {passive:false});
    window.addEventListener('touchmove', move, {passive:false});
    window.addEventListener('touchend', end);
  }

  // batch sending optimization (throttle)
  _batchSendStart(){
    this._batchInterval = setInterval(()=>{
      if(this.currentStroke && window.wsClient){
        // send latest points and reset buffer but keep stroke id
        const send = {
          id: this.currentStroke.id,
          userId: this.currentStroke.userId,
          tool: this.currentStroke.tool,
          color: this.currentStroke.color,
          width: this.currentStroke.width,
          points: this.currentStroke.points.slice(-20), // send recent chunk
          timestamp: Date.now()
        };
        window.wsClient.sendStrokeChunk(send);
      }
    }, 60);
  }
  _batchSendStop(){ clearInterval(this._batchInterval); this._batchInterval = null; }

  drawSegmentOnCtx(op, incremental){
    // incremental = true means draw only last segment, else draw full stroke
    const ctx = this.ctx;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = (op.tool === 'eraser') ? 'destination-out' : 'source-over';
    ctx.strokeStyle = op.color;
    ctx.lineWidth = op.width;
    const pts = op.points;
    if(pts.length < 2) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[0].x+0.01, pts[0].y+0.01);
      ctx.stroke();
      ctx.closePath();
      return;
    }
    if(incremental){
      const a = pts[pts.length-2], b = pts[pts.length-1];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.closePath();
    } else {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for(let i=1;i<pts.length;i++){
        const p = pts[i];
        ctx.lineTo(p.x,p.y);
      }
      ctx.stroke();
      ctx.closePath();
    }
  }

  // redraw from ops (simple but reliable)
  redraw(){
    const ctx = this.ctx;
    ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
    for(const op of this.ops){
      if(op.removed) continue;
      this.drawFullOp(op);
    }
  }

  drawFullOp(op){
    // draws full op on ctx
    this.ctx.save();
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.ctx.globalCompositeOperation = (op.tool === 'eraser') ? 'destination-out' : 'source-over';
    this.ctx.strokeStyle = op.color;
    this.ctx.lineWidth = op.width;
    const pts = op.points;
    if(!pts || pts.length===0) { this.ctx.restore(); return; }
    this.ctx.beginPath();
    this.ctx.moveTo(pts[0].x, pts[0].y);
    for(let i=1;i<pts.length;i++){
      this.ctx.lineTo(pts[i].x, pts[i].y);
    }
    this.ctx.stroke();
    this.ctx.closePath();
    this.ctx.restore();
  }

  // server-synced state management
  applyRemoteOp(op){
    // merge or update existing op
    const idx = this.ops.findIndex(o=>o.id===op.id);
    if(idx>=0){
      // replace
      this.ops[idx] = op;
    } else {
      this.ops.push(op);
    }
    this.redraw();
  }

  setHistory(list){
    this.ops = list.slice();
    this.redraw();
  }

  markRemoved(opId, removed=true){
    const idx = this.ops.findIndex(o=>o.id===opId);
    if(idx>=0){
      this.ops[idx].removed = removed;
      this.redraw();
    }
  }

  // cursors
  drawCursors(){
    const cc = this.cc;
    cc.clearRect(0,0,this.cursorCanvas.width,this.cursorCanvas.height);
    for(const k of Object.keys(this.cursorMap)){
      const c = this.cursorMap[k];
      cc.beginPath();
      cc.arc(c.x, c.y, 6, 0, Math.PI*2);
      cc.fillStyle = c.color || '#ff0000';
      cc.fill();
      cc.closePath();
      cc.font = '12px Arial';
      cc.fillText(c.name || k, c.x + 8, c.y + 4);
    }
  }

  updateCursor(userId, pos, meta){
    this.cursorMap[userId] = {x: pos.x, y: pos.y, color: meta?.color, name: meta?.name};
    this.drawCursors();
  }

  removeCursor(userId){
    delete this.cursorMap[userId];
    this.drawCursors();
  }
}

window.CanvasApp = CanvasApp;
