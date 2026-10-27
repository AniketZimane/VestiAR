import type { BodyMeasurements, GarmentMeasurements, FitPrediction, FitCategory } from '@/types'

interface FitThresholds {
  tooTight: number   // ease below this → too tight
  closeFit: number   // ease below this → close fit
  relaxed: number    // ease below this → relaxed
  // above relaxed → oversized
}

const THRESHOLDS: Record<string, FitThresholds> = {
  shirts:     { tooTight: 4, closeFit: 8, relaxed: 14 },
  tshirts:    { tooTight: 2, closeFit: 6, relaxed: 12 },
  jeans:      { tooTight: 1, closeFit: 4, relaxed: 8 },
  trousers:   { tooTight: 2, closeFit: 6, relaxed: 10 },
  dresses:    { tooTight: 4, closeFit: 8, relaxed: 14 },
  jackets:    { tooTight: 6, closeFit: 12, relaxed: 20 },
  coats:      { tooTight: 8, closeFit: 16, relaxed: 24 },
  sportswear: { tooTight: -2, closeFit: 2, relaxed: 8 },
  default:    { tooTight: 4, closeFit: 8, relaxed: 14 },
}

function classifyEase(ease: number, thresholds: FitThresholds): FitCategory {
  if (ease < thresholds.tooTight) return 'too_tight'
  if (ease < thresholds.closeFit) return 'close_fit'
  if (ease < thresholds.relaxed) return 'relaxed_fit'
  return 'oversized'
}

export function calculateFit(
  body: Partial<BodyMeasurements>,
  garment: GarmentMeasurements,
  sizeChart: Record<string, GarmentMeasurements>,
  category: string,
  preferredFit: 'slim' | 'regular' | 'relaxed' = 'regular'
): FitPrediction {
  const thresholds = THRESHOLDS[category] ?? THRESHOLDS.default
  const details: FitPrediction['details'] = []
  const warnings: string[] = []
  const fitScores: FitCategory[] = []

  // Chest / bust
  if (body.chest_cm && garment.chest_cm) {
    const ease = garment.chest_cm - body.chest_cm
    const status = classifyEase(ease, thresholds)
    fitScores.push(status)
    details.push({
      measurement: 'Chest',
      bodyValue: body.chest_cm,
      garmentValue: garment.chest_cm,
      ease,
      status: ease < thresholds.tooTight ? 'tight' : ease > thresholds.relaxed ? 'loose' : 'ok',
      note: `${ease >= 0 ? '+' : ''}${ease.toFixed(1)} cm ease`,
    })
  } else {
    warnings.push('Chest measurement unavailable — fit estimate may be inaccurate.')
  }

  // Waist
  if (body.waist_cm && garment.waist_cm) {
    const ease = garment.waist_cm - body.waist_cm
    const status = classifyEase(ease, thresholds)
    fitScores.push(status)
    details.push({
      measurement: 'Waist',
      bodyValue: body.waist_cm,
      garmentValue: garment.waist_cm,
      ease,
      status: ease < thresholds.tooTight ? 'tight' : ease > thresholds.relaxed ? 'loose' : 'ok',
      note: `${ease >= 0 ? '+' : ''}${ease.toFixed(1)} cm ease`,
    })
  }

  // Hips
  if (body.hips_cm && garment.hips_cm) {
    const ease = garment.hips_cm - body.hips_cm
    fitScores.push(classifyEase(ease, thresholds))
    details.push({
      measurement: 'Hips',
      bodyValue: body.hips_cm,
      garmentValue: garment.hips_cm,
      ease,
      status: ease < thresholds.tooTight ? 'tight' : ease > thresholds.relaxed ? 'loose' : 'ok',
      note: `${ease >= 0 ? '+' : ''}${ease.toFixed(1)} cm ease`,
    })
  }

  // Determine recommended size from size chart
  let recommendedSize = 'M'
  let bestDiff = Infinity
  for (const [size, measurements] of Object.entries(sizeChart)) {
    if (!measurements.chest_cm || !body.chest_cm) continue
    const diff = Math.abs(measurements.chest_cm - (body.chest_cm + (preferredFit === 'slim' ? 4 : preferredFit === 'relaxed' ? 12 : 8)))
    if (diff < bestDiff) { bestDiff = diff; recommendedSize = size }
  }

  // Overall fit from majority vote
  const fitCounts: Record<FitCategory, number> = { too_tight: 0, close_fit: 0, relaxed_fit: 0, oversized: 0 }
  fitScores.forEach(f => fitCounts[f]++)
  const overallFit = fitScores.length === 0
    ? 'relaxed_fit'
    : (Object.entries(fitCounts).sort((a, b) => b[1] - a[1])[0][0] as FitCategory)

  const confidence = fitScores.length === 0 ? 0.3
    : Math.min(0.95, 0.5 + fitScores.length * 0.15)

  const fitLabels: Record<FitCategory, string> = {
    too_tight: 'too tight',
    close_fit: 'a close fit',
    relaxed_fit: 'a relaxed fit',
    oversized: 'oversized',
  }

  const explanation = fitScores.length > 0
    ? `Size ${recommendedSize} is recommended. The garment provides ${fitLabels[overallFit]} based on available measurements and your ${preferredFit}-fit preference.`
    : `Size ${recommendedSize} is estimated based on height only. Provide body measurements for a more accurate recommendation.`

  if (warnings.length === 0 && fitScores.length < 2) {
    warnings.push('Limited garment measurement data — this is a visual approximation only.')
  }

  return { overallFit, recommendedSize, confidence, details, warnings, explanation }
}
