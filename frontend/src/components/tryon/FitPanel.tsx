import { CheckCircle, AlertTriangle, XCircle, Info } from 'lucide-react'
import { Card, Badge, ConfidenceMeter } from '@/components/ui'
import type { FitPrediction } from '@/types'

interface FitPanelProps {
  prediction: FitPrediction
  productName: string
  selectedSize: string
}

const FIT_LABELS: Record<string, { label: string; color: string; variant: 'green' | 'blue' | 'amber' | 'red' }> = {
  too_tight: { label: 'Too Tight', color: 'text-red-400', variant: 'red' },
  close_fit: { label: 'Close Fit', color: 'text-[#00d4ff]', variant: 'blue' },
  relaxed_fit: { label: 'Relaxed Fit', color: 'text-green-400', variant: 'green' },
  oversized: { label: 'Oversized', color: 'text-amber-400', variant: 'amber' },
}

const STATUS_ICONS = {
  ok: <CheckCircle size={14} className="text-green-400" />,
  tight: <XCircle size={14} className="text-red-400" />,
  loose: <AlertTriangle size={14} className="text-amber-400" />,
  unknown: <Info size={14} className="text-white/40" />,
}

export function FitPanel({ prediction, productName, selectedSize }: FitPanelProps) {
  const fit = FIT_LABELS[prediction.overallFit]

  return (
    <Card className="p-5 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-white">Fit Intelligence</h3>
        <Badge variant="neutral" className="text-xs">Estimated fit</Badge>
      </div>

      {/* Overall fit */}
      <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5">
        <div className={`text-2xl font-bold ${fit.color}`}>{fit.label}</div>
        <div className="flex-1">
          <p className="text-xs text-white/50">Selected size: <span className="text-white">{selectedSize}</span></p>
          <p className="text-xs text-white/50">Recommended: <span className="text-[#00d4ff] font-medium">{prediction.recommendedSize}</span></p>
        </div>
        <Badge variant={fit.variant}>{fit.label}</Badge>
      </div>

      {/* Confidence */}
      <ConfidenceMeter value={prediction.confidence} />

      {/* Measurement details */}
      {prediction.details.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-white/50 uppercase tracking-wide">Measurement Analysis</p>
          {prediction.details.map((d, i) => (
            <div key={i} className="flex items-center gap-3 py-2 border-b border-white/5 last:border-0">
              {STATUS_ICONS[d.status]}
              <span className="text-sm text-white/70 flex-1">{d.measurement}</span>
              {d.bodyValue && <span className="text-xs text-white/40">Body: {d.bodyValue}cm</span>}
              {d.garmentValue && <span className="text-xs text-white/40">Garment: {d.garmentValue}cm</span>}
              <span className={`text-xs font-medium ${d.ease !== undefined && d.ease < 0 ? 'text-red-400' : 'text-green-400'}`}>
                {d.note}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Explanation */}
      <div className="p-3 rounded-xl bg-[#00d4ff]/5 border border-[#00d4ff]/20">
        <p className="text-xs text-white/70 leading-relaxed">{prediction.explanation}</p>
      </div>

      {/* Warnings */}
      {prediction.warnings.length > 0 && (
        <div className="space-y-1">
          {prediction.warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-2 text-xs text-amber-400/80">
              <AlertTriangle size={12} className="mt-0.5 shrink-0" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-white/30 italic">
        Visual approximation based on available measurements. Actual fit may vary.
      </p>
    </Card>
  )
}
