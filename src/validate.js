const { AppError } = require('./store');

function requireAmount(value) {
  if (!Number.isInteger(value) || value <= 0 || value > 100_000_000) {
    throw new AppError(400, 'amount должен быть целым положительным числом (в копейках), максимум 100000000');
  }
  return value;
}

function requireOwner(value) {
  if (typeof value !== 'string' || value.trim().length < 2 || value.length > 100) {
    throw new AppError(400, 'owner должен быть строкой длиной от 2 до 100 символов');
  }
  return value.trim();
}

module.exports = { requireAmount, requireOwner };
