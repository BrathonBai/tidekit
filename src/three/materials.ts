import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { ColorRole, FinishDef } from '../data/catalog'

export interface ModelMaterials {
  finish: THREE.MeshPhysicalMaterial
  accent: THREE.MeshPhysicalMaterial
  black: THREE.MeshPhysicalMaterial
  tan: THREE.MeshPhysicalMaterial
  silver: THREE.MeshPhysicalMaterial
  carbon: THREE.MeshPhysicalMaterial
  wood: THREE.MeshPhysicalMaterial
  clear: THREE.MeshPhysicalMaterial
  darkMetal: THREE.MeshPhysicalMaterial
  gunmetal: THREE.MeshPhysicalMaterial
  steel: THREE.MeshPhysicalMaterial
  rubber: THREE.MeshPhysicalMaterial
  glass: THREE.MeshPhysicalMaterial
  lightLens: THREE.MeshPhysicalMaterial
  waterA: THREE.MeshPhysicalMaterial
  waterB: THREE.MeshPhysicalMaterial
  orange: THREE.MeshPhysicalMaterial
  white: THREE.MeshPhysicalMaterial
  textInk: THREE.MeshBasicMaterial
}

function isLight(hex: string): boolean {
  const color = new THREE.Color(hex)
  return color.r * 0.299 + color.g * 0.587 + color.b * 0.114 > 0.42
}

function makeCarbonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#1a1c22'
  ctx.fillRect(0, 0, 256, 256)
  const cellW = 16
  const cellH = 14
  for (let row = 0; row < 256 / cellH + 2; row += 1) {
    for (let col = -2; col < 256 / cellW + 2; col += 1) {
      const phase = ((col + row) % 4 + 4) % 4
      const light = phase < 2
      const x = col * cellW + (row % 2) * (cellW / 2)
      const y = row * cellH
      const gradient = ctx.createLinearGradient(x, y, x + cellW, y + cellH)
      if (light) {
        gradient.addColorStop(0, '#514e4b')
        gradient.addColorStop(0.55, '#30343d')
        gradient.addColorStop(1, '#1d2028')
      } else {
        gradient.addColorStop(0, '#101218')
        gradient.addColorStop(0.55, '#1c1f26')
        gradient.addColorStop(1, '#2e313a')
      }
      ctx.fillStyle = gradient
      ctx.fillRect(x, y, cellW - 0.8, cellH - 1)
    }
  }
  // A faint sheen to make the weave read as a material rather than a checkerboard.
  const sheen = ctx.createLinearGradient(0, 0, 256, 256)
  sheen.addColorStop(0, 'rgba(194,255,242,0.11)')
  sheen.addColorStop(0.45, 'rgba(255,255,255,0)')
  sheen.addColorStop(1, 'rgba(0,0,0,0.16)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, 256, 256)
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(2.5, 2.2)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function makeWoodTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#805a3b'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 34; i += 1) {
    const x = (i / 34) * 256 + Math.sin(i * 2.3) * 6
    ctx.beginPath()
    for (let y = -8; y <= 264; y += 8) {
      const wave = Math.sin(y * 0.035 + i * 1.9) * 8 + Math.sin(y * 0.011 + i) * 11
      if (y === -8) ctx.moveTo(x + wave, y)
      else ctx.lineTo(x + wave, y)
    }
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(52,31,17,0.42)' : i % 3 === 1 ? 'rgba(200,153,104,0.27)' : 'rgba(92,56,31,0.33)'
    ctx.lineWidth = i % 4 === 0 ? 3.2 : 1.5
    ctx.stroke()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(1.5, 1.1)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

export function useDecalTexture(title: string, subtitle: string, color: string): THREE.CanvasTexture {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 192
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, 512, 192)
    ctx.fillStyle = color
    ctx.textBaseline = 'middle'
    ctx.font = '700 80px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'
    ctx.fillText(title, 12, 78)
    ctx.globalAlpha = 0.72
    ctx.font = '500 30px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'
    ctx.fillText(subtitle, 16, 147)
    ctx.globalAlpha = 1
    const result = new THREE.CanvasTexture(canvas)
    result.colorSpace = THREE.SRGBColorSpace
    result.anisotropy = 8
    return result
  }, [title, subtitle, color])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

