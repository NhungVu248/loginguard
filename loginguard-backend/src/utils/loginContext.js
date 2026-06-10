function getLoginContext(req) {
  const ip =
    (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'unknown';
  const userAgent = req.headers['user-agent'] || 'unknown';
  const loginTime = new Date();
  return { ip, userAgent, loginTime };
}

module.exports = { getLoginContext };
