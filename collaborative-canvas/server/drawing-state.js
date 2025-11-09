// naive in-memory operation store per room with undo/redo support
const rooms = {}; // room -> { ops: [], undone: [] }
function ensure(room){
  if(!rooms[room]) rooms[room] = { ops: [], undone: [] };
  return rooms[room];
}
function getRoomOps(room){ return (ensure(room).ops || []).slice(); }

function pushOp(room, op){
  const r = ensure(room);
  // finalize op (may be chunked earlier)
  const idx = r.ops.findIndex(o=>o.id===op.id);
  if(idx>=0) r.ops[idx] = op;
  else r.ops.push(op);
  // clear undone on new action
  r.undone = [];
  return op;
}

function upsertOp(room, chunk){
  const r = ensure(room);
  const idx = r.ops.findIndex(o=>o.id===chunk.id);
  if(idx>=0){
    // merge points
    const existing = r.ops[idx];
    existing.points = existing.points.concat(chunk.points || []);
    existing.timestamp = chunk.timestamp;
    r.ops[idx] = existing;
    return r.ops[idx];
  } else {
    // new partial op
    r.ops.push(chunk);
    return chunk;
  }
}

function undo(room, userId){
  const r = ensure(room);
  // undo last non-removed op
  for(let i = r.ops.length-1; i>=0; i--){
    const op = r.ops[i];
    if(op.removed) continue;
    op.removed = true;
    r.undone.push(op);
    return {id: op.id, removed:true};
  }
  return null;
}

function redo(room, userId){
  const r = ensure(room);
  const op = r.undone.pop();
  if(!op) return null;
  op.removed = false;
  // ensure present; if not, push
  const idx = r.ops.findIndex(o=>o.id===op.id);
  if(idx>=0) r.ops[idx] = op;
  else r.ops.push(op);
  return {id: op.id, removed:false};
}

module.exports = { getRoomOps, pushOp, upsertOp, undo, redo };