export function useModelMaterials(finish: FinishDef): ModelMaterials {
  const carbonTexture = useMemo(makeCarbonTexture, [])
  const woodTexture = useMemo(makeWoodTexture, [])

  useEffect(() => () => carbonTexture.dispose(), [carbonTexture])
  useEffect(() => () => woodTexture.dispose(), [woodTexture])

  const materials = useMemo<ModelMaterials>(() => {
    const physical = (color: string, options: THREE.MeshPhysicalMaterialParameters = {}) =>
      new THREE.MeshPhysicalMaterial({ color, envMapIntensity: 1.15, ...options })

    const accent = physical(finish.accent, {
      metalness: 0.55,
      roughness: 0.27,
      clearcoat: 0.7,
      clearcoatRoughness: 0.25,
      emissive: finish.accent,
      emissiveIntensity: 0.06,
    })

    return {
      finish: physical(finish.base, {
        metalness: 0.64,
        roughness: 0.3,
        clearcoat: 0.62,
        clearcoatRoughness: 0.3,
        envMapIntensity: 1.35,
      }),
      accent,
      black: physical('#2d2b29', { metalness: 0.22, roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.52 }),
      tan: physical('#ae9a77', { metalness: 0.2, roughness: 0.52, clearcoat: 0.28, clearcoatRoughness: 0.55 }),
      silver: physical('#bbb7b3', { metalness: 0.96, roughness: 0.24, envMapIntensity: 1.5 }),
      carbon: physical('#ffffff', {
        map: carbonTexture,
        metalness: 0.34,
        roughness: 0.32,
        clearcoat: 0.82,
        clearcoatRoughness: 0.24,
        envMapIntensity: 1.4,
      }),
      wood: physical('#ffffff', {
        map: woodTexture,
        metalness: 0.05,
        roughness: 0.48,
        clearcoat: 0.42,
        clearcoatRoughness: 0.45,
      }),
      clear: new THREE.MeshPhysicalMaterial({
        color: '#8ea4dc',
        metalness: 0.05,
        roughness: 0.14,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        transparent: true,
        opacity: 0.38,
        envMapIntensity: 1.5,
        depthWrite: false,
      }),
      darkMetal: physical('#202228', { metalness: 0.88, roughness: 0.36, envMapIntensity: 1.35 }),
      gunmetal: physical('#101115', { metalness: 0.82, roughness: 0.4, envMapIntensity: 1.2 }),
      steel: physical('#b8b5b1', { metalness: 1, roughness: 0.24, envMapIntensity: 1.55 }),
      rubber: physical('#0c0d10', { metalness: 0, roughness: 0.86, clearcoat: 0 }),
      glass: new THREE.MeshPhysicalMaterial({
        color: '#6385dc',
        metalness: 0.22,
        roughness: 0.05,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        transparent: true,
        opacity: 0.6,
        envMapIntensity: 2.2,
        emissive: '#0e2b77',
        emissiveIntensity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      lightLens: new THREE.MeshPhysicalMaterial({
        color: '#dcffff',
        metalness: 0.15,
        roughness: 0.08,
        clearcoat: 1,
        transparent: true,
        opacity: 0.88,
        emissive: '#8ba9f5',
        emissiveIntensity: 1.1,
        envMapIntensity: 2.1,
        side: THREE.DoubleSide,
      }),
      waterA: physical('#2b59cf', { metalness: 0.15, roughness: 0.16, clearcoat: 1, emissive: '#0d2c7d', emissiveIntensity: 0.4 }),
      waterB: physical('#8ca9f4', { metalness: 0.1, roughness: 0.14, clearcoat: 1, transparent: true, opacity: 0.86 }),
      orange: physical('#f28b43', { metalness: 0.45, roughness: 0.3, clearcoat: 0.65 }),
      white: physical('#f2f5f1', { metalness: 0.1, roughness: 0.36 }),
      textInk: new THREE.MeshBasicMaterial({ color: isLight(finish.base) ? '#131721' : '#e5f1ec', transparent: true, opacity: 0.64, depthWrite: false, toneMapped: false }),
    }
  }, [finish, carbonTexture, woodTexture])

  useEffect(() => () => {
    for (const material of Object.values(materials)) material.dispose()
  }, [materials])

  return materials
}

export function roleMaterial(role: ColorRole, materials: ModelMaterials): THREE.Material {
  switch (role) {
    case 'finish': return materials.finish
    case 'black': return materials.black
    case 'tan': return materials.tan
    case 'silver': return materials.silver
    case 'carbon': return materials.carbon
    case 'wood': return materials.wood
    case 'clear': return materials.clear
    case 'olive': return materials.black
  }
}
