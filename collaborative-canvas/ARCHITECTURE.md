# Architecture Overview

## Data Flow
- Client captures pointer events, batches points and sends 'stroke-chunk' repeatedly while drawing.
- On mouse up client sends final 'stroke' which finalizes the operation.
- Server stores operations per-room and broadcasts 'op' or 'op-chunk' to all clients in the room.
- New clients receive 'history' containing all ops.

## WebSocket Protocol
- `join`: {room}
- server -> client `history`: {ops, userCount}
- client -> server `stroke-chunk`: {room, op}
- client -> server `stroke`: {room, op}
- server -> client `op-chunk` / `op`: op
- client -> server `pointer`: {room, pos, meta}
- server -> client `cursor`: {userId, pos, meta}
- client -> server `undo` / `redo`
- server -> client `op-removed`: {id, removed}

## Undo/Redo Strategy
- Server maintains ordered ops array per room and an `undone` stack.
- Undo marks the most-recent non-removed op as `removed` and pushes to `undone`.
- Redo pops from `undone` and restores it.
- Pros: simple, easy to reason about.
- Cons: global (doesn't attribute undo to specific user's ops) — acceptable for assignment demo.

## Performance Decisions
- Client batches points and sends chunks every 60ms to reduce network load.
- Clients draw instantly for low-latency UX and reconcile with server updates.
- Redrawing entire history is simple; a production version should use layered canvases and dirty-region redraw.

## Conflict Resolution
- Operations are immutable once created (except for removed flag). Overlapping strokes render in chronological order.
- Undo removes the latest visible op globally; this is deterministic across clients.

