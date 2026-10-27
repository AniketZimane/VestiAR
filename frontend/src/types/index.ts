// ─── Auth ────────────────────────────────────────────────────────────────────
export interface User {
  id: string
  email: string
  name: string
  avatarUrl?: string
  hasBodyProfile: boolean
  createdAt: string
}

export interface AuthState {
  user: User | null
  token: string | null
  isLoading: boolean
}

// ─── Body Profile ─────────────────────────────────────────────────────────────
export interface BodyMeasurements {
  height_cm: number
  weight_kg?: number
  chest_cm?: number
  waist_cm?: number
  hips_cm?: number
  shoulder_width_cm?: number
  inseam_cm?: number
  sleeve_length_cm?: number
  neck_cm?: number
}

export interface MeasurementWithConfidence {
  value: number
  unit: string
  confidence: 'high' | 'medium' | 'low' | 'estimated'
  source: 'scan' | 'manual' | 'inferred'
}

export interface BodyProfile {
  id: string
  userId: string
  measurements: Record<keyof BodyMeasurements, MeasurementWithConfidence>
  skinTone: string
  avatarAssetUrl?: string
  frontPhotoUrl?: string
  scanSessionId?: string
  createdAt: string
  updatedAt: string
}

// ─── Scan ─────────────────────────────────────────────────────────────────────
export type ScanAngle = 'front' | 'left' | 'right' | 'back'
export type ScanStatus = 'idle' | 'active' | 'ready' | 'captured' | 'error'
export type CaptureReadiness = 'blue' | 'amber' | 'green' | 'red'

export interface ScanFrame {
  angle: ScanAngle
  imageDataUrl?: string
  capturedAt?: string
  quality?: number
}

export interface PoseLandmark {
  x: number; y: number; z: number; visibility?: number
}

export interface PoseQuality {
  bodyVisible: boolean
  bodyInFrame: boolean
  poseStable: boolean
  lightingOk: boolean
  sharpnessOk: boolean
  facingCorrect: boolean
  readiness: CaptureReadiness
  message: string
}

// ─── Product / Catalog ────────────────────────────────────────────────────────
export type GarmentCategory =
  | 'shirts' | 'tshirts' | 'trousers' | 'jeans' | 'dresses' | 'skirts'
  | 'jackets' | 'coats' | 'ethnic' | 'sportswear' | 'footwear' | 'accessories'

export type Gender = 'men' | 'women' | 'unisex'

export interface ProductVariant {
  id: string
  size: string
  color: string
  colorHex?: string
  stock: number
  price: number
  currency: string
}

export interface GarmentMeasurements {
  chest_cm?: number
  waist_cm?: number
  hips_cm?: number
  shoulder_cm?: number
  length_cm?: number
  sleeve_cm?: number
  inseam_cm?: number
}

export interface FabricMetadata {
  composition: string
  stretchCategory: 'none' | 'low' | 'medium' | 'high'
  careInstructions?: string
  weight_gsm?: number
}

export interface Product {
  id: string
  name: string
  brand: string
  category: GarmentCategory
  gender: Gender
  description: string
  images: string[]
  variants: ProductVariant[]
  garmentMeasurements?: GarmentMeasurements
  fabric?: FabricMetadata
  sizeChart?: Record<string, GarmentMeasurements>
  fitCategory: 'slim' | 'regular' | 'relaxed' | 'oversized'
  merchantId?: string
  productUrl?: string
  returnPolicy?: string
  source: 'demo' | 'merchant_api' | 'uploaded' | 'qr_scan'
  tags: string[]
}

// ─── Try-On ───────────────────────────────────────────────────────────────────
export type FitCategory = 'too_tight' | 'close_fit' | 'relaxed_fit' | 'oversized'

export interface FitPrediction {
  overallFit: FitCategory
  recommendedSize: string
  confidence: number
  details: {
    measurement: string
    bodyValue?: number
    garmentValue?: number
    ease?: number
    status: 'ok' | 'tight' | 'loose' | 'unknown'
    note: string
  }[]
  warnings: string[]
  explanation: string
}

export interface TryOnSession {
  id: string
  productId: string
  selectedSize: string
  selectedColor: string
  tryOnImageUrl?: string
  fitPrediction?: FitPrediction
  createdAt: string
}

// ─── Outfit / Wardrobe ────────────────────────────────────────────────────────
export interface OutfitItem {
  productId: string
  variantId: string
  layer: 'top' | 'bottom' | 'outerwear' | 'footwear' | 'accessory'
}

export interface SavedOutfit {
  id: string
  name: string
  items: OutfitItem[]
  previewImageUrl?: string
  createdAt: string
}

export interface WardrobeItem {
  id: string
  productId: string
  product: Product
  purchasedAt?: string
  notes?: string
}

// ─── Store / QR ───────────────────────────────────────────────────────────────
export interface Store {
  id: string
  name: string
  address: string
  merchantId: string
  qrCodeUrl?: string
}

export interface Merchant {
  id: string
  name: string
  logoUrl?: string
  apiType: 'demo' | 'rest' | 'feed'
  stores: Store[]
}
