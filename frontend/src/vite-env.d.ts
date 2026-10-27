/// <reference types="vite/client" />
/// <reference types="@react-three/fiber" />

// Extend JSX with React Three Fiber's Three.js element types
import type { ThreeElements } from '@react-three/fiber'

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements extends ThreeElements {}
  }
}
