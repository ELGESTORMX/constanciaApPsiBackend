import 'dotenv/config.js';
import mongoose from 'mongoose';
import tls from 'tls';
import dns from 'dns/promises';

function maskMongoUri(uri) {
  if (!uri) return uri;
  try {
    const u = new URL(uri);
    if (u.username) u.username = '***';
    if (u.password) u.password = '***';
    return u.toString();
  } catch (e) {
    return uri.replace(/:\/\/[^@]*@/, '://***:***@');
  }
}

async function checkTls(hostname, port = 27017) {
  return new Promise((resolve, reject) => {
    const socket = tls.connect({ host: hostname, port, servername: hostname, rejectUnauthorized: true }, () => {
      resolve({ ok: true, protocol: socket.getProtocol() });
      socket.end();
    });
    socket.on('error', (err) => {
      reject(err);
    });
  });
}

(async () => {
  const LINK = process.env.LINK_DB;
  if (!LINK) {
    console.error('Falta LINK_DB en el entorno.');
    process.exit(1);
  }

  const masked = maskMongoUri(LINK);
  console.log('Probando conexión a MongoDB usando:', masked);

  try {
    const { hostname } = new URL(LINK);
    // Resolver SRV para obtener hosts reales del cluster
    const srvName = `_mongodb._tcp.${hostname}`;
    console.log(`Resolviendo SRV ${srvName} ...`);
    const srv = await dns.resolveSrv(srvName);
    console.log('SRV:', srv.map(s => `${s.name}:${s.port}`).join(', '));
    // TXT para opciones adicionales (p.ej. authSource, replicaSet)
    try {
      const txt = await dns.resolveTxt(hostname);
      console.log('TXT:', txt.map(r => r.join('')).join(' | '));
    } catch (e) {
      console.log('TXT: no disponible');
    }
    // Chequear TLS contra el primer host
    const first = srv[0]?.name;
    if (first) {
      console.log(`Chequeando TLS handshake contra ${first}:27017 ...`);
      const tlsRes = await checkTls(first, 27017);
      console.log('TLS OK. Protocolo negociado:', tlsRes.protocol);
    } else {
      console.warn('No se obtuvieron hosts SRV. DNS podría estar bloqueando el tipo SRV.');
    }
  } catch (e) {
    console.error('Fallo al resolver SRV/TLS:', e?.code || e?.message, e?.reason || '');
  }

  try {
    const conn = await mongoose.connect(LINK, {
      serverSelectionTimeoutMS: 8000,
    });
    console.log('Mongoose conectado. Versión driver:', mongoose.version);
    await conn.disconnect();
    console.log('Desconectado. Todo OK.');
    process.exit(0);
  } catch (err) {
    console.error('\nFallo Mongoose:', err?.name, err?.code || '', err?.reason?.code || '');
    if (err?.reason?.cause) {
      console.error('Causa raíz:', err.reason.cause?.code || err.reason.cause?.message || err.reason.cause);
    }
    console.error('\nSugerencias rápidas:');
    console.error('- Verifica IP whitelist en Atlas (Network Access).');
    console.error('- Si usas IPv6, asegúrate que tu IP pública actual esté añadida.');
    console.error('- Prueba temporalmente 0.0.0.0/0 en desarrollo (no en producción).');
    console.error('- Si estás en una red corporativa, revisa firewall/salida 27017 y SNI.');
    process.exit(2);
  }
})();
