// UC11 – Tính điểm rủi ro của một lần đăng nhập
function calculateRiskScore({ failedAttemptsRecent = 0, loginHour, isNewDevice = false }) {
  let score = 0;

  // Nhiều lần đăng nhập sai gần đây
  score += Math.min(failedAttemptsRecent * 15, 45);

  // Đăng nhập trong giờ bất thường (0h–6h sáng)
  if (loginHour >= 0 && loginHour < 6) {
    score += 20;
  }

  // Thiết bị / IP chưa từng thấy (UC13)
  if (isNewDevice) {
    score += 25;
  }

  const MEDIUM = parseInt(process.env.RISK_SCORE_MEDIUM_THRESHOLD) || 30;
  const HIGH = parseInt(process.env.RISK_SCORE_HIGH_THRESHOLD) || 60;

  const level = score >= HIGH ? 'high' : score >= MEDIUM ? 'medium' : 'low';
  return { score, level };
}

module.exports = { calculateRiskScore };
