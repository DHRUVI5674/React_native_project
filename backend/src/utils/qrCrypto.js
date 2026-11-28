const crypto = require('crypto');

const getEncryptionKey = () => {
  const secret = process.env.JWT_SECRET || 'bhojanseva_fallback_qr_secret_2026';
  return crypto.createHash('sha256').update(secret).digest();
};

const hashToken = (token) => {
  return crypto.createHash('sha256').update(String(token).trim()).digest('hex');
};

const encryptToken = (rawToken) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  let encrypted = cipher.update(rawToken, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
};

const decryptToken = (encryptedStr) => {
  if (!encryptedStr || typeof encryptedStr !== 'string') return null;
  const parts = encryptedStr.split(':');
  if (parts.length !== 3) return null;
  const [ivHex, authTagHex, encryptedHex] = parts;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
  let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
};

const generatePassId = (prefix = 'BS-DP') => {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${rand}`;
};

module.exports = {
  hashToken,
  encryptToken,
  decryptToken,
  generatePassId,
};
