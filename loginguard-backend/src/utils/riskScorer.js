// UC11 – Tính điểm rủi ro đăng nhập
// Trọng số và ngưỡng lấy từ configService (UC09 BR1); fallback về env / hằng số an toàn.
// Điểm tối đa = 100: 30 (sai nhiều lần) + 20 (giờ lạ) + 25 (IP mới) + 25 (thiết bị mới)
function calculateRiskScore({
  failedAttemptsRecent = 0,
  loginHour,
  isNewIP      = false,
  isNewDevice  = false,
  mediumThreshold,
  highThreshold,
}) {
  let score = 0;

  // Nhiều lần đăng nhập sai gần đây (tối đa 30 điểm)
  score += Math.min(failedAttemptsRecent * 10, 30);

  // Giờ bất thường 0h–6h sáng (+20)
  if (loginHour >= 0 && loginHour < 6) score += 20;

  // UC13 – IP chưa từng dùng (+25)
  if (isNewIP) score += 25;

  // UC13 – Thiết bị (user-agent) chưa từng dùng (+25)
  if (isNewDevice) score += 25;

  // UC09 BR1: ưu tiên param truyền vào → env → mặc định cứng
  const MEDIUM = mediumThreshold != null ? mediumThreshold : (parseInt(process.env.RISK_SCORE_MEDIUM_THRESHOLD) || 30);
  const HIGH   = highThreshold   != null ? highThreshold   : (parseInt(process.env.RISK_SCORE_HIGH_THRESHOLD)   || 60);

  const level = score >= HIGH ? 'high' : score >= MEDIUM ? 'medium' : 'low';
  return { score, level };
}

module.exports = { calculateRiskScore };
