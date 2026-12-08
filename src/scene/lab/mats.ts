import * as THREE from 'three'
const std = (color: string, roughness = 0.5, metalness = 0, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })
export const M = {
  steel: std('#aab2ba', 0.32, 0.9), brass: std('#c9a24a', 0.3, 0.9), iron: std('#2a2d31', 0.6, 0.6), black: std('#16181b', 0.55, 0.05), rubber: std('#1d1d1f', 0.85, 0),
  red: std('#b3261e', 0.5, 0.05), enamel: std('#f2f2ee', 0.3, 0), wood: std('#a1723f', 0.65, 0), woodDark: std('#6d4a28', 0.7, 0), bakelite: std('#2b211c', 0.35, 0.05),
  bluebox: std('#27456b', 0.45, 0.1), green: std('#2a5a3f', 0.5, 0.1), cream: std('#e3dcc4', 0.55, 0), white: std('#fafaf7', 0.35, 0), paper: std('#f4f1e6', 0.9, 0), copper: std('#b8692f', 0.4, 0.9),
  mercury: std('#c8ccd2', 0.15, 1), redLiquid: std('#c02a2a', 0.3, 0), gaugeFace: std('#f4f0e2', 0.6, 0), alu: std('#c3c9cf', 0.4, 0.8), porcelain: std('#f6f6f2', 0.18, 0), yellow: std('#d4a017', 0.4, 0.1), wax: std('#efe6cc', 0.5, 0),
}
