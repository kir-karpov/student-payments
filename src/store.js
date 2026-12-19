const fs = require('fs');
const crypto = require('crypto');

class Store {
  constructor(file = null) {
    this.file = file;
    this.accounts = new Map();
    this.transactions = [];
    this.idempotency = new Map();
    if (file && fs.existsSync(file)) this._load();
  }

  _load() {
    const raw = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    raw.accounts.forEach((a) => this.accounts.set(a.id, a));
    this.transactions = raw.transactions;
  }

  _save() {
    if (!this.file) return;
    const data = { accounts: [...this.accounts.values()], transactions: this.transactions };
    fs.writeFileSync(this.file, JSON.stringify(data, null, 2));
  }

  createAccount(owner) {
    const acc = { id: crypto.randomUUID(), owner, balance: 0, createdAt: new Date().toISOString() };
    this.accounts.set(acc.id, acc);
    this._save();
    return acc;
  }

  getAccount(id) {
    return this.accounts.get(id) || null;
  }

  _record(type, amount, from, to) {
    const tx = { id: crypto.randomUUID(), type, amount, from, to, createdAt: new Date().toISOString() };
    this.transactions.push(tx);
    return tx;
  }

  deposit(id, amount) {
    const acc = this.getAccount(id);
    if (!acc) throw new AppError(404, 'Счет не найден');
    acc.balance += amount;
    const tx = this._record('deposit', amount, null, id);
    this._save();
    return tx;
  }

  transfer(fromId, toId, amount) {
    const from = this.getAccount(fromId);
    const to = this.getAccount(toId);
    if (!from || !to) throw new AppError(404, 'Счет не найден');
    if (fromId === toId) throw new AppError(400, 'Нельзя переводить на тот же счет');
    if (from.balance < amount) throw new AppError(422, 'Недостаточно средств');
    from.balance -= amount;
    to.balance += amount;
    const tx = this._record('transfer', amount, fromId, toId);
    this._save();
    return tx;
  }

  history(id) {
    return this.transactions.filter((t) => t.from === id || t.to === id);
  }
}

class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = { Store, AppError };
