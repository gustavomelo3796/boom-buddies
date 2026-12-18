// Peer-to-peer rooms with PeerJS. The room creator is the host; guests connect straight to them.
const PREFIX = 'boombuddies-v1-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const randomCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

function waitForPeerLib() {
  return new Promise((resolve, reject) => {
    let n = 0;
    const check = () => {
      if (window.Peer) return resolve(window.Peer);
      if (++n > 100) return reject(new Error('Could not load the online library. Check the internet connection.'));
      setTimeout(check, 100);
    };
    check();
  });
}

/** Host a room. handlers: { onJoin(id), onData(id, msg), onLeave(id) } */
export async function hostRoom(handlers) {
  const Peer = await waitForPeerLib();
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = randomCode();
    const peer = new Peer(PREFIX + code);
    const ok = await new Promise(res => {
      peer.on('open', () => res(true));
      peer.on('error', err => res(err.type === 'unavailable-id' ? false : err));
    });
    if (ok === false) { peer.destroy(); continue; }
    if (ok !== true) { peer.destroy(); throw new Error('Could not reach the online service (' + (ok.type || ok.message) + ').'); }
    const conns = new Map();
    peer.on('connection', conn => {
      conn.on('open', () => { conns.set(conn.peer, conn); handlers.onJoin(conn.peer); });
      conn.on('data', d => handlers.onData(conn.peer, d));
      const gone = () => { if (conns.delete(conn.peer)) handlers.onLeave(conn.peer); };
      conn.on('close', gone); conn.on('error', gone);
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch { /* ignore */ } });
    return {
      code,
      send(id, msg) { const c = conns.get(id); if (c && c.open) c.send(msg); },
      broadcast(msg) { for (const c of conns.values()) if (c.open) c.send(msg); },
      kick(id) { const c = conns.get(id); if (c) { conns.delete(id); setTimeout(() => c.close(), 300); } },
      close() { for (const c of conns.values()) c.close(); peer.destroy(); },
    };
  }
  throw new Error('Could not create a room, please try again.');
}

/** Join a room by code. handlers: { onData(msg), onClose() } */
export async function joinRoom(code, handlers) {
  const Peer = await waitForPeerLib();
  const peer = new Peer();
  await new Promise((res, rej) => {
    peer.on('open', res);
    peer.on('error', err => rej(new Error('Could not reach the online service (' + err.type + ').')));
  });
  const conn = peer.connect(PREFIX + code.toUpperCase(), { reliable: true, serialization: 'json' });
  await new Promise((res, rej) => {
    const timer = setTimeout(() => rej(new Error('Room not found. Check the code.')), 10000);
    conn.on('open', () => { clearTimeout(timer); res(); });
    peer.on('error', err => { clearTimeout(timer); rej(new Error(err.type === 'peer-unavailable' ? 'Room not found. Check the code.' : 'Connection problem (' + err.type + ').')); });
  });
  let closed = false;
  const onClose = () => { if (!closed) { closed = true; handlers.onClose(); } };
  conn.on('data', d => handlers.onData(d));
  conn.on('close', onClose); conn.on('error', onClose);
  return {
    send(msg) { if (conn.open) conn.send(msg); },
    close() { closed = true; conn.close(); peer.destroy(); },
  };
}
