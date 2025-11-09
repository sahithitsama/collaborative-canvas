// App wiring
const drawCanvas = document.getElementById('drawing');
const cursorCanvas = document.getElementById('cursors');
const app = new CanvasApp(drawCanvas, cursorCanvas);

const ws = new WSClient(app);
window.wsClient = ws;

// controls
document.getElementById('color').addEventListener('change', (e)=> app.color = e.target.value);
document.getElementById('width').addEventListener('input', (e)=> app.width = parseInt(e.target.value,10));
document.getElementById('brush').addEventListener('click', ()=> app.tool='brush');
document.getElementById('eraser').addEventListener('click', ()=> app.tool='eraser');
document.getElementById('undo').addEventListener('click', ()=> ws.sendUndo());
document.getElementById('redo').addEventListener('click', ()=> ws.sendRedo());
document.getElementById('roomInput').addEventListener('change', (e)=>{
  const r = e.target.value || 'main';
  ws.connect(r);
});

// start
ws.connect(document.getElementById('roomInput').value);
