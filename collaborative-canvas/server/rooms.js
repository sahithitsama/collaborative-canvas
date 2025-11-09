// simple room user tracking
const list = {}; // room -> Set of socket ids
function addUser(room, id){
  if(!list[room]) list[room] = new Set();
  list[room].add(id);
}
function removeUser(room, id){
  if(list[room]) list[room].delete(id);
}
function count(room){ return list[room] ? list[room].size : 0; }

module.exports = { addUser, removeUser, count, list };
