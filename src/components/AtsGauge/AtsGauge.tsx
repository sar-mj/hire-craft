import { APP_CONFIG } from '../../constants/app'
import './AtsGauge.scss'

export function AtsGauge({ score, label }: { score: number; label: string }) {
  const radius = APP_CONFIG.gaugeRadius
  const circumference = 2 * Math.PI * radius
  const normalizedScore = Math.min(APP_CONFIG.percentageMaximum, Math.max(APP_CONFIG.scoreMinimum, score))
  const offset = circumference - (normalizedScore / APP_CONFIG.percentageMaximum) * circumference
  const color = normalizedScore >= APP_CONFIG.atsGreenThreshold
    ? APP_CONFIG.atsGreen
    : normalizedScore >= APP_CONFIG.atsAmberThreshold
      ? APP_CONFIG.atsAmber
      : APP_CONFIG.atsRed

  return (
    <div className="ats-gauge">
      <svg viewBox={`0 0 ${APP_CONFIG.gaugeSize} ${APP_CONFIG.gaugeSize}`} role="img" aria-label={`${label}: ${normalizedScore}%`}>
        <circle className="ats-gauge-track" cx={APP_CONFIG.gaugeSize / 2} cy={APP_CONFIG.gaugeSize / 2} r={radius} />
        <circle
          className="ats-gauge-value"
          cx={APP_CONFIG.gaugeSize / 2}
          cy={APP_CONFIG.gaugeSize / 2}
          r={radius}
          style={{ stroke: color, strokeDasharray: circumference, strokeDashoffset: offset }}
        />
      </svg>
      <div className="ats-gauge-label">
        <strong>{normalizedScore}%</strong>
        <span>{label}</span>
      </div>
    </div>
  )
}
