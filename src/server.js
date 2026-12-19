const http = require('http');
const { Store, AppError } = require('./store');
const { requireAmount, requireOwner } = require('./validate');

function createServer(store, apiKey) {
  const send = (res, status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
  };

  const readBody = (req) =>
    new Promise((resolve, reject) => {
      let data = '';
      req.on('data', (chunk) => {
        data += chunk;
        if (data.length > 10_000) reject(new AppError(413, 'Слишком большое тело запроса'));
      });
      req.on('end', () => {
        try {
          resolve(data ? JSON.parse(data) : {});
        } catch {
          reject(new AppError(400, 'Некорректный JSON'));
        }
      });
    });

  async function route(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const parts = url.pathname.split('/').filter(Boolean);

    if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { status: 'ok' });

    if (req.headers['x-api-key'] !== apiKey) throw new AppError(401, 'Неверный API-ключ');

    if (req.method === 'POST' && url.pathname === '/accounts') {
      const body = await readBody(req);
      return send(res, 201, store.createAccount(requireOwner(body.owner)));
    }

    if (parts[0] === 'accounts' && parts[1]) {
      const id = parts[1];
      if (req.method === 'GET' && parts.length === 2) {
        const acc = store.getAccount(id);
        if (!acc) throw new AppError(404, 'Счет не найден');
        return send(res, 200, acc);
      }
      if (req.method === 'GET' && parts[2] === 'history') {
        if (!store.getAccount(id)) throw new AppError(404, 'Счет не найден');
        return send(res, 200, store.history(id));
      }
      if (req.method === 'POST' && parts[2] === 'deposit') {
        const body = await readBody(req);
        return send(res, 201, store.deposit(id, requireAmount(body.amount)));
      }
    }

    if (req.method === 'POST' && url.pathname === '/transfers') {
      const key = req.headers['idempotency-key'];
      if (key && store.idempotency.has(key)) return send(res, 200, store.idempotency.get(key));
      const body = await readBody(req);
      const tx = store.transfer(body.from, body.to, requireAmount(body.amount));
      if (key) store.idempotency.set(key, tx);
      return send(res, 201, tx);
    }

    throw new AppError(404, 'Маршрут не найден');
  }

  return http.createServer((req, res) => {
    route(req, res).catch((err) => {
      if (err instanceof AppError) return send(res, err.status, { error: err.message });
      console.error(err);
      send(res, 500, { error: 'Внутренняя ошибка сервера' });
    });
  });
}

module.exports = { createServer };

if (require.main === module) {
  const port = process.env.PORT || 3000;
  const apiKey = process.env.API_KEY || 'dev-key';
  const store = new Store(process.env.DATA_FILE || 'data.json');
  createServer(store, apiKey).listen(port, () => console.log(`Сервер запущен: http://localhost:${port}`));
}
