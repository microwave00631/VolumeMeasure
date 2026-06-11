import * as THREE from 'three'

/** 採寸モジュールから参照するための車体メッシュ共有ref (非リアクティブ) */
export const carBodyRef: { current: THREE.Mesh | null } = { current: null }
